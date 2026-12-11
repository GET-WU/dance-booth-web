// Both the snapshot and its playback belong to the same take.
let dbPromise;
function database(){
 if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
  const r=indexedDB.open('paterson-memories',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('takes',{keyPath:'id'});
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
 });
 return dbPromise;
}
export async function saveTake(take){const db=await database();await new Promise((ok,fail)=>{
 const tx=db.transaction('takes','readwrite');tx.objectStore('takes').put(take);tx.oncomplete=ok;tx.onerror=()=>fail(tx.error);tx.onabort=()=>fail(tx.error)
})}
export async function listTakes(){const db=await database();return new Promise((ok,fail)=>{const r=db.transaction('takes').objectStore('takes').getAll();r.onsuccess=()=>ok(r.result.sort((a,b)=>b.created-a.created));r.onerror=()=>fail(r.error)})}
export function snapshot(video){
 if(!video.videoWidth||!video.videoHeight)throw Error('camera frame unavailable');
 const c=document.createElement('canvas'),size=Math.min(900,video.videoWidth,video.videoHeight);
 c.width=c.height=size;const g=c.getContext('2d');const side=Math.min(video.videoWidth,video.videoHeight);
 g.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,size,size);
 return c.toDataURL('image/jpeg',.9);
}
const loadImage=url=>new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=fail;im.src=url});
// Only the camera flow downloads the segmentation runtime.
export const defaultClip='encore.mp4?v=8.6';
const headTools=()=>import('./head-cut.js');
let trackPromise;
function loadTrack(){
 return trackPromise ||= fetch(new URL('./head-track.json',import.meta.url)).then(response=>{
  if(!response.ok)throw Error('未能讀取舞步位置。');
  return response.json();
 }).catch(error=>{trackPromise=null;throw error});
}
export function warmFinale(video,source){
 prepareClip(video,source);
 if(source===defaultClip)Promise.all([headTools().then(m=>m.warmHead()),loadTrack()]).catch(()=>{});
}
export async function headRecipe(photo){
 const [image,tools,track]=await Promise.all([loadImage(photo),headTools(),loadTrack()]);
 const head=await tools.cutHead(image);
 return {head:head.toDataURL('image/png'),track};
}
function drawHead(g,head,track,time,w,h){
 const position=Math.min(track.poses.length-1,Math.max(0,(time-track.start)*track.fps));
 const index=Math.floor(position),a=track.poses[index],b=track.poses[Math.min(index+1,track.poses.length-1)];
 const lerp=i=>a[i]+(b[i]-a[i])*(position-index);
 const height=Math.max(lerp(3)*h/track.height,lerp(2)*w/track.width*head.height/head.width);
 const width=height*head.width/head.height;
 g.save();
 g.translate(lerp(0)*w/track.width,lerp(1)*h/track.height);
 g.rotate(lerp(4)*Math.PI/180);
 g.drawImage(head,-width/2,-height/2,width,height);
 g.restore();
}
let ctx,sourceNode,output;
export function primeAudio(video){try{
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 if(!ctx){ctx=new AC();sourceNode=ctx.createMediaElementSource(video);output=ctx.createMediaStreamDestination();sourceNode.connect(ctx.destination);sourceNode.connect(output)}
 ctx.resume().catch(()=>{});
}catch{}}
function fit(g,media,dw,dh){
 const w=media.videoWidth||media.naturalWidth,h=media.videoHeight||media.naturalHeight,scale=Math.max(dw/w,dh/h);
 if(w&&h)g.drawImage(media,(dw-w*scale)/2,(dh-h*scale)/2,w*scale,h*scale);
}
export function prepareClip(video,url){
 if(video.getAttribute('src')===url&&!video.error)return;
 video.preload='auto';video.loop=false;video.src=url;video.load();
}
// Play the composition while recording its pixels. Browsers without an encoder keep the source and edit recipe.
export async function compose({canvas,video,photo,source,recipe=null,record=true,onBlocked,signal}){
 const objectUrl=source instanceof Blob?URL.createObjectURL(source):null;
 const url=objectUrl||source;
 prepareClip(video,url);video.muted=false;
 let stream,recorder,raf=0,encoded,advance,rejectAbort;
 const cancelled=new Promise((_,fail)=>{rejectAbort=fail});cancelled.catch(()=>{});
 const abort=()=>rejectAbort(new DOMException('Stopped','AbortError'));
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const until=p=>Promise.race([p,cancelled]);
 try{
  const pic=await until(loadImage(recipe?.head||photo));
  const done=new Promise((ok,fail)=>{video.onended=ok;video.onerror=()=>fail(Error('片尾播放中斷'))});
  done.catch(()=>{});
  try{await until(video.play())}catch(e){
   if(e.name!=='NotAllowedError')throw e;
   await until(new Promise((ok,fail)=>{advance=()=>video.play().then(ok,fail);onBlocked(advance)}));
  }
  // Old gallery recipes were explicitly framed in a square.
  const legacy=!record&&!recipe;
  const w=legacy?720:video.videoWidth,h=legacy?720:video.videoHeight;
  if(!w||!h)throw Error('讀唔到影片尺寸。');
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const g=canvas.getContext('2d');
  function paint(){
   fit(g,video,w,h);
   if(recipe?.head){drawHead(g,pic,recipe.track,video.currentTime,w,h);return}
   const size=w*.225;g.save();g.translate(w-size*.69,h-size*.78);g.rotate(-.065);
   g.fillStyle='#fff7df';g.fillRect(-size*.55,-size*.55,size*1.1,size*1.19);
   g.drawImage(pic,-size*.5,-size*.5,size,size);g.restore();
  }
  paint();
  if(record&&canvas.captureStream&&window.MediaRecorder){try{
   stream=canvas.captureStream(30);
   if(output)for(const t of output.stream.getAudioTracks())stream.addTrack(t.clone());
   const mime=['video/mp4','video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus'].find(v=>MediaRecorder.isTypeSupported(v));
   recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:5000000}:undefined);
   const chunks=[];encoded=new Promise(ok=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=()=>ok(null);recorder.onstop=()=>ok(chunks.length?new Blob(chunks,{type:recorder.mimeType}):null)});
   recorder.start(250);
  }catch{recorder=null}}
  function step(){paint();raf=requestAnimationFrame(step)}step();await until(done);
  if(recorder?.state==='recording')recorder.stop();const movie=encoded?await encoded:null;
  let recipeSource=null;
  if(record&&!movie){
   recipeSource=source instanceof Blob?source:await fetch(url).then(r=>{if(!r.ok)throw Error('片尾素材讀取失敗');return r.blob()});
  }
  return {id:crypto.randomUUID(),created:Date.now(),photo,movie,source:recipeSource,recipe:movie?null:(recipe||{native:true})};
 }finally{
  signal?.removeEventListener('abort',abort);cancelAnimationFrame(raf);if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(t=>t.stop());
  video.onended=null;video.onerror=null;video.pause();video.removeAttribute('src');video.load();if(objectUrl)URL.revokeObjectURL(objectUrl);
 }
}
