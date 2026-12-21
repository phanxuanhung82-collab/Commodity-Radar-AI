const ENDPOINT="https://hist.databento.com/v0/timeseries.get_range";
function reply(res,status,body){res.setHeader("Cache-Control","no-store");res.status(status).json(body);}
module.exports=async(req,res)=>{
 if(req.method!=="GET")return reply(res,405,{ok:false,error:"Method not allowed"});
 const key=process.env.DATABENTO_API_KEY;
 if(!key)return reply(res,200,{ok:true,status:"AUTH_REQUIRED",provider:"Databento · ICE Futures US",authenticated:false,notice:"Cần DATABENTO_API_KEY trong Vercel Preview. Không tạo dữ liệu giả."});
 const action=String(req.query?.action||"");
 if(action==="status")return reply(res,200,{ok:true,status:"CONFIGURED_UNVERIFIED",provider:"Databento",authenticated:false,notice:"Có DATABENTO_API_KEY trong môi trường này; chưa xác thực quyền dataset hoặc phát sinh truy vấn tính phí."});
 const dataset=String(req.query?.dataset||"IFUS.IMPACT");
 if(!["IFUS.IMPACT"].includes(dataset))return reply(res,400,{ok:false,error:"Dataset chưa được cho phép"});
 const symbol=String(req.query?.symbol||"").trim();
 const start=String(req.query?.start||"");
 const end=String(req.query?.end||"");
 if(!/^[A-Za-z0-9 .!_-]{2,40}$/.test(symbol))return reply(res,400,{ok:false,error:"Nhập raw symbol hợp đồng ICE hợp lệ"});
 if(!/^20\\d{2}-\\d{2}-\\d{2}$/.test(start)||!/^20\\d{2}-\\d{2}-\\d{2}$/.test(end)||start>=end)return reply(res,400,{ok:false,error:"Khoảng ngày không hợp lệ; dùng YYYY-MM-DD và ngày kết thúc sau ngày bắt đầu"});
 const form=new URLSearchParams({dataset,symbols:symbol,schema:"ohlcv-1d",start,end,stype_in:"raw_symbol",encoding:"json",pretty_px:"true",pretty_ts:"true",map_symbols:"true"});
 try{
  const auth=Buffer.from(key+":").toString("base64");
  const response=await fetch(ENDPOINT,{method:"POST",headers:{Authorization:"Basic "+auth,"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},body:form.toString(),signal:AbortSignal.timeout(25000)});
  const raw=await response.text();
  if(!response.ok)return reply(res,response.status===401?401:502,{ok:false,status:response.status===401?"AUTH_FAILED":"SOURCE_ERROR",provider:"Databento",error:raw.slice(0,700)||("HTTP "+response.status),notice:"Không có dữ liệu thay thế tự động; kiểm tra quyền truy cập dataset và chi phí trước khi thử lại."});
  const rows=raw.split(/\\r?\\n/).filter(Boolean).map(line=>{try{return JSON.parse(line);}catch{return null;}}).filter(Boolean);
  const candles=rows.map(x=>{
   const ts=x.ts_event||x.ts_recv||x.timestamp;
   const time=ts?Math.floor(new Date(ts).getTime()/1000):NaN;
   return {time,date:ts?String(ts).slice(0,10):"",open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume||0),symbol:x.symbol||symbol};
  }).filter(x=>Number.isFinite(x.time)&&x.date&&[x.open,x.high,x.low,x.close].every(Number.isFinite)&&x.open>0&&x.close>0&&x.high>=Math.max(x.open,x.close,x.low)&&x.low<=Math.min(x.open,x.close));
  candles.sort((a,b)=>a.time-b.time);
  return reply(res,200,{ok:true,status:"CONNECTED",provider:"Databento · ICE Futures US",dataset,symbol,requestedStart:start,requestedEnd:end,count:candles.length,candles,notice:"OHLCV-1d lịch sử từ ICE iMpact; dữ liệu lịch sử có thể trễ. Chi phí sử dụng phụ thuộc lượng dữ liệu và quyền dataset."});
 }catch(e){return reply(res,502,{ok:false,status:"SOURCE_ERROR",provider:"Databento",error:String(e.message||e),notice:"Không tạo dữ liệu giả."});}
};