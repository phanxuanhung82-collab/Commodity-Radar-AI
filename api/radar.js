const { getContract, getPositionSizingGate } = require("./contract-registry");
const SOURCE = "https://dataset.aethereal.top/files/commodity-prices.csv";
const ASSETS = [
["GC=F","Gold"],["SI=F","Silver"],["PL=F","Platinum"],["PA=F","Palladium"],["HG=F","Copper"],
["CL=F","WTI Crude"],["BZ=F","Brent Crude"],["NG=F","Natural Gas"],["RB=F","RBOB Gasoline"],["HO=F","Heating Oil"],
["ZC=F","Corn"],["ZW=F","Wheat"],["ZS=F","Soybeans"],["KC=F","Coffee"],["SB=F","Sugar"],
["CC=F","Cocoa"],["CT=F","Cotton"],["LE=F","Live Cattle"],["ZM=F","Soybean Meal"],["ZL=F","Soybean Oil"],["KE=F","Kansas Wheat"],["OJ=F","Orange Juice"],["HE=F","Lean Hogs"],["GF=F","Feeder Cattle"],["LBS=F","Lumber"]
];
function csvParse(s){const rows=[];let row=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i],n=s[i+1];if(c==='"'&&q&&n==='"'){v+='"';i++;}else if(c==='"')q=!q;else if(c===','&&!q){row.push(v);v="";}else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&n==='\n')i++;row.push(v);if(row.some(x=>x.trim()))rows.push(row);row=[];v="";}else v+=c;}row.push(v);if(row.some(x=>x.trim()))rows.push(row);return rows;}
function ema(a,p){const k=2/(p+1);let e=null;return a.map(x=>{e=e===null?x:x*k+e*(1-k);return e;});}
function rsi(a,p=14){const out=Array(a.length).fill(null);if(a.length<=p)return out;let g=0,l=0;for(let i=1;i<=p;i++){const d=a[i]-a[i-1];g+=Math.max(d,0);l+=Math.max(-d,0);}g/=p;l/=p;out[p]=l===0?100:100-100/(1+g/l);for(let i=p+1;i<a.length;i++){const d=a[i]-a[i-1];g=(g*(p-1)+Math.max(d,0))/p;l=(l*(p-1)+Math.max(-d,0))/p;out[i]=l===0?100:100-100/(1+g/l);}return out;}
function atr(rows,p=14){const tr=rows.map((r,i)=>i?Math.max(r.high-r.low,Math.abs(r.high-rows[i-1].close),Math.abs(r.low-rows[i-1].close)):r.high-r.low);let a=null;return tr.map((x,i)=>{if(i<p-1)return null;if(i===p-1)a=tr.slice(0,p).reduce((s,v)=>s+v,0)/p;else a=(a*(p-1)+x)/p;return a;});}

function applyDataQualityGate(item,now=new Date()){
 const latest=item.latest||null,previous=item.previous||null;
 const parsedDate=latest?.date?Date.parse(latest.date+"T00:00:00Z"):NaN;
 const age=Number.isFinite(parsedDate)?Math.max(0,Math.floor((Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate())-parsedDate)/86400000)):null;
 const q=item.quality||{},reasons=[],warnings=[];
 const validLatest=!!latest&&[latest.open,latest.high,latest.low,latest.close].every(v=>Number.isFinite(Number(v))&&Number(v)>0)&&Number(latest.high)>=Math.max(Number(latest.open),Number(latest.close),Number(latest.low))&&Number(latest.low)<=Math.min(Number(latest.open),Number(latest.close));
 if(!validLatest)reasons.push("NO_VALID_LATEST_OHLC");
 if(age===null||age>7)reasons.push("STALE_OVER_7_DAYS");
 const validBars=Number(item.rows)||0;
 if(validBars<200)reasons.push("HISTORY_UNDER_200_VALID_BARS");
 const latestMove=previous&&Number(previous.close)>0&&latest&&Number.isFinite(Number(latest.close))?Math.abs(Number(latest.close)/Number(previous.close)-1):null;
 if(latestMove!==null&&latestMove>0.20)reasons.push("LATEST_LARGE_MOVE_REVIEW_REQUIRED");
 if((Number(q.invalidOHLC)||0)>0)warnings.push("HISTORICAL_INVALID_OHLC_ROWS_EXCLUDED");
 if((Number(q.duplicateDates)||0)>0)warnings.push("DUPLICATE_DATES_REMOVED_DURING_NORMALIZATION");
 if((Number(q.largeDailyMove)||0)>0)warnings.push("HISTORICAL_LARGE_MOVES_REVIEWED");
 if((Number(q.zeroVolume)||0)>0)warnings.push("ZERO_VOLUME_ROWS_PRESENT");
 if(/yahoo/i.test(String(item.provider||"")))reasons.push("FALLBACK_SOURCE_UNRANKED");
 const eligible=reasons.length===0;
 const status=!eligible?"BLOCK":warnings.length?"PASS_WITH_WARNINGS":"PASS";
 return {...item,dataQualityGate:{eligible,status,ageDays:age,validBars,requiredBars:200,latestDailyMovePct:latestMove===null?null:Number((latestMove*100).toFixed(2)),reasons,warnings},score:eligible?item.score:null,signal:eligible?item.signal:"BLOCKED · DATA QUALITY"};
}
function withContractReference(item){
 const contract=getContract(item.symbol);
 return {...item,contractReference:contract?{
  exchangeProductCode:contract.exchangeProductCode,
  exchange:contract.exchange,
  contractUnit:contract.contractUnit,
  contractSize:contract.contractSize,
  tickSize:contract.tickSize,
  tickValue:contract.tickValue,
  currency:contract.currency,
  status:contract.status,
  vendorMonthMapping:contract.vendorMonthMapping,
  contractMonth:contract.contractMonth,
  expiryDate:contract.expiryDate,
  initialMargin:contract.initialMargin,
  maintenanceMargin:contract.maintenanceMargin,
  executable:false,
  positionSizingAllowed:getPositionSizingGate(contract).allowed,
  positionSizingBlockReasons:getPositionSizingGate(contract).reasons
 }:null};
}
async function yahooFallback(cutoff,symbols=ASSETS){
 const results=new Map(),queue=[...symbols];let next=0;
 const worker=async()=>{while(next<queue.length){const [symbol,name]=queue[next++];const quality={sourceRows:0,invalidOHLC:0,duplicateDates:0,zeroVolume:0,largeDailyMove:0};try{
  const url="https://query1.finance.yahoo.com/v8/finance/chart/"+encodeURIComponent(symbol)+"?range=5y&interval=1d&events=history";
  const r=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0 CommodityRadar/1.0","Accept":"application/json"},signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error("Yahoo HTTP "+r.status);
  const j=await r.json(),v=j?.chart?.result?.[0];if(!v)throw new Error("No chart result");
  const q=v.indicators?.quote?.[0]||{},ts=v.timestamp||[],history=[];
  for(let i=0;i<ts.length;i++){
   quality.sourceRows++;
   const open=q.open?.[i],high=q.high?.[i],low=q.low?.[i],close=q.close?.[i],rawVolume=q.volume?.[i],volume=Number.isFinite(rawVolume)&&rawVolume>=0?rawVolume:0,date=new Date(ts[i]*1000).toISOString().slice(0,10);
   if(date<cutoff)continue;
   if(![open,high,low,close].every(Number.isFinite)||open<=0||close<=0||high<Math.max(open,close,low)||low>Math.min(open,close)|| (rawVolume!=null&&(!Number.isFinite(rawVolume)||rawVolume<0))){quality.invalidOHLC++;continue;}
   if(volume===0)quality.zeroVolume++;
   history.push({date,open,high,low,close,volume});
  }
  history.sort((a,b)=>a.date.localeCompare(b.date));
  const seen=new Set();
  for(let i=history.length-1;i>=0;i--){if(seen.has(history[i].date)){quality.duplicateDates++;history.splice(i,1);}else seen.add(history[i].date);}
  for(let i=1;i<history.length;i++)if(Math.abs(history[i].close/history[i-1].close-1)>.2)quality.largeDailyMove++;
  results.set(symbol,{history,quality});
 }catch(e){results.set(symbol,{history:[],quality});}}
 };
 await Promise.all(Array.from({length:5},worker));
 return results;
}
module.exports = async (req,res)=>{try{if(req.method!=="GET"){res.status(405).json({error:"Method not allowed"});return;}const years=Math.min(5,Math.max(3,Number(req.query?.years)||5));const cutoff=new Date();cutoff.setUTCFullYear(cutoff.getUTCFullYear()-years);let rows=[],primaryError=null,provider="Aethereal Data CSV";try{const response=await fetch(SOURCE,{signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error("CSV source HTTP "+response.status);const text=await response.text();rows=csvParse(text);if(rows.length<2)throw new Error("CSV nguồn không có dữ liệu");}catch(e){primaryError=e;provider="Yahoo Finance fallback";const backup=await yahooFallback(cutoff.toISOString().slice(0,10));const instruments=ASSETS.map(([symbol,name])=>{const item=backup.get(symbol)||{history:[],quality:{sourceRows:0,invalidOHLC:0,duplicateDates:0,zeroVolume:0,largeDailyMove:0}},history=item.history;return withContractReference(applyDataQualityGate({symbol,name,quality:item.quality,rows:history.length,latest:history.at(-1)||null,previous:history.at(-2)||null,changePct:history.length>1?((history.at(-1).close-history.at(-2).close)/history.at(-2).close)*100:null,history,provider:"Yahoo Finance fallback",indicators:null,score:null,signal:"FALLBACK / UNRANKED",sourceDecision:"FALLBACK_SOURCE_USED"}));});const sourceSummary={primary:"Aethereal Data CSV",fallback:"Yahoo Finance",fallbackQueried:ASSETS.length,backupSelected:instruments.filter(x=>x.rows>0).length,primaryRetained:0,policy:"Primary CSV unavailable; Yahoo fallback used. Data quality gate still controls eligibility.",decisions:instruments.map(x=>({symbol:x.symbol,selected:"Yahoo Finance",reason:x.rows>0?"Fallback supplied history; eligibility remains gated":"Fallback supplied no valid history"}))};res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=900");res.status(200).json({ok:true,provider,primaryProvider:"Aethereal Data CSV",primaryError:primaryError.message,frequency:"Daily",years,from:cutoff.toISOString().slice(0,10),updatedAt:new Date().toISOString(),count:instruments.length,available:instruments.filter(x=>x.rows>=200).length,qualitySummary:{invalidOHLC:instruments.reduce((a,x)=>a+(x.quality?.invalidOHLC||0),0),duplicateDates:instruments.reduce((a,x)=>a+(x.quality?.duplicateDates||0),0),zeroVolume:instruments.reduce((a,x)=>a+(x.quality?.zeroVolume||0),0),largeDailyMove:instruments.reduce((a,x)=>a+(x.quality?.largeDailyMove||0),0)},sourceManager:sourceSummary,instruments,notice:"CSV chính không khả dụng; dữ liệu dự phòng Yahoo Finance. Không phải giá realtime; chưa tính điểm xếp hạng trên nguồn dự phòng."});return;}const h=rows[0].map(x=>x.trim().toLowerCase());const ix={date:h.indexOf("date"),symbol:h.indexOf("symbol"),name:h.indexOf("name"),open:h.indexOf("open"),high:h.indexOf("high"),low:h.indexOf("low"),close:h.indexOf("close"),volume:h.indexOf("volume")};for(const k of Object.keys(ix))if(ix[k]<0)throw new Error("Thiếu cột "+k);const allowed=new Set(ASSETS.map(x=>x[0]));const grouped=new Map(),quality=new Map();for(const r of rows.slice(1)){const sym=r[ix.symbol];if(!allowed.has(sym))continue;const q=quality.get(sym)||{sourceRows:0,invalidOHLC:0,duplicateDates:0,zeroVolume:0,largeDailyMove:0};q.sourceRows++;quality.set(sym,q);const date=r[ix.date];if(!date||!/^\d{4}-\d{2}-\d{2}/.test(date)||new Date(date)<cutoff)continue;const vals=["open","high","low","close","volume"].map(k=>Number(r[ix[k]]));if(vals.some(x=>!Number.isFinite(x))){q.invalidOHLC++;continue;}const [open,high,low,close,volume]=vals;if(close<=0||open<=0||high<Math.max(open,close,low)||low>Math.min(open,close)||volume<0){q.invalidOHLC++;continue;}if(volume===0)q.zeroVolume++;if(!grouped.has(sym))grouped.set(sym,[]);grouped.get(sym).push({date,open,high,low,close,volume});}for(const [sym,hist] of grouped){hist.sort((a,b)=>a.date.localeCompare(b.date));const seen=new Set();for(let i=hist.length-1;i>=0;i--){if(seen.has(hist[i].date)){quality.get(sym).duplicateDates++;hist.splice(i,1);}else seen.add(hist[i].date);}for(let i=1;i<hist.length;i++)if(Math.abs(hist[i].close/hist[i-1].close-1)>.2)quality.get(sym).largeDailyMove++;}let instruments=ASSETS.map(([symbol,name])=>{const history=(grouped.get(symbol)||[]).sort((a,b)=>a.date.localeCompare(b.date));if(history.length<200)return {symbol,name,provider,quality:quality.get(symbol)||{sourceRows:0,invalidOHLC:0,duplicateDates:0,zeroVolume:0,largeDailyMove:0},rows:history.length,latest:history.at(-1)||null,previous:history.at(-2)||null,changePct:history.length>1?((history.at(-1).close-history.at(-2).close)/history.at(-2).close)*100:null,history,indicators:null,score:null,signal:"INSUFFICIENT HISTORY"};const c=history.map(x=>x.close),e21=ema(c,21),e50=ema(c,50),e200=ema(c,200),rr=rsi(c),aa=atr(history);const i=c.length-1,last=history[i],previous=history[i-1]||null,score=(last.close>e21[i]?25:0)+(e21[i]>e50[i]?25:0)+(e50[i]>e200[i]?25:0)+(rr[i]>=55?25:rr[i]>=50?15:0);return {symbol,name,quality:quality.get(symbol)||{sourceRows:0,invalidOHLC:0,duplicateDates:0,zeroVolume:0,largeDailyMove:0},rows:history.length,latest:last,previous,changePct:previous?((last.close-previous.close)/previous.close)*100:null,indicators:{rsi14:rr[i],ema21:e21[i],ema50:e50[i],ema200:e200[i],atr14:aa[i]},score,signal:score>=75?"STRONG":score>=50?"WATCH":"WEAK",history};}).sort((a,b)=>(b.score??-1)-(a.score??-1));
const now=new Date();now.setUTCHours(0,0,0,0);
const needsBackup=instruments.filter(x=>{const d=x.latest?.date?new Date(x.latest.date+"T00:00:00Z"):null;return !x.rows||x.rows<200||!d||(now-d)/86400000>7;});
const backup=needsBackup.length?await yahooFallback(cutoff.toISOString().slice(0,10),needsBackup.map(x=>[x.symbol,x.name])):new Map();
const sourceDecisions=[];
instruments=instruments.map(x=>{
 const candidate=backup.get(x.symbol),bh=candidate?.history||[],base=x.history||[];
 const baseDate=x.latest?.date||"",backupDate=bh.at(-1)?.date||"";
 const eligible=bh.length>=2&&bh.length>=base.length&&(!baseDate||backupDate>=baseDate);
 if(eligible){
  const prev=bh.at(-2)||null,last=bh.at(-1);
  const chosen={...x,history:bh,rows:bh.length,latest:last,previous:prev,changePct:prev?((last.close-prev.close)/prev.close)*100:null,quality:candidate.quality,provider:"Yahoo Finance fallback",indicators:null,score:null,signal:"FALLBACK / UNRANKED",sourceDecision:"BACKUP_SELECTED"};
  sourceDecisions.push({symbol:x.symbol,selected:"Yahoo Finance",reason:!base.length?"Primary missing":base.length<200?"Primary history <200": "Backup has at least as many bars and is not older"});
  return applyDataQualityGate(chosen);
 }
 sourceDecisions.push({symbol:x.symbol,selected:x.provider||provider,reason:!candidate?"Primary retained; backup not queried/available":!bh.length?"Backup has no valid candles":bh.length<base.length?"Backup history shorter":"Backup latest date older than primary"});
 return applyDataQualityGate({...x,sourceDecision:"PRIMARY_RETAINED"});
});
const sourceSummary={primary:"Aethereal Data CSV",fallback:"Yahoo Finance",fallbackQueried:needsBackup.length,backupSelected:sourceDecisions.filter(x=>x.selected==="Yahoo Finance").length,primaryRetained:sourceDecisions.filter(x=>x.selected!=="Yahoo Finance").length,policy:"Fallback only when it has >=2 valid bars, bar count >= primary, and latest date >= primary. No overwrite by shorter or older history.",decisions:sourceDecisions};
instruments=instruments.map(item=>{const contract=getContract(item.symbol);return {...item,contractReference:contract?{exchangeProductCode:contract.exchangeProductCode,exchange:contract.exchange,contractUnit:contract.contractUnit,contractSize:contract.contractSize,tickSize:contract.tickSize,tickValue:contract.tickValue,currency:contract.currency,status:contract.status,vendorMonthMapping:contract.vendorMonthMapping,contractMonth:contract.contractMonth,expiryDate:contract.expiryDate,initialMargin:contract.initialMargin,maintenanceMargin:contract.maintenanceMargin,executable:false,positionSizingAllowed:getPositionSizingGate(contract).allowed,positionSizingBlockReasons:getPositionSizingGate(contract).reasons}:null};});
res.setHeader("Cache-Control","s-maxage=900, stale-while-revalidate=3600");res.status(200).json({ok:true,provider,frequency:"Daily",years,from:cutoff.toISOString().slice(0,10),updatedAt:new Date().toISOString(),count:instruments.length,available:instruments.filter(x=>x.rows>=200).length,qualitySummary:{invalidOHLC:instruments.reduce((a,x)=>a+(x.quality?.invalidOHLC||0),0),duplicateDates:instruments.reduce((a,x)=>a+(x.quality?.duplicateDates||0),0),zeroVolume:instruments.reduce((a,x)=>a+(x.quality?.zeroVolume||0),0),largeDailyMove:instruments.reduce((a,x)=>a+(x.quality?.largeDailyMove||0),0)},sourceManager:sourceSummary,instruments,notice:"Dữ liệu cuối ngày, không phải giá realtime; dùng nghiên cứu và giáo dục."});}catch(e){res.status(502).json({ok:false,error:e.message,notice:"Không có dữ liệu giả được tạo."});}};
module.exports.applyDataQualityGate = applyDataQualityGate;
