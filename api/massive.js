const BASE="https://api.massive.com/futures/v1";
function reply(res,status,body){res.setHeader("Cache-Control","no-store");res.status(status).json(body);}
module.exports=async(req,res)=>{
 if(req.method!=="GET")return reply(res,405,{ok:false,error:"Method not allowed"});
 const key=process.env.MASSIVE_API_KEY;
 if(!key)return reply(res,200,{ok:true,provider:"Massive Futures",status:"AUTH_REQUIRED",authenticated:false,notice:"Cần MASSIVE_API_KEY trong Vercel Preview. Không tạo dữ liệu giả."});
 const action=String(req.query?.action||"products");
 const headers={Accept:"application/json"};
 const call=async(path)=>{
  const url=new URL(BASE+path);url.searchParams.set("apiKey",key);
  const r=await fetch(url.toString(),{headers,signal:AbortSignal.timeout(15000)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error("Massive HTTP "+r.status+": "+(data.error||data.message||"request failed"));
  if(data.status==="ERROR")throw new Error(data.error||"Massive API error");
  return data;
 };
 try{
  if(action==="products"){
   const d=await call("/products?limit=1000&sort=product_code.asc");
   const products=Array.isArray(d.results)?d.results:[];
   return reply(res,200,{ok:true,status:"CONNECTED",provider:"Massive Futures",count:products.length,products,notice:"Danh mục sản phẩm futures do Massive cung cấp; không đồng nghĩa đủ 25 mặt hàng của Radar."});
  }
  if(action==="contracts"){
   const product=String(req.query?.product||"").toUpperCase();
   if(!/^[A-Z0-9]{1,8}$/.test(product))return reply(res,400,{ok:false,error:"Invalid product code"});
   const params=new URLSearchParams({product_code:product,limit:"1000",sort:"ticker.asc"});
   if(req.query?.date)params.set("date",String(req.query.date));
   if(req.query?.active==="true")params.set("active","true");
   params.set("type","single");
   const d=await call("/contracts?"+params.toString());
   const contracts=Array.isArray(d.results)?d.results:[];
   return reply(res,200,{ok:true,status:"CONNECTED",provider:"Massive Futures",product,count:contracts.length,contracts,notice:"Hợp đồng tháng độc lập; không ghép thành chuỗi continuous."});
  }
  if(action==="history"){
   const ticker=String(req.query?.ticker||"").toUpperCase();
   if(!/^[A-Z0-9]{2,16}$/.test(ticker))return reply(res,400,{ok:false,error:"Invalid contract ticker"});
   const resolution=String(req.query?.resolution||"1session");
   if(!["1session","1hour","1min","1day","1week","1month"].includes(resolution))return reply(res,400,{ok:false,error:"Unsupported resolution"});
   const params=new URLSearchParams({resolution,limit:"500",sort:"window_start.asc"});
   if(req.query?.from)params.set("window_start.gte",String(req.query.from));
   const d=await call("/aggs/"+encodeURIComponent(ticker)+"?"+params.toString());
   const results=Array.isArray(d.results)?d.results:[];
   const candles=results.map(x=>({time:Math.floor(Number(x.window_start)/1e9),date:x.session_end_date||new Date(Number(x.window_start)/1e6).toISOString().slice(0,10),open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close),volume:Number(x.volume||0)})).filter(x=>Number.isFinite(x.time)&&[x.open,x.high,x.low,x.close].every(Number.isFinite)&&x.open>0&&x.high>=Math.max(x.open,x.close,x.low)&&x.low<=Math.min(x.open,x.close)&&x.close>0);
   return reply(res,200,{ok:true,status:"CONNECTED",provider:"Massive Futures",ticker,resolution,count:candles.length,candles,notice:"OHLC lịch sử theo đúng mã hợp đồng. Dữ liệu Basic có độ trễ; không phải giá realtime."});
  }
  return reply(res,400,{ok:false,error:"Unsupported action"});
 }catch(e){return reply(res,502,{ok:false,status:"SOURCE_ERROR",provider:"Massive Futures",error:String(e.message||e),notice:"Không thay thế dữ liệu bằng giá ước tính."});}
};