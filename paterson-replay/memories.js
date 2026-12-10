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
// Play the composition while recording its pixels. Browsers without an encoder keep the source and edit recipe.
export async function compose({canvas,video,photo,source,record=true,onBlocked,signal}){
 const pic=await loadImage(photo);
 const sourceBlob=source instanceof Blob?source:await fetch(source).then(r=>{if(!r.ok)throw Error('片尾素材讀取失敗');return r.blob()});
 const url=URL.createObjectURL(sourceBlob);video.loop=false;video.muted=false;video.src=url;
 let stream,recorder,raf=0,encoded,advance,rejectAbort;
 const cancelled=new Promise((_,fail)=>{rejectAbort=fail});cancelled.catch(()=>{});
 const abort=()=>rejectAbort(new DOMException('Stopped','AbortError'));
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const until=p=>Promise.race([p,cancelled]);
 try{
  await until(new Promise((ok,fail)=>{video.onloadeddata=ok;video.onerror=()=>fail(Error('片尾素材未能播放'));video.load()}));
  canvas.width=canvas.height=720;
  const w=canvas.width,h=canvas.height,g=canvas.getContext('2d');
  function stamp(size,x,y){g.save();g.translate(x,y);g.rotate(-.065);g.fillStyle='#fff7df';g.fillRect(-size*.55,-size*.55,size*1.1,size*1.19);g.drawImage(pic,-size*.5,-size*.5,size,size);g.restore()}
  function paint(){fit(g,video,w,h);const side=w*.225;stamp(side,w-side*.69,h-side*.78)}
  function opening(elapsed){
   const t=Math.min(1,elapsed/580),u=t*t*(3-2*t),size=w*(1-.27*u);
   g.fillStyle='#1c1524';g.fillRect(0,0,w,h);
   g.save();g.translate(w*.50,h*(.50-.02*u));g.rotate(-.065*u);
   g.fillStyle='#fff7df';g.fillRect(-size*(.5+.05*u),-size*(.5+.05*u),size*(1+.1*u),size*(1+.19*u));
   g.drawImage(pic,-size*.5,-size*.5,size,size);g.restore();
  }
  opening(0);
  if(record&&canvas.captureStream&&window.MediaRecorder){try{
   stream=canvas.captureStream(30);
   if(output)for(const t of output.stream.getAudioTracks())stream.addTrack(t.clone());
   const mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/mp4'].find(v=>MediaRecorder.isTypeSupported(v));
   recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:2400000}:undefined);
   const chunks=[];encoded=new Promise(ok=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=()=>ok(null);recorder.onstop=()=>ok(chunks.length?new Blob(chunks,{type:recorder.mimeType}):null)});
   recorder.start(250);
  }catch{recorder=null}}
  const introStart=performance.now();
  await until(new Promise(resolve=>{
   const frame=now=>{const elapsed=now-introStart;opening(elapsed);if(elapsed>=650)resolve();else raf=requestAnimationFrame(frame)};
   raf=requestAnimationFrame(frame);
  }));
  const done=new Promise((ok,fail)=>{video.onended=ok;video.onerror=()=>fail(Error('片尾播放中斷'))});
  try{await video.play()}catch{await until(new Promise((ok,fail)=>{advance=()=>video.play().then(ok,fail);onBlocked(advance)}))}
  function step(){paint();raf=requestAnimationFrame(step)}step();await until(done);
  if(recorder?.state==='recording')recorder.stop();const movie=encoded?await encoded:null;
  return {id:crypto.randomUUID(),created:Date.now(),photo,movie,source:movie?null:sourceBlob};
 }finally{
  signal?.removeEventListener('abort',abort);cancelAnimationFrame(raf);if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(t=>t.stop());
  video.onended=null;video.onerror=null;video.onloadeddata=null;video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);
 }
}
