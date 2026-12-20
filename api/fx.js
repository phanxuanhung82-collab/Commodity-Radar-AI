module.exports=async(req,res)=>{
 if(req.method!=="GET"){res.status(405).json({ok:false,error:"Method not allowed"});return;}
 try{
  const r=await fetch("https://open.er-api.com/v6/latest/USD",{signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw new Error("FX provider HTTP "+r.status);
  const j=await r.json();
  const rate=Number(j?.rates?.VND);
  if(j.result!=="success"||!Number.isFinite(rate)||rate<=0)throw new Error("USD/VND unavailable");
  res.setHeader("Cache-Control","s-maxage=1800, stale-while-revalidate=3600");
  res.status(200).json({ok:true,pair:"USD/VND",rate,provider:"open.er-api.com",updatedAt:j.time_last_update_utc||null,base:"USD",quote:"VND",type:"reference_mid_rate",notice:"Tỷ giá tham khảo thị trường; không phải tỷ giá mua/bán của ngân hàng."});
 }catch(e){res.status(502).json({ok:false,error:e.message,notice:"Không có tỷ giá giả được tạo."});}
};