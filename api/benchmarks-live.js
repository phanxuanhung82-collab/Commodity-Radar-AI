const SOURCE = "https://aidb.si/d/commodity-prices.csv";
const SERIES = [
  { id:"robusta", name:"Cà phê Robusta", match:["coffee, robusta"], unit:"USD/kg", benchmark:"World Bank Pink Sheet / ICO indicator price" },
  { id:"iron-ore", name:"Quặng sắt", match:["iron ore"], unit:"USD/dmtu", benchmark:"World Bank iron ore CFR spot; not SGX FEF futures" },
  { id:"palm-oil", name:"Dầu cọ", match:["palm oil"], unit:"USD/t", benchmark:"World Bank Malaysia crude palm oil; not BMD MPO futures" },
  { id:"rubber-tsr20", name:"Cao su TSR20", match:["rubber, tsr20"], unit:"USD/kg", benchmark:"World Bank TSR20 reference" },
  { id:"rubber-rss3", name:"Cao su RSS3", match:["rubber, rss3"], unit:"USD/kg", benchmark:"World Bank RSS3 reference" },
  { id:"white-sugar", name:"Đường trắng / đường EU", match:["sugar, eu"], unit:"USD/kg", benchmark:"World Bank EU sugar price; not ICE White Sugar futures" },
  { id:"cocoa", name:"Ca cao", match:["cocoa"], unit:"USD/kg", benchmark:"World Bank cocoa indicator price" },
  { id:"aluminum", name:"Nhôm", match:["aluminum"], unit:"USD/t", benchmark:"World Bank aluminum benchmark" },
  { id:"copper", name:"Đồng", match:["copper"], unit:"USD/t", benchmark:"World Bank copper benchmark" }
];
function parseCsv(s){const out=[];let row=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i],n=s[i+1];if(c==='"'&&q&&n==='"'){v+='"';i++;}else if(c==='"')q=!q;else if(c===","&&!q){row.push(v);v="";}else if((c==="\n"||c==="\r")&&!q){if(c==="\r"&&n==="\n")i++;row.push(v);if(row.some(x=>x.trim()))out.push(row);row=[];v="";}else v+=c;}row.push(v);if(row.some(x=>x.trim()))out.push(row);return out;}
const norm=s=>String(s||"").toLowerCase().replace(/\([^)]*\)/g,"").replace(/[^a-z0-9]+/g," ").trim();
module.exports=async(req,res)=>{
 if(req.method!=="GET")return res.status(405).json({ok:false,error:"Method not allowed"});
 try{
  const r=await fetch(SOURCE,{signal:AbortSignal.timeout(20000),headers:{"User-Agent":"CommodityRadarAI/1.0"}});
  if(!r.ok)throw new Error("World Bank mirror HTTP "+r.status);
  const rows=parseCsv(await r.text());if(rows.length<2)throw new Error("CSV rỗng hoặc không hợp lệ");
  const headers=rows[0].map(x=>x.trim()),normalized=headers.map(norm);
  const dateIndex=normalized.findIndex(x=>["date","month","period"].includes(x));
  if(dateIndex<0)throw new Error("Không tìm thấy cột tháng trong CSV");
  const series=SERIES.map(item=>{
   const idx=normalized.findIndex(h=>item.match.some(m=>h===norm(m)||h.startsWith(norm(m)+" ")));
   if(idx<0)return {...item,status:"COLUMN_NOT_FOUND",frequency:"MONTHLY",count:0,observations:[]};
   const observations=[];
   for(const row of rows.slice(1)){
    const rawDate=(row[dateIndex]||"").trim(),raw=(row[idx]||"").trim();
    const dateMatch=rawDate.match(/^(\d{4})[-/ ]?(\d{2})/);
    const value=raw===""||["…","..","nan","null"].includes(raw.toLowerCase())?null:Number(raw.replace(/,/g,""));
    if(!dateMatch||value===null||!Number.isFinite(value)||value<=0)continue;
    observations.push({date:dateMatch[1]+"-"+dateMatch[2]+"-01",value});
   }
   observations.sort((a,b)=>a.date.localeCompare(b.date));
   const dedup=[...new Map(observations.map(x=>[x.date,x])).values()];
   const latest=dedup.at(-1)||null,ageDays=latest?Math.floor((Date.now()-Date.parse(latest.date))/86400000):null;
   return {...item,status:!latest?"NO_VALID_OBSERVATIONS":ageDays>90?"STALE":"AVAILABLE",frequency:"MONTHLY",count:dedup.length,firstDate:dedup[0]?.date||null,lastDate:latest?.date||null,ageDays,observations:dedup.slice(-120)};
  });
  const dataAsOf=series.map(x=>x.lastDate).filter(Boolean).sort().at(-1)||null;
  res.setHeader("Cache-Control","s-maxage=3600, stale-while-revalidate=86400");
  return res.status(200).json({ok:true,source:SOURCE,sourceName:"AIDB mirror of World Bank Pink Sheet",attribution:"World Bank Commodity Price Data (The Pink Sheet), CC BY 4.0",frequency:"MONTHLY",dataAsOf,disclaimer:"Monthly benchmark averages, not daily OHLCV and not exchange futures contracts. Stale series are explicitly flagged; do not use for intraday signals.",series});
 }catch(e){return res.status(502).json({ok:false,error:e.message,source:SOURCE});}
};