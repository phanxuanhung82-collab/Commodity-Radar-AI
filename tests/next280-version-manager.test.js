const fs=require('fs'),vm=require('vm'),{webcrypto}=require('crypto');
const source=fs.readFileSync(process.argv[2]||'version-manager.js','utf8').replace('let selectedBackup=null;','window.__test={createBackup,validateBackup,restoreBackup,digest,readSeries,replaceSeries}; let selectedBackup=null;');
const local=new Map([['prefs','{"theme":"light"}'],['audit','[1,2]']]);
const dbData=new Map([['series-a',{id:'series-a',symbol:'GAS',candles:[1,2]}]]);
let failNextPut=false;
const store={
 getAll(){const req={};setTimeout(()=>{req.result=[...dbData.values()];req.onsuccess?.()},0);return req},
 clear(){dbData.clear();return {}},
 put(record){if(failNextPut){failNextPut=false;throw new Error('SIMULATED_IDB_WRITE_FAILURE')}dbData.set(record.id,structuredClone(record));return {}}
};
const db={objectStoreNames:{contains:()=>true},transaction(){const tx={objectStore:()=>store};setTimeout(()=>tx.oncomplete?.(),0);return tx},close(){}};
const indexedDB={open(){const req={};setTimeout(()=>{req.result=db;req.onsuccess?.()},0);return req}};
const document={readyState:'loading',addEventListener(){},getElementById(){return null}};
const window={crypto:webcrypto,indexedDB};
const ctx={window,document,localStorage:{get length(){return local.size},key:i=>[...local.keys()][i],getItem:k=>local.has(k)?local.get(k):null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k),clear:()=>local.clear()},indexedDB,crypto:webcrypto,TextEncoder,Blob,URL,Date,JSON,Map,Set,Error,Array,Object,String,Number,Promise,console,setTimeout,confirm:()=>true};
vm.createContext(ctx);vm.runInContext(source,ctx);
const t=ctx.window.__test;
(async()=>{
 const results=[];const test=async(name,fn)=>{try{results.push({name,pass:!!(await fn())})}catch(e){results.push({name,pass:false,error:e.message})}};
 let backup;
 await test('Backup captures LocalStorage and IndexedDB',async()=>{backup=await t.createBackup();return backup.localStorage.prefs==='{"theme":"light"}'&&backup.indexedDB.records.length===1&&!!backup.checksum});
 await test('SHA-256 detects tampered backup before restore',async()=>{const bad=structuredClone(backup);bad.localStorage.prefs='tampered';try{await t.validateBackup(bad);return false}catch(e){return e.message.includes('Checksum')}});
 await test('Valid backup passes checksum and schema',async()=>{const v=await t.validateBackup(backup);return v.keys===2&&v.series===1});
 await test('Restore replaces both stores with backup content',async()=>{local.set('prefs','changed');dbData.set('series-b',{id:'series-b',symbol:'HPG'});await t.restoreBackup(backup);return local.get('prefs')==='{"theme":"light"}'&&!local.has('extra')&&dbData.has('series-a')&&!dbData.has('series-b')});
 await test('Failed IndexedDB restore rolls back previous LocalStorage',async()=>{const before=[...local.entries()];const records=[...dbData.values()];failNextPut=true;try{await t.restoreBackup(backup);return false}catch(e){return [...local.entries()].toString()===before.toString()&&JSON.stringify([...dbData.values()])===JSON.stringify(records)}});
 const passed=results.filter(x=>x.pass).length;
 console.log(JSON.stringify({suite:'NEXT280_VERSION_MANAGER_INTEGRATION',environment:'Node VM + Fake IndexedDB/LocalStorage',passed,total:results.length,tests:results},null,2));
 if(passed!==results.length)process.exit(1);
})().catch(e=>{console.error(e);process.exit(1)});