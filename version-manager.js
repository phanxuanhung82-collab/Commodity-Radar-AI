(function(){
"use strict";
const FORMAT="commodity-radar-ai-version-backup";
const DB_NAME="commodity-radar-local-history",DB_VERSION=1,STORE="series";
const $=id=>document.getElementById(id);
const status=(message,kind="info")=>{const el=$("versionManagerStatus");if(el){el.textContent=message;el.style.color=kind==="error"?"#b42318":kind==="ok"?"#147a49":"#59636e";}};
const canonical=value=>JSON.stringify(value);
function openDb(){
 return new Promise((resolve,reject)=>{
  if(!("indexedDB" in window)){reject(new Error("Trình duyệt không hỗ trợ IndexedDB."));return;}
  const request=indexedDB.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:"id"});};
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error||new Error("Không mở được kho dữ liệu CSV."));
 });
}
async function readSeries(){
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,"readonly"),request=tx.objectStore(STORE).getAll();
  request.onsuccess=()=>resolve(request.result||[]);
  request.onerror=()=>reject(request.error||new Error("Không đọc được dữ liệu CSV."));
  tx.oncomplete=()=>db.close();
  tx.onerror=()=>{db.close();reject(tx.error||new Error("Lỗi đọc dữ liệu CSV."));};
 });
}
async function replaceSeries(records){
 const db=await openDb();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,"readwrite"),store=tx.objectStore(STORE);
  store.clear();
  for(const record of records)store.put(record);
  tx.oncomplete=()=>{db.close();resolve();};
  tx.onerror=()=>{const error=tx.error||new Error("Không ghi được dữ liệu CSV.");db.close();reject(error);};
  tx.onabort=()=>{const error=tx.error||new Error("Giao dịch dữ liệu CSV bị hủy.");db.close();reject(error);};
 });
}
function readLocalStorage(){
 const result={};
 for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key!==null)result[key]=localStorage.getItem(key);}
 return result;
}
async function digest(value){
 if(!window.crypto?.subtle)throw new Error("Thiết bị không hỗ trợ kiểm tra SHA-256.");
 const bytes=new TextEncoder().encode(canonical(value));
 const hash=await crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");
}
async function createBackup(){
 const payload={
  format:FORMAT,schemaVersion:1,createdAt:new Date().toISOString(),
  release:{manager:"NEXT279",productionBaseline:"7303b366",previewBranch:"next279-version-manager"},
  localStorage:readLocalStorage(),
  indexedDB:{database:DB_NAME,version:DB_VERSION,store:STORE,records:await readSeries()}
 };
 payload.checksum=await digest(payload);
 return payload;
}
async function validateBackup(payload){
 if(!payload||payload.format!==FORMAT||payload.schemaVersion!==1)throw new Error("Sai định dạng hoặc phiên bản bản sao lưu.");
 if(!payload.localStorage||typeof payload.localStorage!=="object"||Array.isArray(payload.localStorage))throw new Error("Dữ liệu LocalStorage không hợp lệ.");
 if(!payload.indexedDB||payload.indexedDB.database!==DB_NAME||payload.indexedDB.store!==STORE||!Array.isArray(payload.indexedDB.records))throw new Error("Dữ liệu IndexedDB không hợp lệ.");
 if(payload.indexedDB.records.length>10000)throw new Error("Bản sao lưu có quá nhiều bộ dữ liệu.");
 for(const [key,value] of Object.entries(payload.localStorage)){if(typeof key!=="string"||typeof value!=="string")throw new Error("LocalStorage chứa bản ghi không hợp lệ.");}
 const supplied=payload.checksum;const copy={...payload};delete copy.checksum;
 if(typeof supplied!=="string"||await digest(copy)!==supplied)throw new Error("Checksum SHA-256 không khớp; không thể khôi phục.");
 return {keys:Object.keys(payload.localStorage).length,series:payload.indexedDB.records.length,createdAt:payload.createdAt};
}
function download(payload){
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="commodity-radar-backup-"+new Date().toISOString().slice(0,10)+".json";
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
async function restoreBackup(payload){
 const previousLocal=readLocalStorage(),previousSeries=await readSeries();
 try{
  await replaceSeries(payload.indexedDB.records);
  localStorage.clear();
  for(const [key,value] of Object.entries(payload.localStorage))localStorage.setItem(key,value);
  return true;
 }catch(error){
  try{
   localStorage.clear();
   for(const [key,value] of Object.entries(previousLocal))localStorage.setItem(key,value);
   await replaceSeries(previousSeries);
  }catch(rollbackError){
   throw new Error("Khôi phục lỗi và tự phục hồi chưa hoàn tất: "+rollbackError.message);
  }
  throw new Error("Đã hủy khôi phục và trả dữ liệu về trạng thái trước đó: "+error.message);
 }
}
let selectedBackup=null;
async function init(){
 const exportBtn=$("versionBackupExport"),file=$("versionBackupFile"),restoreBtn=$("versionBackupRestore");
 if(!exportBtn||!file||!restoreBtn)return;
 exportBtn.addEventListener("click",async()=>{
  exportBtn.disabled=true;status("Đang tạo bản sao lưu chỉ đọc…");
  try{const payload=await createBackup();download(payload);status("Đã xuất bản sao lưu: "+Object.keys(payload.localStorage).length+" khóa và "+payload.indexedDB.records.length+" bộ dữ liệu CSV.","ok");}
  catch(error){status("Không tạo được bản sao lưu: "+error.message,"error");}
  finally{exportBtn.disabled=false;}
 });
 file.addEventListener("change",async()=>{
  selectedBackup=null;restoreBtn.disabled=true;
  const selected=file.files&&file.files[0];if(!selected){status("Chưa chọn tệp sao lưu.");return;}
  if(selected.size>20*1024*1024){status("Tệp vượt giới hạn 20 MB.","error");return;}
  try{
   const payload=JSON.parse(await selected.text()),summary=await validateBackup(payload);
   selectedBackup=payload;restoreBtn.disabled=false;
   status("Bản sao lưu hợp lệ · "+summary.keys+" khóa · "+summary.series+" bộ CSV · "+summary.createdAt,"ok");
  }catch(error){status("Bản sao lưu không hợp lệ: "+error.message,"error");}
 });
 restoreBtn.addEventListener("click",async()=>{
  if(!selectedBackup)return;
  if(!confirm("Khôi phục sẽ thay thế LocalStorage và lịch sử CSV hiện tại trên thiết bị này. Hãy chắc chắn đã xuất bản sao lưu hiện tại. Tiếp tục?"))return;
  restoreBtn.disabled=true;exportBtn.disabled=true;status("Đang khôi phục…");
  try{await restoreBackup(selectedBackup);status("Khôi phục thành công. Tải lại ứng dụng để áp dụng dữ liệu.","ok");}
  catch(error){status(error.message,"error");restoreBtn.disabled=false;}
  finally{exportBtn.disabled=false;}
 });
 status("Sẵn sàng · Production baseline 7303b366 · NEXT279 Preview.");
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();