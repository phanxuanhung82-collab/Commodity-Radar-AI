const BASE="https://api.fireant.vn";
const CATEGORIES=new Set(["Metals","Energies","Grains","Softs"]);
function json(res,status,body){res.setHeader("Cache-Control","no-store");res.status(status).json(body);}
module.exports=async(req,res)=>{
 if(req.method!=="GET")return json(res,405,{ok:false,error:"Method not allowed"});
 const token=process.env.FIREANT_ACCESS_TOKEN;
 if(!token)return json(res,200,{ok:true,provider:"FireAnt REST API",status:"AUTH_REQUIRED",authenticated:false,contractCatalog:[],notice:"Chưa cấu hình FIREANT_ACCESS_TOKEN. Cần OAuth2 hợp lệ với scope symbols-read; không có dữ liệu hợp đồng giả lập."});
 const action=String(req.query?.action||"contracts");
 const headers={Authorization:"Bearer "+token,Accept:"application/json"};
 try{
  if(action==="overview"){
   const categories=["Metals","Energies","Grains","Softs"];
   const results=await Promise.all(categories.map(async category=>{
    const r=await fetch(BASE+"/symbols/commodities/"+category,{headers,signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw new Error("FireAnt "+category+" HTTP "+r.status);
    const data=await r.json();return {category,count:Array.isArray(data)?data.length:0,contracts:Array.isArray(data)?data:[]};
   }));
   return json(res,200,{ok:true,provider:"FireAnt REST API",status:"CONNECTED",authenticated:true,updatedAt:new Date().toISOString(),categories:results.map(({category,count})=>({category,count})),contractCatalog:results.flatMap(x=>x.contracts),notice:"Danh mục hợp đồng tháng cụ thể từ FireAnt. Chưa xác nhận endpoint giá realtime; historical quotes được cung cấp riêng."});
  }
  if(action==="contracts"){
   const category=String(req.query?.category||"Metals");
   if(!CATEGORIES.has(category))return json(res,400,{ok:false,error:"Unsupported commodity category"});
   const r=await fetch(BASE+"/symbols/commodities/"+encodeURIComponent(category),{headers,signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw new Error("FireAnt HTTP "+r.status);
   const data=await r.json();
   return json(res,200,{ok:true,provider:"FireAnt REST API",status:"CONNECTED",authenticated:true,category,updatedAt:new Date().toISOString(),count:Array.isArray(data)?data.length:0,contractCatalog:Array.isArray(data)?data:[],notice:"Danh mục hợp đồng cụ thể từ FireAnt. Đây là metadata hợp đồng, không phải báo giá realtime."});
  }
  if(action==="history"){
   const symbol=String(req.query?.symbol||"").trim();
   if(!/^[A-Za-z0-9._-]{2,32}$/.test(symbol))return json(res,400,{ok:false,error:"Invalid FireAnt CQG symbol"});
   const endDate=req.query?.endDate?new Date(String(req.query.endDate)):new Date();
   const startDate=req.query?.startDate?new Date(String(req.query.startDate)):new Date(endDate.getTime()-180*86400000);
   if(!Number.isFinite(startDate.getTime())||!Number.isFinite(endDate.getTime())||startDate>endDate||endDate-startDate>5*366*86400000)return json(res,400,{ok:false,error:"Invalid date range (maximum 5 years)"});
   const qs=new URLSearchParams({startDate:startDate.toISOString(),endDate:endDate.toISOString(),offset:"0",limit:"1000"});
   const r=await fetch(BASE+"/symbols/"+encodeURIComponent(symbol)+"/historical-quotes?"+qs,{headers,signal:AbortSignal.timeout(15000)});
   if(!r.ok)throw new Error("FireAnt HTTP "+r.status);
   const data=await r.json();
   const quotes=Array.isArray(data)?data:[];
   return json(res,200,{ok:true,provider:"FireAnt REST API",status:"CONNECTED",symbol,updatedAt:new Date().toISOString(),count:quotes.length,quotes,notice:"Dữ liệu lịch sử theo hợp đồng/mã được yêu cầu; chưa phải luồng realtime."});
  }
  return json(res,400,{ok:false,error:"Unsupported action"});
 }catch(e){
  const status=/HTTP 401|HTTP 403/.test(e.message)?503:502;
  return json(res,status,{ok:false,provider:"FireAnt REST API",status:status===503?"AUTH_ERROR":"SOURCE_ERROR",error:e.message,notice:"Không thay thế dữ liệu FireAnt bằng giá ước tính."});
 }
};
