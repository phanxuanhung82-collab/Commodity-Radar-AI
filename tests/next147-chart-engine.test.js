"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {sessionVwap,buildVolumeProfile,ichimoku}=require("../chart-engine");

test("session VWAP resets at UTC date boundary and ignores zero volume",()=>{
 const rows=[
  {time:Date.parse("2026-12-20T09:00:00Z")/1000,high:12,low:8,close:10,volume:10},
  {time:Date.parse("2026-12-20T10:00:00Z")/1000,high:22,low:18,close:20,volume:10},
  {time:Date.parse("2026-12-20T11:00:00Z")/1000,high:30,low:20,close:25,volume:0},
  {time:Date.parse("2026-12-21T09:00:00Z")/1000,high:32,low:28,close:30,volume:5}
 ];
 const v=sessionVwap(rows);
 assert.equal(v[0],10);assert.equal(v[1],15);assert.equal(v[2],null);assert.equal(v[3],30);
});
test("volume profile conserves input volume and identifies POC/value area",()=>{
 const rows=[{low:0,high:10,close:5,volume:100},{low:4,high:8,close:6,volume:300}];
 const p=buildVolumeProfile(rows,10,.70);
 assert.equal(p.bins.length,10);
 assert.ok(Math.abs(p.totalVolume-400)<1e-8);
 assert.ok(p.poc>=0&&p.poc<=10);
 assert.ok(p.valueAreaLow<=p.poc&&p.valueAreaHigh>=p.poc);
});
test("empty profile returns a safe empty result",()=>{
 const p=buildVolumeProfile([],24);
 assert.equal(p.bins.length,0);assert.equal(p.totalVolume,0);assert.equal(p.poc,null);
});
test("Ichimoku emits current lines, forward cloud and backward Chikou",()=>{
 const rows=Array.from({length:100},(_,i)=>({time:100000+i*86400,high:110+i,low:90+i,close:100+i}));
 const x=ichimoku(rows,26);
 assert.equal(x.tenkan.length,92);
 assert.equal(x.kijun.length,75);
 assert.ok(x.senkouA.some(p=>p.time>rows.at(-1).time));
 assert.ok(x.senkouB.some(p=>p.time>rows.at(-1).time));
 assert.equal(x.chikou.length,74);
 assert.equal(x.chikou[0].time,rows[0].time);
 assert.equal(x.chikou[0].value,rows[26].close);
});
