const SOURCE = "https://dataset.aethereal.top/files/commodity-prices.csv";
const WORLD_BANK_XLSX = "https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx";
const WORLD_BANK_MATCHERS = {
  "iron-ore": h => /iron\s*ore/i.test(h),
  "robusta": h => /coffee.*robusta|robusta.*coffee/i.test(h),
  "white-sugar": h => /sugar.*eu|eu.*sugar/i.test(h),
  "palm-oil": h => /palm\s*oil/i.test(h),
  "rubber-rss3": h => /rubber.*rss3|rss3.*rubber/i.test(h),
  "rubber-tsr20": h => /rubber.*tsr\s*20|tsr\s*20.*rubber/i.test(h)
};
function parseWorldBankWorkbook(buffer, cutoff) {
  const XLSX = require("xlsx");
  const wb = XLSX.read(buffer, {type:"buffer", cellDates:false});
  const sheetName = wb.SheetNames.find(n => /monthly\s+prices/i.test(n));
  if (!sheetName) throw new Error("World Bank workbook thiếu sheet Monthly Prices; sheets="+JSON.stringify(wb.SheetNames)+"; workbook bytes="+buffer.length);
  const matrix = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {header:1, raw:true, defval:null});
  if (matrix.length < 8) throw new Error("World Bank Monthly Prices không đủ dòng");
  const headers = matrix[4] || [], units = matrix[5] || [];
  const dateCol = headers.findIndex((v,i) => i===0 || /date|period/i.test(String(v||"")));
  const mapped = {};
  for (const item of SOURCE_PLAN) {
    const matcher = WORLD_BANK_MATCHERS[item.id];
    const candidates = [];
    for (let c=1;c<headers.length;c++) {
      const label = String(headers[c]||"").trim();
      if (label && matcher(label)) candidates.push({column:c,label,unit:String(units[c]||"").trim()});
    }
    if (candidates.length===1) mapped[item.id]=candidates[0];
    else mapped[item.id]={error:candidates.length?"AMBIGUOUS_SERIES":"SERIES_NOT_FOUND",candidates};
  }
  const monthly = {};
  for (const item of SOURCE_PLAN) {
    const m=mapped[item.id];
    if (!m || m.error) { monthly[item.id]={status:m?.error||"SERIES_NOT_FOUND",history:[]}; continue; }
    const history=[];
    for (let r=6;r<matrix.length;r++) {
      const row=matrix[r]||[], rawDate=String(row[dateCol]??row[0]??"").trim();
      const match=rawDate.match(/^(\d{4})M(\d{2})$/i);
      if(!match) continue;
      const date=match[1]+"-"+match[2]+"-01";
      if(Date.parse(date+"T00:00:00Z")<cutoff.getTime()) continue;
      const raw=row[m.column];
      if(raw===null||raw===undefined||raw===""||raw==="…"||raw==="...") continue;
      const close=typeof raw==="number"?raw:Number(String(raw).replace(/,/g,""));
      if(!Number.isFinite(close)||close<=0) continue;
      history.push({date,open:null,high:null,low:null,close,volume:null});
    }
    const dedup=new Map(history.map(x=>[x.date,x]));
    const values=[...dedup.values()].sort((a,b)=>a.date.localeCompare(b.date));
    monthly[item.id]={status:values.length?"READY":"NO_VALUES",series:m.label,unit:m.unit,rows:values.length,latest:values.at(-1)||null,history:values};
  }
  return {sheetName,workbookSheets:wb.SheetNames,monthly};
}

const SOURCE_PLAN = [
{id:"iron-ore",provider:"World Bank Pink Sheet / SGX / Portara",reference:"Iron ore 62% Fe spot (USD/dmtu); SGX FEF is separate",url:"https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx",access:"FREE_OFFICIAL_MONTHLY_XLSX",status:"SOURCE_VERIFIED_PARSER_PENDING",latestReferencePeriod:"2026-11"},
{id:"robusta",provider:"World Bank Pink Sheet / ICO indicator",reference:"Coffee, Robusta (USD/kg); not ICE RC futures",url:"https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx",access:"FREE_OFFICIAL_MONTHLY_XLSX",status:"SOURCE_VERIFIED_PARSER_PENDING",latestReferencePeriod:"2026-11"},
{id:"white-sugar",provider:"World Bank Pink Sheet",reference:"Sugar EU (USD/kg); not ICE White Sugar futures",url:"https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx",access:"FREE_OFFICIAL_MONTHLY_XLSX",status:"SOURCE_VERIFIED_PARSER_PENDING",latestReferencePeriod:"2026-11"},
{id:"palm-oil",provider:"World Bank Pink Sheet",reference:"Palm oil Malaysia (USD/t); not BMD MPO futures",url:"https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx",access:"FREE_OFFICIAL_MONTHLY_XLSX",status:"SOURCE_VERIFIED_PARSER_PENDING",latestReferencePeriod:"2026-11"},
{id:"rubber-rss3",provider:"World Bank Pink Sheet",reference:"Rubber RSS3 (USD/kg); reference cash price, not SGX futures",url:"https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx",access:"FREE_OFFICIAL_MONTHLY_XLSX",status:"SOURCE_VERIFIED_PARSER_PENDING",latestReferencePeriod:"2026-11"},
{id:"rubber-tsr20",provider:"World Bank Pink Sheet",reference:"Rubber TSR20 (USD/kg); reference cash price, not SGX futures",url:"https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx",access:"FREE_OFFICIAL_MONTHLY_XLSX",status:"SOURCE_VERIFIED_PARSER_PENDING",latestReferencePeriod:"2026-11"}
]
const CATALOG = [
{ id:"corn",name:"Ngô",category:"Nông sản",exchange:"CBOT",unit:"cent/giạ",symbol:"ZC=F" },
{ id:"soybeans",name:"Đậu tương",category:"Nông sản",exchange:"CBOT",unit:"cent/giạ",symbol:"ZS=F" },
{ id:"wheat",name:"Lúa mì",category:"Nông sản",exchange:"CBOT",unit:"cent/giạ",symbol:"ZW=F" },
{ id:"kansas-wheat",name:"Lúa mì Kansas",category:"Nông sản",exchange:"CBOT",unit:"cent/giạ",symbol:"KE=F" },
{ id:"soybean-meal",name:"Khô đậu tương",category:"Nông sản",exchange:"CBOT",unit:"USD/tấn thiếu",symbol:"ZM=F" },
{ id:"soybean-oil",name:"Dầu đậu tương",category:"Nông sản",exchange:"CBOT",unit:"cent/pound",symbol:"ZL=F" },
{ id:"gold",name:"Vàng",category:"Kim loại",exchange:"COMEX",unit:"USD/ounce",symbol:"GC=F" },
{ id:"copper",name:"Đồng",category:"Kim loại",exchange:"COMEX",unit:"USD/pound",symbol:"HG=F" },
{ id:"silver",name:"Bạc",category:"Kim loại",exchange:"COMEX",unit:"USD/ounce",symbol:"SI=F" },
{ id:"platinum",name:"Bạch kim",category:"Kim loại",exchange:"NYMEX",unit:"USD/ounce",symbol:"PL=F" },
{ id:"aluminum",name:"Nhôm",category:"Kim loại",exchange:"COMEX",unit:"USD/tấn",symbol:"ALI=F" },
{ id:"iron-ore",name:"Quặng sắt",category:"Kim loại",exchange:"SGX",unit:"USD/tấn",symbol:null,referenceCode:"FEF" },
{ id:"robusta",name:"Cà phê Robusta",category:"Nguyên liệu công nghiệp",exchange:"ICE EU",unit:"USD/tấn",symbol:null,referenceCode:"RC" },
{ id:"arabica",name:"Cà phê Arabica",category:"Nguyên liệu công nghiệp",exchange:"ICE US",unit:"cent/pound",symbol:"KC=F" },
{ id:"cocoa",name:"Ca cao",category:"Nguyên liệu công nghiệp",exchange:"ICE US",unit:"USD/tấn",symbol:"CC=F" },
{ id:"sugar-11",name:"Đường 11",category:"Nguyên liệu công nghiệp",exchange:"ICE US",unit:"cent/pound",symbol:"SB=F" },
{ id:"white-sugar",name:"Đường trắng",category:"Nguyên liệu công nghiệp",exchange:"ICE EU",unit:"USD/tấn",symbol:null,referenceCode:"QW" },
{ id:"cotton",name:"Bông sợi",category:"Nguyên liệu công nghiệp",exchange:"ICE US",unit:"cent/pound",symbol:"CT=F" },
{ id:"palm-oil",name:"Dầu cọ thô",category:"Nguyên liệu công nghiệp",exchange:"BMD",unit:"MYR/tấn",symbol:null,referenceCode:"MPO" },
{ id:"rubber-rss3",name:"Cao su RSS3",category:"Nguyên liệu công nghiệp",exchange:"SGX",unit:"cent/kg",symbol:null,referenceCode:"RT" },
{ id:"rubber-tsr20",name:"Cao su TSR20",category:"Nguyên liệu công nghiệp",exchange:"SGX",unit:"cent/kg",symbol:null,referenceCode:"TF" },
{ id:"wti",name:"Dầu thô WTI",category:"Năng lượng",exchange:"NYMEX",unit:"USD/thùng",symbol:"CL=F" },
{ id:"brent",name:"Dầu Brent",category:"Năng lượng",exchange:"ICE",unit:"USD/thùng",symbol:"BZ=F" },
{ id:"natural-gas",name:"Khí tự nhiên",category:"Năng lượng",exchange:"NYMEX",unit:"USD/MMBtu",symbol:"NG=F" },
{ id:"heating-oil",name:"Dầu sưởi",category:"Năng lượng",exchange:"NYMEX",unit:"USD/gallon",symbol:"HO=F" }
];
function csvParse(s){const rows=[];let row=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i],n=s[i+1];if(c==='"'&&q&&n==='"'){v+='"';i++;}else if(c==='"')q=!q;else if(c===','&&!q){row.push(v);v="";}else if((c==='\n'||c==='\r')&&!q){if(c==='\r'&&n==='\n')i++;row.push(v);if(row.some(x=>x.trim()))rows.push(row);row=[];v="";}else v+=c;}row.push(v);if(row.some(x=>x.trim()))rows.push(row);return rows;}
function ema(a,p){const k=2/(p+1);let e=null;return a.map(x=>{e=e===null?x:x*k+e*(1-k);return e;});}
function rsi(a,p=14){const out=Array(a.length).fill(null);if(a.length<=p)return out;let g=0,l=0;for(let i=1;i<=p;i++){const d=a[i]-a[i-1];g+=Math.max(d,0);l+=Math.max(-d,0);}g/=p;l/=p;const value=()=>g===0&&l===0?50:l===0?100:100-100/(1+g/l);out[p]=value();for(let i=p+1;i<a.length;i++){const d=a[i]-a[i-1];g=(g*(p-1)+Math.max(d,0))/p;l=(l*(p-1)+Math.max(-d,0))/p;out[i]=value();}return out;}
const VCB_XML_URL="https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx";
async function fetchUsdVndRate(){
 const response=await fetch(VCB_XML_URL,{headers:{"User-Agent":"Mozilla/5.0 CommodityRadarAI/1.0"},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error("Vietcombank FX HTTP "+response.status);
 const xml=await response.text();
 const dateMatch=xml.match(/<DateTime>([^<]+)<\/DateTime>/i);
 const row=xml.match(/<Exrate\b(?=[^>]*CurrencyCode=["']USD["'])[^>]*>/i);
 if(!dateMatch||!row)throw new Error("Vietcombank XML thiếu ngày cập nhật hoặc USD");
 const attrs={};for(const m of row[0].matchAll(/([A-Za-z]+)="([^"]*)"/g))attrs[m[1]]=m[2];
 const attr=name=>Number((attrs[name]||"").replace(/,/g,""));
 const cashBuy=attr("Buy"),transferBuy=attr("Transfer"),sell=attr("Sell");
 if(![cashBuy,transferBuy,sell].every(Number.isFinite)||cashBuy<=0||transferBuy<=0||sell<=0)throw new Error("Tỷ giá USD không hợp lệ");
 const stamp=dateMatch[1].trim(),parsed=Date.parse(stamp+" GMT+0700");
 if(!Number.isFinite(parsed))throw new Error("Không đọc được thời điểm tỷ giá");
 const ageHours=(Date.now()-parsed)/3600000;
 return {provider:"Vietcombank",sourceUrl:VCB_XML_URL,updatedAt:stamp,updatedAtIso:new Date(parsed).toISOString(),ageHours:Number(ageHours.toFixed(2)),stale:ageHours>36,currency:"USD/VND",cashBuy,transferBuy,sell,mid:Number(((transferBuy+sell)/2).toFixed(2)),basis:"Midpoint of transfer-buy and sell; indicative conversion only"};
}
async function yahooHistory(symbol,cutoff){const p1=Math.floor(cutoff.getTime()/1000),p2=Math.floor(Date.now()/1000)+86400,url="https://query1.finance.yahoo.com/v8/finance/chart/"+encodeURIComponent(symbol)+"?period1="+p1+"&period2="+p2+"&interval=1d&events=history";const response=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0 CommodityRadarAI/1.0"},signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error("Yahoo chart HTTP "+response.status);const payload=await response.json(),result=payload?.chart?.result?.[0];if(!result)throw new Error(payload?.chart?.error?.description||"Yahoo chart không có dữ liệu");const q=result.indicators?.quote?.[0]||{},dates=result.timestamp||[],out=[];for(let i=0;i<dates.length;i++){const open=q.open?.[i],high=q.high?.[i],low=q.low?.[i],close=q.close?.[i],volume=q.volume?.[i]??null;if(![open,high,low,close].every(Number.isFinite)||open<=0||high<Math.max(open,close)||low>Math.min(open,close)||high<low)continue;out.push({date:new Date(dates[i]*1000).toISOString().slice(0,10),open,high,low,close,volume:Number.isFinite(volume)&&volume>=0?volume:null});}return out;}
function atr(rows,p=14){const tr=rows.map((r,i)=>i?Math.max(r.high-r.low,Math.abs(r.high-rows[i-1].close),Math.abs(r.low-rows[i-1].close)):r.high-r.low);let a=null;return tr.map((x,i)=>{if(i<p-1)return null;if(i===p-1)a=tr.slice(0,p).reduce((s,v)=>s+v,0)/p;else a=(a*(p-1)+x)/p;return a;});}
module.exports=async(req,res)=>{try{if(req.method!=="GET"){res.status(405).json({error:"Method not allowed"});return;}const years=Math.min(5,Math.max(3,Number(req.query?.years)||5)),cutoff=new Date();cutoff.setUTCFullYear(cutoff.getUTCFullYear()-years);let fxRate=null,fxError=null;try{fxRate=await fetchUsdVndRate();}catch(e){fxError=e.message;}const wbResponse=await fetch(WORLD_BANK_XLSX,{signal:AbortSignal.timeout(20000)});if(!wbResponse.ok)throw new Error("World Bank XLSX HTTP "+wbResponse.status);const wbBuffer=Buffer.from(await wbResponse.arrayBuffer());const wbData=parseWorldBankWorkbook(wbBuffer,cutoff);const response=await fetch(SOURCE,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error("CSV source HTTP "+response.status);const rows=csvParse(await response.text());if(rows.length<2)throw new Error("CSV nguồn không có dữ liệu");const h=rows[0].map(x=>x.trim().toLowerCase()),ix={date:h.indexOf("date"),symbol:h.indexOf("symbol"),open:h.indexOf("open"),high:h.indexOf("high"),low:h.indexOf("low"),close:h.indexOf("close"),volume:h.indexOf("volume")};for(const k of Object.keys(ix))if(ix[k]<0)throw new Error("Thiếu cột "+k);const allowed=new Set(CATALOG.map(x=>x.symbol).filter(Boolean)),grouped=new Map(),sourceBySymbol=new Map();let rejectedRows=0,duplicateRows=0,ignoredRows=0,outOfRangeRows=0,futureRows=0,scannedRows=0;const rejectionReasons={},invalidBySymbol={};const reject=(s,r)=>{invalidBySymbol[s]=(invalidBySymbol[s]||0)+1;rejectionReasons[r]=(rejectionReasons[r]||0)+1;};const today=new Date();today.setUTCHours(23,59,59,999);for(const row of rows.slice(1)){scannedRows++;const sym=(row[ix.symbol]||"").trim();if(!allowed.has(sym)){ignoredRows++;continue;}const date=(row[ix.date]||"").trim(),ms=Date.parse(date);if(!date||!Number.isFinite(ms)){rejectedRows++;reject(sym,"invalid_date");continue;}if(ms<cutoff.getTime()){outOfRangeRows++;continue;}if(ms>today.getTime()){futureRows++;continue;}const raw=["open","high","low","close"].map(k=>(row[ix[k]]??"").trim()),vol=(row[ix.volume]??"").trim();if(raw.some(x=>!x)){rejectedRows++;reject(sym,"missing_ohlc");continue;}const [open,high,low,close]=raw.map(Number),volume=vol===""?null:Number(vol);if(![open,high,low,close].every(Number.isFinite)||(volume!==null&&!Number.isFinite(volume))||open<=0||high<Math.max(open,close)||low>Math.min(open,close)||high<low||(volume!==null&&volume<0)){rejectedRows++;reject(sym,"invalid_ohlc_or_volume");continue;}if(!grouped.has(sym)){grouped.set(sym,new Map());sourceBySymbol.set(sym,"AETHEREAL_CSV");}const map=grouped.get(sym);if(map.has(date))duplicateRows++;map.set(date,{date,open,high,low,close,volume});}
const fallbackDiagnostics={attempted:[],used:[],returnedRows:{},status:{},errors:{}};for(const symbol of ["KE=F","ZM=F","ZL=F","CC=F","CT=F","ALI=F"]){const existing=[...(grouped.get(symbol)?.values()||[])];if(existing.length>=200)continue;fallbackDiagnostics.attempted.push(symbol);try{const alt=await yahooHistory(symbol,cutoff);fallbackDiagnostics.returnedRows[symbol]=alt.length;if(alt.length>=200){grouped.set(symbol,new Map(alt.map(x=>[x.date,x])));sourceBySymbol.set(symbol,"YAHOO_FINANCE_CHART");fallbackDiagnostics.used.push(symbol);fallbackDiagnostics.status[symbol]="USED";}else fallbackDiagnostics.status[symbol]=alt.length?"INSUFFICIENT_HISTORY":"EMPTY_RESPONSE";}catch(e){fallbackDiagnostics.status[symbol]="ERROR";fallbackDiagnostics.errors[symbol]=e.message;}}
const instruments=CATALOG.map(item=>{const wb=wbData.monthly[item.id];const history=item.symbol?[...(grouped.get(item.symbol)?.values()||[])].sort((a,b)=>a.date.localeCompare(b.date)):[];const coverage=!item.symbol?(wb?.status==="READY"?"MONTHLY_REFERENCE":"SOURCE_NOT_CONFIGURED"):history.length>=200?"READY":history.length?"INSUFFICIENT_HISTORY":"NO_DATA";if(!item.symbol&&wb?.status==="READY"){
 const closes=wb.history.map(v=>v.close),mi=closes.length-1,em21=ema(closes,21),em50=ema(closes,50),em200=closes.length>=200?ema(closes,200):null,rs=rsi(closes,14);
 const pct=n=>mi>=n?((closes[mi]/closes[mi-n])-1)*100:null;
 const monthlyIndicators={rsi14:rs[mi],ema21:em21[mi],ema50:em50[mi],ema200:em200?em200[mi]:null,return1m:pct(1),return3m:pct(3),return12m:pct(12),ema200Available:!!em200};
 return {...item,rows:0,coverage,latest:wb.latest,history:[],monthly:{frequency:"Monthly",source:"WORLD_BANK_PINK_SHEET",series:wb.series,unit:wb.unit,rows:wb.rows,history:wb.history,indicators:monthlyIndicators},indicators:monthlyIndicators,score:null,signal:"MONTHLY REFERENCE · NO DAILY SIGNAL"};
 }if(history.length<200)return {...item,rows:history.length,coverage,latest:history.at(-1)||null,history,indicators:null,score:null,signal:coverage==="SOURCE_NOT_CONFIGURED"?"SOURCE NOT CONFIGURED":coverage==="NO_DATA"?"NO SOURCE DATA":"INSUFFICIENT HISTORY"};const c=history.map(x=>x.close),e21=ema(c,21),e50=ema(c,50),e200=ema(c,200),rr=rsi(c),aa=atr(history),i=c.length-1,last=history[i],recent=history.slice(-20),flatCandles=recent.filter(x=>x.open===x.high&&x.high===x.low&&x.low===x.close).length,zeroVolumeCandles=recent.filter(x=>x.volume===0).length,missingVolumeCandles=recent.filter(x=>x.volume===null).length,ageDays=Math.floor((Date.now()-Date.parse(last.date+"T00:00:00Z"))/86400000),qualityWarnings=[];if(flatCandles>=5)qualityWarnings.push("FLAT_OHLC_"+flatCandles+"_OF_20");if(zeroVolumeCandles>=5)qualityWarnings.push("ZERO_VOLUME_"+zeroVolumeCandles+"_OF_20");if(missingVolumeCandles>=5)qualityWarnings.push("MISSING_VOLUME_"+missingVolumeCandles+"_OF_20");if(last.volume===null)qualityWarnings.push("LATEST_VOLUME_MISSING");if(ageDays>7)qualityWarnings.push("STALE_LAST_BAR_"+ageDays+"_DAYS");const qualityStatus=qualityWarnings.length?"CHECK":"OK";const score=(last.close>e21[i]?25:0)+(e21[i]>e50[i]?25:0)+(e50[i]>e200[i]?25:0)+(rr[i]>=55?25:rr[i]>=50?15:0);return {...item,rows:history.length,coverage,source:sourceBySymbol.get(item.symbol)||null,latest:last,quality:{status:qualityStatus,warnings:qualityWarnings,flatCandlesLast20:flatCandles,zeroVolumeLast20:zeroVolumeCandles,missingVolumeLast20:missingVolumeCandles,latestVolumeMissing:last.volume===null,lastBarAgeDays:ageDays},indicators:{rsi14:rr[i],ema21:e21[i],ema50:e50[i],ema200:e200[i],atr14:aa[i]},score,signal:qualityStatus==="CHECK"?"CHECK DATA":score>=75?"STRONG":score>=50?"WATCH":"WEAK",history};});
for(const x of instruments){if(x.coverage!=="MONTHLY_REFERENCE"||!x.monthly?.history?.length)continue;const factor=x.id==="iron-ore"||x.id==="palm-oil"?1:1;if(fxRate){x.monthly.vnd={rate:fxRate.mid,latest:Number((x.latest.close*factor*fxRate.mid).toFixed(2)),unit:x.id==="iron-ore"?"VND/dmtu":x.id==="palm-oil"?"VND/mt":"VND/kg",stale:fxRate.stale};}}
const monthlyRanked=instruments.filter(x=>x.coverage==="MONTHLY_REFERENCE"&&Number.isFinite(x.indicators?.return3m)&&Number.isFinite(x.indicators?.return12m)).map(x=>({...x,monthlyRankScore:0.35*x.indicators.return3m+0.65*x.indicators.return12m})).sort((a,b)=>b.monthlyRankScore-a.monthlyRankScore);
monthlyRanked.forEach((x,i)=>{x.monthlyRank=i+1;x.monthlyRankScore=Number(x.monthlyRankScore.toFixed(2));});
for(const x of instruments){const ranked=monthlyRanked.find(r=>r.id===x.id);if(ranked){x.monthly.monthlyRank=ranked.monthlyRank;x.monthly.monthlyRankScore=ranked.monthlyRankScore;}}
const counts={};for(const c of ["Nông sản","Kim loại","Nguyên liệu công nghiệp","Năng lượng"])counts[c]=instruments.filter(x=>x.category===c).length;
res.setHeader("Cache-Control","s-maxage=900, stale-while-revalidate=3600");res.status(200).json({ok:true,provider:"Aethereal CSV + Yahoo Finance chart fallback for verified CME/ICE tickers",frequency:"Daily",years,from:cutoff.toISOString().slice(0,10),updatedAt:new Date().toISOString(),count:instruments.length,sourcePlan:SOURCE_PLAN.map(p=>({...p,status:wbData.monthly[p.id]?.status||p.status,rows:wbData.monthly[p.id]?.rows||0,latest:wbData.monthly[p.id]?.latest||null,series:wbData.monthly[p.id]?.series||null,unit:wbData.monthly[p.id]?.unit||null})),fxRate:{...((fxRate)||{}),error:fxError,source:VCB_XML_URL},monthlyRanking:{method:"0.65 × return12m + 0.35 × return3m",items:monthlyRanked.map(x=>({id:x.id,name:x.name,rank:x.monthlyRank,score:x.monthlyRankScore,return3m:x.indicators.return3m,return12m:x.indicators.return12m,vnd:x.monthly?.vnd||null}))},worldBank:{provider:"World Bank Pink Sheet",sheet:wbData.sheetName,workbookSheets:wbData.workbookSheets,frequency:"Monthly",url:WORLD_BANK_XLSX},available:instruments.filter(x=>x.coverage==="READY").length,technicalReady:instruments.filter(x=>x.coverage==="READY"&&x.quality?.status==="OK").length,qualityCheck:instruments.filter(x=>x.quality?.status==="CHECK").length,categories:counts,dataQuality:{scannedRows,acceptedRows:instruments.reduce((n,x)=>n+x.rows,0),rejectedRows,outOfRangeRows,futureRows,duplicateRows,ignoredRows,rejectionReasons,invalidBySymbol,fallbackDiagnostics},coverage:{ready:instruments.filter(x=>x.coverage==="READY").length,technicalReady:instruments.filter(x=>x.coverage==="READY"&&x.quality?.status==="OK").length,qualityCheck:instruments.filter(x=>x.quality?.status==="CHECK").length,insufficient:instruments.filter(x=>x.coverage==="INSUFFICIENT_HISTORY").length,noData:instruments.filter(x=>x.coverage==="NO_DATA").length,sourceNotConfigured:instruments.filter(x=>x.coverage==="SOURCE_NOT_CONFIGURED").length,monthlyReference:instruments.filter(x=>x.coverage==="MONTHLY_REFERENCE").length},instruments,notice:"World Bank Pink Sheet cung cấp giá tham chiếu cuối tháng, không có OHLC/volume. Không dùng dữ liệu tháng để tạo nến ngày hoặc tín hiệu giao dịch ngày."});}catch(e){res.status(502).json({ok:false,error:e.message,notice:"Không có dữ liệu giả được tạo."});}};