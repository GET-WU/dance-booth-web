// Versioned, public album resources only. Leave the private gallery and replay
// links independent. A denied or slow storage operation must not block startup.
let opening;
function database(){
 return opening??=new Promise((resolve,reject)=>{
  const req=indexedDB.open('paterson-assets',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('files');
  req.onsuccess=()=>{
   const db=req.result;
   db.onversionchange=()=>{db.close();opening=null};
   resolve(db);
  };
  req.onerror=()=>reject(req.error);
 });
}
async function access(url,data){
 const db=await database();
 const key=new URL(url,import.meta.url);
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('files',data?'readwrite':'readonly');
  const files=tx.objectStore('files');
  const req=data?files.put({version:key.search,data},key.pathname):files.get(key.pathname);
  tx.oncomplete=()=>resolve(!data&&req.result?.version===key.search?req.result.data:null);
  tx.onabort=()=>reject(tx.error);
 });
}
export async function cachedFile(url,data){
 let timer;
 try{
  const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),1200)});
  return await Promise.race([access(url,data),timeout]);
 }catch{return null}
 finally{clearTimeout(timer)}
}
