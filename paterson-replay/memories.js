import {exposureClock,shakePrompt,printExposure} from './scene-copy.js?v=10.2';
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
// Fixed end of the test gallery. A device may first open this release days
// later, after saving more takes in the previous version.
const galleryCutoff=Date.parse('2026-12-15T20:18:25+08:00');
const expired=take=>Number.isFinite(take.created)&&take.created<=galleryCutoff;
let cleanup;
export function clearTestTakes(){
 return cleanup??=database().then(db=>new Promise((resolve,reject)=>{
  const tx=db.transaction('takes','readwrite');
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(tx.error);
  const request=tx.objectStore('takes').openCursor();
  request.onsuccess=()=>{
   const cursor=request.result;
   if(!cursor)return;
   if(expired(cursor.value))cursor.delete();
   cursor.continue();
  };
 })).catch(error=>{cleanup=null;console.warn('未能清理舊記憶球',error)});
}
export async function listTakes(){
 await clearTestTakes();
 const db=await database();
 return new Promise((ok,fail)=>{
  const r=db.transaction('takes').objectStore('takes').getAll();
  r.onsuccess=()=>ok(r.result.filter(t=>!expired(t)).sort((a,b)=>b.created-a.created));
  r.onerror=()=>fail(r.error);
 });
}
export {captureFrame} from './scene-copy.js?v=10.2';
const loadImage=url=>new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=fail;im.src=url});
// The owner player prepares the same template and model used by capture.
export let defaultClip='encore.mp4?v=11.6';
export function setPreparedClip(url){defaultClip=url}
// Extracted from encore.mp4 at t=0. A paused mobile decoder can retain a
// different frame even after currentTime has been reset to zero.
let firstFrame;
export async function prepareFirstFrame(blob){
 const url=URL.createObjectURL(blob);
 try{firstFrame=await loadImage(url)}finally{URL.revokeObjectURL(url)}
}
const headTools=()=>import('./head-client.js?v=11.5');
let trackPromise;
function loadTrack(){
 return trackPromise ||= fetch(new URL('./head-track.json?v=11.5',import.meta.url)).then(response=>{
  if(!response.ok)throw Error('未能讀取舞步位置。');
  return response.json();
 }).catch(error=>{trackPromise=null;throw error});
}
export function preparePortrait(report){
 return Promise.all([headTools().then(m=>m.warmHead(report)),loadTrack()]);
}
export function warmFinale(video,source){
 prepareClip(video,source);
 if(source===defaultClip)preparePortrait().catch(()=>{});
}
// Share one short decode between the first gesture and the camera button.
// Check the actual frame state even when loadeddata or seeked never fires.
const pendingFrames=new WeakMap();
export function readyForCapture(video,source){
 const pending=pendingFrames.get(video);
 if(pending)return pending;
 const task=decodeStart(video,source).finally(()=>pendingFrames.delete(video));
 pendingFrames.set(video,task);
 return task;
}
async function decodeStart(video,source){
 prepareClip(video,source);
 const deadline=performance.now()+6000;
 const hasFrame=()=>video.readyState>=2&&video.videoWidth&&video.videoHeight;
 async function waitUntil(ready){
  while(!ready()){
   if(video.error||performance.now()>=deadline)throw Error('片尾素材未能載入。');
   await new Promise(resolve=>setTimeout(resolve,32));
  }
 }
 if(!hasFrame()){
  video.muted=true;
  try{
   video.play().catch(()=>{}); // preload may still succeed if play is denied
   await waitUntil(hasFrame);
  }finally{video.pause()}
 }
 if(video.currentTime!==0)video.currentTime=0;
 await waitUntil(()=>!video.seeking&&hasFrame()&&video.currentTime<1/30);
}
export async function headRecipe(frame){
 const [tools,track]=await Promise.all([headTools(),loadTrack()]);
 const headImage=await tools.cutHead(frame);
 return {headImage,track};
}
function serialiseRecipe(recipe){
 if(!recipe?.headImage)return recipe||{native:true};
 const {headImage,track}=recipe;
 const c=document.createElement('canvas');c.width=headImage.width;c.height=headImage.height;
 c.getContext('2d').drawImage(headImage,0,0);
 return {head:c.toDataURL('image/png'),track};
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
// A silent inline video may start after development without a second gesture.
// Play the original soundtrack on the already unlocked album clock, and
// route the same samples into the recording. Legacy takes have embedded audio.
let original;
export async function prepareOriginalSound(context,blob){
 const buffer=await context.decodeAudioData(await blob.arrayBuffer());
 original={context,blob,buffer};
}
async function followVideo(video,sound,record){
 const {context}=original;
 const buffer=sound===original.blob?original.buffer:await context.decodeAudioData(await sound.arrayBuffer());
 const output=record&&context.createMediaStreamDestination?.();
 let node,offset;
 function stop(){
  if(!node)return;
  node.stop();node.disconnect();node=null;
 }
 function sync(){
  if(video.paused||video.ended||video.seeking||context.state!=='running'){stop();return}
  const time=video.currentTime;
  if(time>=buffer.duration||node&&Math.abs(time-(context.currentTime-offset))<.12)return;
  stop();
  node=context.createBufferSource();node.buffer=buffer;
  node.connect(context.destination);
  if(output)node.connect(output);
  offset=context.currentTime-time;
  node.start(0,time);
 }
 const events={playing:sync,timeupdate:sync,pause:stop,waiting:stop,seeking:stop,ended:stop};
 for(const [name,fn] of Object.entries(events))video.addEventListener(name,fn);
 context.addEventListener('statechange',sync);
 return {output,close(){
  stop();
  for(const [name,fn] of Object.entries(events))video.removeEventListener(name,fn);
  context.removeEventListener('statechange',sync);
  output?.stream.getTracks().forEach(t=>t.stop());
 }};
}
function fit(g,media,dw,dh){
 const w=media.videoWidth||media.naturalWidth,h=media.videoHeight||media.naturalHeight,scale=Math.max(dw/w,dh/h);
 if(w&&h)g.drawImage(media,(dw-w*scale)/2,(dh-h*scale)/2,w*scale,h*scale);
}
export function prepareClip(video,url){
 if(video.getAttribute('src')===url&&!video.error)return;
 video.preload='auto';video.loop=false;video.src=url;video.load();
}
// Play the composition while recording its pixels. Browsers without an encoder keep the source and edit recipe.
export async function compose({canvas,video,photo,source,recipe=null,record=true,sound=record?original.blob:null,onBlocked,showProof,signal}){
 const objectUrl=source instanceof Blob?URL.createObjectURL(source):null;
 const url=objectUrl||source;
 prepareClip(video,url);video.muted=!!sound;
 let audio,stream,recorder,raf=0,frameCallback,encoded,advance,rejectAbort;
 const cancelled=new Promise((_,fail)=>{rejectAbort=fail});cancelled.catch(()=>{});
 const abort=()=>rejectAbort(new DOMException('Stopped','AbortError'));
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const until=p=>Promise.race([p,cancelled]);
 try{
  const pic=recipe?.headImage||await until(loadImage(recipe?.head||photo));
  if(sound)audio=await followVideo(video,sound,record);
  const done=new Promise((ok,fail)=>{video.onended=ok;video.onerror=()=>fail(Error('片尾播放中斷'))});
  done.catch(()=>{});
  async function play(){
   try{await until(video.play())}catch(e){
    if(!onBlocked||e.name!=='NotAllowedError')throw e;
    await until(new Promise((ok,fail)=>{advance=()=>video.play().then(ok,fail);onBlocked(advance)}));
   }
  }
  // Gallery playback can start as soon as the media becomes playable.
  if(!showProof)await play();
  // Old gallery recipes were explicitly framed in a square.
  const legacy=!record&&!recipe;
  const w=legacy?720:video.videoWidth,h=legacy?720:video.videoHeight;
  if(!w||!h)throw Error('讀唔到影片尺寸。');
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const g=canvas.getContext('2d');
  function paint(time,background=video){
   fit(g,background,w,h);
   if(recipe?.track){drawHead(g,pic,recipe.track,time,w,h);return}
   const size=w*.225;g.save();g.translate(w-size*.69,h-size*.78);g.rotate(-.065);
   g.fillStyle='#fff7df';g.fillRect(-size*.55,-size*.55,size*1.1,size*1.19);
   g.drawImage(pic,-size*.5,-size*.5,size,size);g.restore();
  }
  if(showProof){
   paint(0,firstFrame);
   await until(showProof(canvas));await play();
  }else paint(video.currentTime);
  if(record&&canvas.captureStream&&window.MediaRecorder){try{
   stream=canvas.captureStream(30);
   if(audio?.output)for(const t of audio.output.stream.getAudioTracks())stream.addTrack(t.clone());
   const mime=['video/mp4','video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus'].find(v=>MediaRecorder.isTypeSupported(v));
   recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:5000000}:undefined);
   const chunks=[];encoded=new Promise(ok=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=()=>ok(null);recorder.onstop=()=>ok(chunks.length?new Blob(chunks,{type:recorder.mimeType}):null)});
   recorder.start(250);
  }catch{recorder=null}}
  // Use the timestamp of the presented frame. The audio clock can already
  // be on the next pose while the decoder is still displaying this one.
  if(typeof video.requestVideoFrameCallback==='function'){
   const present=(_,frame)=>{
    paint(frame.mediaTime);
    frameCallback=video.requestVideoFrameCallback(present);
   };
   frameCallback=video.requestVideoFrameCallback(present);
  }else{
   const fps=recipe?.track?.fps||30;
   let last=-1;
   const step=()=>{
    const frame=Math.floor(video.currentTime*fps);
    if(frame!==last){paint(frame/fps);last=frame}
    raf=requestAnimationFrame(step);
   };
   step();
  }
  await until(done);
  if(recorder?.state==='recording')recorder.stop();const movie=encoded?await encoded:null;
  let recipeSource=null;
  if(record&&!movie){
   recipeSource=source instanceof Blob?source:await fetch(url).then(r=>{if(!r.ok)throw Error('片尾素材讀取失敗');return r.blob()});
  }
  return {id:crypto.randomUUID(),created:Date.now(),photo,movie,source:recipeSource,sound:recipeSource?sound:null,recipe:movie?null:serialiseRecipe(recipe)};
 }finally{
  audio?.close();
  if(frameCallback!==undefined)video.cancelVideoFrameCallback(frameCallback);
  signal?.removeEventListener('abort',abort);cancelAnimationFrame(raf);if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(t=>t.stop());
  video.onended=null;video.onerror=null;video.pause();video.removeAttribute('src');video.load();if(objectUrl)URL.revokeObjectURL(objectUrl);
 }
}

// Keep the original snapshot only until the emulsion turns white. Develop the
// paused composition at time zero, then expand that same raster into the player.
export function developPrint(snapshot,print){
 const panel=document.getElementById('proof'),ending=document.getElementById('ending');
 const hint=document.getElementById('shakeHint'),start=performance.now(),bleachMs=320;
 print.showFilm(snapshot);print.developPhoto({opacity:1,brightness:1});
 panel.hidden=false;ending.classList.add('proof-active');hint.textContent='';
 let raf=0,closed=false,source=null,resolveReveal=null,exposure=null,expansion=null;
 let listening=false,swapped=false;
 function tick(now){
  if(closed)return;
  const age=now-start;
  if(age<bleachMs){print.developPhoto({opacity:Math.max(0,1-age/bleachMs),brightness:1})}
  else{
   if(!listening){
    listening=true;print.developPhoto({opacity:0,brightness:1});hint.textContent=shakePrompt;exposure=exposureClock(start+bleachMs,bleachMs);
   }
   if(source){
    if(!swapped){print.showFilm(source);swapped=true}
    const t=exposure.fraction(now);
    print.developPhoto(printExposure(t));
    if(t===1){raf=requestAnimationFrame(expand);return}
   }
  }
  raf=requestAnimationFrame(tick);
 }
 function stop(){cancelAnimationFrame(raf);exposure?.close()}
 function expand(){
  if(closed)return;
  stop();
  const from=print.imageWindow(),to=ending.getBoundingClientRect();
  ending.classList.add('proof-expand');
  const box=(left,top,width,height)=>({left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  // Start with the same top square as the print, then return to the player's framing.
  expansion=source.animate([
   {...box(from.left-to.left,from.top-to.top,from.width,from.height),objectPosition:'50% 0%'},
   {...box(0,0,to.width,to.height),objectPosition:getComputedStyle(source).objectPosition}],
   {duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:340,easing:'cubic-bezier(.65,0,.25,1)'});
  expansion.finished.then(close,()=>{});
  resolveReveal?.();resolveReveal=null;
 }
 function close(){
  if(closed)return;closed=true;stop();expansion?.cancel();resolveReveal?.();resolveReveal=null;
  ending.classList.remove('proof-active','proof-expand');panel.hidden=true;
 }
 raf=requestAnimationFrame(tick);
 return {
  reveal(canvas){source=canvas;return new Promise(resolve=>{resolveReveal=resolve})},
  close
 };
}
