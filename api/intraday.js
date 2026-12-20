const ALLOWED=new Set(["ZC=F","ZS=F","ZW=F","KE=F","ZM=F","ZL=F","KC=F","SB=F","CC=F","CT=F","OJ=F","GC=F","SI=F","HG=F","PL=F","PA=F","CL=F","BZ=F","NG=F","RB=F","HO=F","LE=F","HE=F","GF=F","LBS=F"]);
const CONFIG={"1m":{provider:"1m",range:"7d"},"5m":{provider:"5m",range:"60d"},"15m":{provider:"15m",range:"60d"},"1h":{provider:"1h",range:"730d"},"4h":{provider:"1h",range:"730d"}};
function aggregate4h(rows){const out=[];for(const r of rows){const d=new Date(r.time*1000),start=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),Math.floor(d.getUTCHours()/4)*4)/1000,last=out[out.length-1];if(!last||last.time!==start)out.push({time:start,date:new Date(start*1000).toISOString(),open:r.open,high:r.high,low:r.low,close:r.close,volume:r.volume||0});else{last.high=Math.max(last.high,r.high);last.low=Math.min(last.low,r.low);last.close=r.close;last.volume+=r.volume||0;}}return out;}
module.exports=async(req,res)=>{
 if(req.method!=="GET"){res.status(405).json({ok:false,error:"Method not allowed"});return;}
 const symbol=String(req.query?.symbol||""),interval=String(req.query?.interval||"");
 if(!ALLOWED.has(symbol)||!CONFIG[interval]){res.status(400).json({ok:false,error:"Unsupported symbol or interval"});return;}
 try{
  const cfg=CONFIG[interval],url="https://query1.finance.yahoo.com/v8/finance/chart/"+encodeURIComponent(symbol)+"?range="+cfg.range+"&interval="+cfg.provider+"&events=history";
  let response=await fetch(url,{headers:{"User-Agent":"Mozilla/5.0 CommodityRadar/1.0","Accept":"application/json"},signal:AbortSignal.timeout(15000)});
  if(!response.ok){response=await fetch(url.replace("query1.finance.yahoo.com","query2.finance.yahoo.com"),{headers:{"User-Agent":"Mozilla/5.0","Accept":"application/json"},signal:AbortSignal.timeout(15000)});}
  if(!response.ok)throw new Error("Yahoo Finance HTTP "+response.status);
  const json=await response.json(),result=json?.chart?.result?.[0],err=json?.chart?.error;
  if(err||!result)throw new Error(err?.description||"Intraday data unavailable");
  const q=result.indicators?.quote?.[0]||{},ts=result.timestamp||[],rows=[];
  for(let i=0;i<ts.length;i++){const open=q.open?.[i],high=q.high?.[i],low=q.low?.[i],close=q.close?.[i],volume=q.volume?.[i]||0;if([open,high,low,close].every(Number.isFinite))rows.push({time:ts[i],date:new Date(ts[i]*1000).toISOString(),open,high,low,close,volume});}
  const candles=interval==="4h"?aggregate4h(rows):rows;
  if(!candles.length)throw new Error("Nguồn chưa có nến "+interval+" cho "+symbol);
  res.setHeader("Cache-Control","s-maxage=60, stale-while-revalidate=120");
  res.status(200).json({ok:true,symbol,interval,provider:"Yahoo Finance chart",frequency:interval==="4h"?"4h aggregated from 1h":"native "+interval,updatedAt:new Date().toISOString(),count:candles.length,candles,notice:"Dữ liệu intraday từ nguồn bên ngoài; độ trễ và khả năng truy cập phụ thuộc nhà cung cấp."});
 }catch(e){res.status(502).json({ok:false,symbol,interval,error:e.message,notice:"Không tự tạo nến thay thế khi nguồn intraday không có dữ liệu."});}
};