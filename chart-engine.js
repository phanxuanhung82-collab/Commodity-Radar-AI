"use strict";
(function(root){
 function sessionVwap(rows){
  const cumulative=new Map();
  return rows.map(row=>{
   const time=Number(row.time),high=Number(row.high),low=Number(row.low),close=Number(row.close),volume=Number(row.volume);
   if(!Number.isFinite(time)||time<=0||![high,low,close,volume].every(Number.isFinite)||high<low||volume<=0)return null;
   const date=new Date(time*1000).toISOString().slice(0,10);
   const state=cumulative.get(date)||{pv:0,volume:0};
   const typical=(high+low+close)/3;
   state.pv+=typical*volume;state.volume+=volume;cumulative.set(date,state);
   return state.pv/state.volume;
  });
 }
 function buildVolumeProfile(rows,bins=36,valueArea=.70){
  const count=Math.max(1,Math.min(500,Math.floor(Number(bins)||36)));
  const area=Number.isFinite(Number(valueArea))?Math.max(.5,Math.min(.95,Number(valueArea))):.70;
  const valid=rows.filter(r=>[r.high,r.low,r.close,r.volume].every(v=>Number.isFinite(Number(v)))&&Number(r.high)>=Number(r.low)&&Number(r.volume)>0);
  if(!valid.length)return {bins:[],poc:null,valueAreaLow:null,valueAreaHigh:null,totalVolume:0};
  const low=Math.min(...valid.map(r=>Number(r.low))),high=Math.max(...valid.map(r=>Number(r.high)));
  const flat=high===low,step=flat?0:(high-low)/count;
  const levels=Array.from({length:count},(_,i)=>({price:flat?low:low+(i+.5)*step,volume:0}));
  for(const row of valid){
   const lo=Number(row.low),hi=Number(row.high),vol=Number(row.volume);
   if(flat||hi===lo){const idx=flat?Math.floor(count/2):Math.max(0,Math.min(count-1,Math.floor((lo-low)/step)));levels[idx].volume+=vol;continue;}
   const width=hi-lo;
   for(let i=0;i<count;i++){
    const binLow=low+i*step,binHigh=i===count-1?high:binLow+step;
    const overlap=Math.max(0,Math.min(hi,binHigh)-Math.max(lo,binLow));
    if(overlap>0)levels[i].volume+=vol*overlap/width;
   }
  }
  const totalVolume=levels.reduce((sum,x)=>sum+x.volume,0);
  const pocIndex=levels.reduce((best,x,i)=>x.volume>levels[best].volume?i:best,0);
  let left=pocIndex,right=pocIndex,covered=levels[pocIndex].volume,target=totalVolume*area;
  while(covered<target&&(left>0||right<count-1)){
   const lv=left>0?levels[left-1].volume:-1,rv=right<count-1?levels[right+1].volume:-1;
   if(rv>lv){right++;covered+=levels[right].volume;}else if(left>0){left--;covered+=levels[left].volume;}else{right++;covered+=levels[right].volume;}
  }
  return {bins:levels,poc:levels[pocIndex].price,pocIndex,valueAreaLow:flat?low:levels[left].price-step/2,valueAreaHigh:flat?high:levels[right].price+step/2,totalVolume};
 }
 function ichimoku(rows,displacement=26){
  const highs=rows.map(r=>Number(r.high)),lows=rows.map(r=>Number(r.low)),closes=rows.map(r=>Number(r.close)),times=rows.map(r=>Number(r.time));
  const mid=(period)=>highs.map((_,i)=>{if(i<period-1)return null;let h=-Infinity,l=Infinity;for(let j=i-period+1;j<=i;j++){h=Math.max(h,highs[j]);l=Math.min(l,lows[j]);}return (h+l)/2;});
  const tenkan=mid(9),kijun=mid(26),senkouB=mid(52),senkouA=tenkan.map((v,i)=>v==null||kijun[i]==null?null:(v+kijun[i])/2);
  const deltas=times.slice(1).map((t,i)=>t-times[i]).filter(x=>x>0).sort((a,b)=>a-b);
  const interval=deltas.length?deltas[Math.floor(deltas.length/2)]:86400;
  const future=Array.from({length:displacement},(_,i)=>times.at(-1)+interval*(i+1));
  const shifted=(values)=>values.map((v,i)=>v==null||times[i+displacement]==null?null:{time:times[i+displacement],value:v}).filter(Boolean).concat(values.slice(-displacement).map((v,i)=>v==null?null:{time:future[i],value:v}).filter(Boolean)).sort((a,b)=>a.time-b.time);
  const chikou=closes.slice(displacement).map((v,i)=>({time:times[i],value:v}));
  const current=(values)=>values.map((v,i)=>v==null?null:{time:times[i],value:v}).filter(Boolean);
  return {tenkan:current(tenkan),kijun:current(kijun),senkouA:shifted(senkouA),senkouB:shifted(senkouB),chikou};
 }
 const api={sessionVwap,buildVolumeProfile,ichimoku};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.CommodityChartEngine=api;
})(typeof window!=="undefined"?window:globalThis);
