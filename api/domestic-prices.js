const SOURCES = {
  coffee: [{name:"Giacaphe.com",url:"https://giacaphe.com/gia-ca-phe-hom-nay/",types:["purchase"],status:"LIVE_ADAPTER",note:"Giá thu mua nội địa và giá trung bình/cao nhất; ngày giá lấy từ trang nguồn."}],
  rubber: [{name:"Vietnam Rubber Group – Trade Portal",url:"https://trade.vrg.vn/en/product-price-list",types:["factory"],status:"LIVE_ADAPTER",note:"Bảng chào sản phẩm cao su theo doanh nghiệp; không đồng nhất với giá mủ nước tại vườn."},{name:"MXV / thị trường cao su quốc tế",url:"https://www.mxv.com.vn/",types:["futures"],status:"SOURCE_ONLY"}],
  sugar: [{name:"Hiệp hội Mía đường Việt Nam (VSSA)",url:"https://vssa.com.vn/",types:["factory","wholesale"],status:"SOURCE_ONLY"},{name:"MXV",url:"https://www.mxv.com.vn/",types:["futures"],status:"SOURCE_ONLY"}],
  steel: [{name:"Thép Minh Tiến – bảng giá tham khảo",url:"https://sieuthisatthep.net/en/price-list/rebar/",types:["factory","retail"],status:"SOURCE_ONLY",note:"Giá tham khảo; VAT và báo giá cuối cùng có thể khác."},{name:"Sở Giao dịch hàng hóa Việt Nam (MXV)",url:"https://www.mxv.com.vn/",types:["futures"],status:"SOURCE_ONLY"}],
  oil: [{name:"Petrolimex – giá bán lẻ",url:"https://www.petrolimex.com.vn/",types:["retail"],status:"SOURCE_ONLY"},{name:"NYMEX / ICE",url:"https://www.cmegroup.com/markets/energy.html",types:["futures"],status:"SOURCE_ONLY"}],
  fertilizer: [{name:"Cục Trồng trọt và Bảo vệ thực vật",url:"https://www.ppd.gov.vn/",types:["wholesale","retail"],status:"SOURCE_ONLY"},{name:"World Bank Commodity Markets",url:"https://www.worldbank.org/en/research/commodity-markets",types:["futures"],status:"SOURCE_ONLY"}],
  metals: [{name:"Sở Giao dịch hàng hóa Việt Nam (MXV)",url:"https://www.mxv.com.vn/",types:["factory","wholesale"],status:"SOURCE_ONLY"},{name:"CME Group",url:"https://www.cmegroup.com/markets/metals.html",types:["futures"],status:"SOURCE_ONLY"}]
};
const CATEGORIES = [
  {id:"coffee",name:"Cà phê",unit:"VND/kg",types:["purchase","factory","retail","futures"],international:["KC=F","RC=F"]},
  {id:"rubber",name:"Cao su",unit:"VND/kg hoặc VND/tấn",types:["purchase","factory","retail","futures"],international:["TR=F"]},
  {id:"sugar",name:"Đường",unit:"VND/kg hoặc VND/tấn",types:["purchase","factory","retail","futures"],international:["SB=F"]},
  {id:"steel",name:"Thép",unit:"VND/kg hoặc VND/tấn",types:["purchase","factory","retail","futures"],international:["HRC=F"]},
  {id:"oil",name:"Dầu",unit:"VND/lít hoặc VND/tấn",types:["purchase","factory","retail","futures"],international:["CL=F","BZ=F"]},
  {id:"fertilizer",name:"Phân bón",unit:"VND/bao, VND/kg hoặc VND/tấn",types:["purchase","factory","retail","futures"],international:["UREA","DAP"]},
  {id:"metals",name:"Kim loại",unit:"VND/lượng, VND/kg hoặc VND/tấn",types:["purchase","factory","retail","futures"],international:["GC=F","SI=F","HG=F","PL=F","PA=F"]}
];
const TYPE_LABELS={purchase:"Giá thu mua",factory:"Giá tại nhà máy",retail:"Giá bán lẻ",futures:"Giá futures quốc tế"};

async function coffeePurchaseQuotes(){
  const url="https://giacaphe.com/gia-ca-phe-noi-dia/";
  try{
    const r=await fetch(url,{signal:AbortSignal.timeout(9000),headers:{"User-Agent":"Mozilla/5.0 CommodityRadarAI/1.0"}});
    if(!r.ok)throw new Error("HTTP "+r.status);
    const html=await r.text();
    const plain=html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ");
    const date=(plain.match(/Giá cà phê hôm nay ngày\s*(\d{1,2}\/\d{1,2}\/\d{4})/i)||[])[1]||null;
    const avg=(plain.match(/trung bình ở mức\s*([\d.,]+)\s*đ\/kg/i)||[])[1];
    const high=(plain.match(/cao nhất thu mua[^.]{0,220}?mức\s*([\d.,]+)\s*đ\/kg/i)||plain.match(/cao nhất[^.]{0,220}?mức\s*([\d.,]+)\s*đ\/kg/i)||[])[1];
    const parse=v=>v?Number(v.replace(/[.,]/g,"")):null;
    const quotes=[];
    if(parse(avg))quotes.push({category:"coffee",type:"purchase",product:"Giá thu mua trung bình",value:parse(avg),currency:"VND",unit:"kg",region:"Trung bình toàn vùng theo Giacaphe.com",source:"Giacaphe.com",sourceUrl:url,quoteDate:date,observedAt:new Date().toISOString(),status:date?"LIVE":"LIVE_UNDATED",note:"Giá tham khảo do nguồn tổng hợp khảo sát; có thể khác giá tại đại lý địa phương."});
    if(parse(high))quotes.push({category:"coffee",type:"purchase",product:"Giá thu mua cao nhất",value:parse(high),currency:"VND",unit:"kg",region:"Các vùng trọng điểm Tây Nguyên",source:"Giacaphe.com",sourceUrl:url,quoteDate:date,observedAt:new Date().toISOString(),status:date?"LIVE":"LIVE_UNDATED",note:"Giá cao nhất do nguồn công bố; không đại diện giá trung bình."});
    if(!quotes.length)throw new Error("Không nhận diện được giá thu mua trong trang nguồn");
    return quotes;
  }catch(e){return [{category:"coffee",type:"purchase",source:"Giacaphe.com",sourceUrl:url,status:"UNAVAILABLE",error:e.message}];}
}

async function rubberFactoryQuotes(){
  const url="https://trade.vrg.vn/en";
  try{
    const r=await fetch(url,{signal:AbortSignal.timeout(9000),headers:{"User-Agent":"Mozilla/5.0 CommodityRadarAI/1.0"}});
    if(!r.ok)throw new Error("HTTP "+r.status);
    const html=await r.text();
    const plain=html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ");
    const block=(plain.match(/SVR CV 50([\s\S]{0,2200}?)(?=SVR CV 60|SVR 3L|SVR CV 50|$)/i)||[])[1]||"";
    const row=/(\d{1,2})\s+SVR CV 50\s+(.{5,140}?)\s+([\d,]+)\s*₫\s+\$([\d,]+)\s+([\d.]+)/g;
    const quotes=[];let m;
    while((m=row.exec(block))!==null){
      quotes.push({category:"rubber",type:"factory",product:"SVR CV 50",company:m[2].trim(),value:Number(m[3].replace(/,/g,"")),currency:"VND",unit:"tonne",fobUsd:Number(m[4].replace(/,/g,"")),quantityTon:Number(m[5]),region:m[2].trim(),source:"Vietnam Rubber Group – Trade Portal",sourceUrl:url,observedAt:new Date().toISOString(),quoteDate:null,dateBasis:"retrieved_at",status:"LIVE_UNDATED",note:"Giá chào sản phẩm cao su SVR CV 50 theo doanh nghiệp; USD là giá FOB công bố. Không phải giá thu mua mủ nước tại vườn."});
    }
    if(!quotes.length)throw new Error("Không nhận diện được dòng giá SVR CV 50 theo doanh nghiệp");
    return quotes;
  }catch(e){return [{category:"rubber",type:"factory",source:"Vietnam Rubber Group – Trade Portal",sourceUrl:url,status:"UNAVAILABLE",error:e.message}];}
}
module.exports=async(req,res)=>{
  if(req.method!=="GET"){res.status(405).json({ok:false,error:"Method not allowed"});return;}
  const [coffee,rubber]=await Promise.all([coffeePurchaseQuotes(),rubberFactoryQuotes()]);
  const live=[...coffee.filter(q=>Number.isFinite(q.value)),...rubber.filter(q=>Number.isFinite(q.value))];
  const categories=CATEGORIES.map(c=>({...c,typeLabels:Object.fromEntries(c.types.map(t=>[t,TYPE_LABELS[t]])),sources:SOURCES[c.id]}));
  res.setHeader("Cache-Control","s-maxage=300, stale-while-revalidate=900");
  res.status(200).json({ok:true,version:"NEXT82",updatedAt:new Date().toISOString(),categories,liveQuotes:live,sourceChecks:[{category:"coffee",status:coffee.some(q=>Number.isFinite(q.value))?"LIVE":"UNAVAILABLE",source:"Giacaphe.com",error:coffee.find(q=>q.error)?.error||null},{category:"rubber",status:rubber.some(q=>Number.isFinite(q.value))?"LIVE_UNDATED":"UNAVAILABLE",source:"Vietnam Rubber Group – Trade Portal",error:rubber.find(q=>q.error)?.error||null}],policy:{neverMixTypes:true,neverInventPrices:true,manualEntriesStoredOnDevice:true,compareOnlyAfterUnitAndCurrencyNormalization:true}});
};