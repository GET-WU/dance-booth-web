// Keep one prepared model for subsequent portraits. Fall back to the same model on
// the main thread when the browser cannot initialise a worker WebGL context.
let worker,backend,timer,nextId=0;
const jobs=new Map(),listeners=new Set();
let progress=0, waitingForFirstPortrait=true;
function report(value){progress=value;for(const fn of listeners)fn(value)}
const local=()=>import('./head-cut.js?v=10.1');
function discardWorker(error){
 worker?.terminate();worker=null;
 for(const {reject} of jobs.values())reject(error);
 jobs.clear();
}
function callWorker(image){
 return new Promise((resolve,reject)=>{
  const id=++nextId;jobs.set(id,{resolve,reject});
  try{worker.postMessage({id,image},image?[image]:[])}
  catch(error){jobs.delete(id);image?.close();reject(error)}
 });
}
async function prepare(){
 report(0);
 if(typeof Worker==='function'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'){
  try{
   worker=new Worker(new URL('./head-worker.js?v=10.1',import.meta.url));
   worker.onmessage=({data})=>{
    if('progress' in data){report(data.progress);return}
    const job=jobs.get(data.id);if(!job)return;
    jobs.delete(data.id);if(data.error)job.reject(Error(data.error));else job.resolve(data.bitmap);
   };
   worker.onerror=()=>discardWorker(Error('背景顯影未能啟動。'));
   await callWorker();return 'worker';
  }catch(error){discardWorker(error)}
 }
 await (await local()).warmHead(report);return 'local';
}
function retireLater(){
 clearTimeout(timer);
 if(waitingForFirstPortrait)return;
 timer=setTimeout(()=>{
  if(jobs.size){retireLater();return}
  const current=backend;backend=null;
  if(worker)discardWorker(Error('顯影已完成。'));
  else current?.then(async mode=>{if(mode==='local')(await local()).releaseHead()},()=>{});
 },180000);
}
export function warmHead(onProgress){
 clearTimeout(timer);
 backend??=prepare().catch(error=>{backend=null;throw error});
 if(onProgress){listeners.add(onProgress);onProgress(progress)}
 return backend.then(mode=>{retireLater();return mode}).finally(()=>listeners.delete(onProgress));
}
export async function cutHead(frame){
 const mode=await warmHead();clearTimeout(timer);
 try{
  if(mode==='worker'&&worker)return await callWorker(await createImageBitmap(frame));
  return await (await local()).cutHead(frame);
 }finally{waitingForFirstPortrait=false;retireLater()}
}
