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
export function captureFrame(video){
 if(!video.videoWidth||!video.videoHeight)throw Error('camera frame unavailable');
 const c=document.createElement('canvas'),size=Math.min(900,video.videoWidth,video.videoHeight);
 c.width=c.height=size;const g=c.getContext('2d');const side=Math.min(video.videoWidth,video.videoHeight);
 g.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,size,size);
 return c;
}
const loadImage=url=>new Promise((ok,fail)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=fail;im.src=url});
// Only the camera flow downloads the segmentation runtime.
export const defaultClip='encore.mp4?v=8.6';
const headTools=()=>import('./head-client.js?v=8.7');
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
// Decode the template and load the portrait model before arming the shutter.
export async function readyForCapture(video,source){
 prepareClip(video,source);
 const decoded=video.readyState>=2?Promise.resolve():new Promise((resolve,reject)=>{
  const done=event=>{
   clearTimeout(timer);clearTimeout(prime);video.pause();
   video.removeEventListener('loadeddata',done);video.removeEventListener('error',done);
   if(event.type==='loadeddata')resolve();else reject(Error('片尾素材未能載入。'));
  };
  const timer=setTimeout(()=>done({type:'timeout'}),30000);
  const prime=setTimeout(()=>{video.muted=true;video.play().catch(()=>{})},800);
  video.addEventListener('loadeddata',done);video.addEventListener('error',done);
 });
 try{
  await Promise.all([decoded,source===defaultClip?Promise.all([headTools().then(m=>m.warmHead()),loadTrack()]):null]);
 }finally{video.pause()}
 if(video.currentTime!==0){
  await new Promise((resolve,reject)=>{
   const finish=()=>{clearTimeout(timer);video.removeEventListener('seeked',finish);resolve()};
   const timer=setTimeout(()=>{video.removeEventListener('seeked',finish);reject(Error('片頭未能就位。'))},6000);
   video.addEventListener('seeked',finish);video.currentTime=0;
  });
 }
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
export async function compose({canvas,video,photo,source,recipe=null,record=true,onBlocked,showProof,signal}){
 const objectUrl=source instanceof Blob?URL.createObjectURL(source):null;
 const url=objectUrl||source;
 prepareClip(video,url);video.muted=false;
 let stream,recorder,raf=0,encoded,advance,rejectAbort;
 const cancelled=new Promise((_,fail)=>{rejectAbort=fail});cancelled.catch(()=>{});
 const abort=()=>rejectAbort(new DOMException('Stopped','AbortError'));
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const until=p=>Promise.race([p,cancelled]);
 try{
  const pic=recipe?.headImage||await until(loadImage(recipe?.head||photo));
  const done=new Promise((ok,fail)=>{video.onended=ok;video.onerror=()=>fail(Error('片尾播放中斷'))});
  done.catch(()=>{});
  async function play(){
   try{await until(video.play())}catch(e){
    if(e.name!=='NotAllowedError')throw e;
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
  function paint(){
   fit(g,video,w,h);
   if(recipe?.track){drawHead(g,pic,recipe.track,video.currentTime,w,h);return}
   const size=w*.225;g.save();g.translate(w-size*.69,h-size*.78);g.rotate(-.065);
   g.fillStyle='#fff7df';g.fillRect(-size*.55,-size*.55,size*1.1,size*1.19);
   g.drawImage(pic,-size*.5,-size*.5,size,size);g.restore();
  }
  paint();
  if(showProof){await until(showProof(canvas));await play()}
  if(record&&canvas.captureStream&&window.MediaRecorder){try{
   stream=canvas.captureStream(30);
   if(output)for(const t of output.stream.getAudioTracks())stream.addTrack(t.clone());
   const mime=['video/mp4','video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus'].find(v=>MediaRecorder.isTypeSupported(v));
   recorder=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:5000000}:undefined);
   const chunks=[];encoded=new Promise(ok=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onerror=()=>ok(null);recorder.onstop=()=>ok(chunks.length?new Blob(chunks,{type:recorder.mimeType}):null)});
   recorder.start(250);
  }catch{recorder=null}}
  let paintedTime=video.currentTime;
  function step(){if(video.currentTime!==paintedTime){paint();paintedTime=video.currentTime}raf=requestAnimationFrame(step)}step();await until(done);
  if(recorder?.state==='recording')recorder.stop();const movie=encoded?await encoded:null;
  let recipeSource=null;
  if(record&&!movie){
   recipeSource=source instanceof Blob?source:await fetch(url).then(r=>{if(!r.ok)throw Error('片尾素材讀取失敗');return r.blob()});
  }
  return {id:crypto.randomUUID(),created:Date.now(),photo,movie,source:recipeSource,recipe:movie?null:serialiseRecipe(recipe)};
 }finally{
  signal?.removeEventListener('abort',abort);cancelAnimationFrame(raf);if(recorder?.state==='recording')recorder.stop();stream?.getTracks().forEach(t=>t.stop());
  video.onended=null;video.onerror=null;video.pause();video.removeAttribute('src');video.load();if(objectUrl)URL.revokeObjectURL(objectUrl);
 }
}

// Keep the original snapshot only until the emulsion turns white. Develop the
// paused composition at time zero, then expand that same raster into the player.
export function developPrint(snapshot){
 const panel=document.getElementById('proof'),ending=document.getElementById('ending');
 const film=document.getElementById('proofPhoto'),hint=document.getElementById('shakeHint');
 const g=film.getContext('2d'),start=performance.now(),bleachMs=320;
 film.width=snapshot.width;film.height=snapshot.height;g.drawImage(snapshot,0,0);
 film.style.opacity='1';panel.hidden=false;ending.classList.add('proof-active');hint.textContent='';
 let raf=0,closed=false,source=null,resolveReveal=null,boost=0,previousGravity=null,previousAngle=null,expansion=null;
 function accelerate(){boost=Math.min(780,boost+120)}
 function motion(event){
  const a=event.acceleration,gravity=event.accelerationIncludingGravity;
  if(a&&[a.x,a.y,a.z].every(Number.isFinite)){
   if(Math.hypot(a.x,a.y,a.z)>4)accelerate();
  }else if(gravity&&[gravity.x,gravity.y,gravity.z].every(Number.isFinite)){
   if(previousGravity&&Math.hypot(gravity.x-previousGravity.x,gravity.y-previousGravity.y,gravity.z-previousGravity.z)>4)accelerate();
   previousGravity={x:gravity.x,y:gravity.y,z:gravity.z};
  }
 }
 function orientation({beta,gamma}){
  if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
  if(previousAngle&&Math.abs(beta-previousAngle.beta)+Math.abs(gamma-previousAngle.gamma)>6)accelerate();
  previousAngle={beta,gamma};
 }
 let listening=false,swapped=false;
 function tick(now){
  if(closed)return;
  const age=now-start;
  if(age<bleachMs){film.style.opacity=String(Math.max(0,1-age/bleachMs))}
  else{
   if(!listening){
    listening=true;film.style.opacity='0';hint.textContent='輕輕搖一搖部手機，加快顯影。';
    window.addEventListener('devicemotion',motion);window.addEventListener('deviceorientation',orientation);
   }
   if(source){
    if(!swapped){film.width=source.width;film.height=source.height;g.drawImage(source,0,0);swapped=true}
    const t=Math.min(1,(age-bleachMs+boost)/1550);
    film.style.opacity=String(t*t*(3-2*t));
    if(t===1){raf=requestAnimationFrame(expand);return}
   }
  }
  raf=requestAnimationFrame(tick);
 }
 function stop(){cancelAnimationFrame(raf);window.removeEventListener('devicemotion',motion);window.removeEventListener('deviceorientation',orientation)}
 function expand(){
  if(closed)return;
  stop();
  const from=film.getBoundingClientRect(),to=ending.getBoundingClientRect();
  ending.classList.add('proof-expand');
  const box=(left,top,width,height)=>({left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
  expansion=source.animate([box(from.left-to.left,from.top-to.top,from.width,from.height),box(0,0,to.width,to.height)],
   {duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:340,easing:'cubic-bezier(.65,0,.25,1)'});
  expansion.finished.then(close,()=>{});
  resolveReveal?.();resolveReveal=null;
 }
 function close(){
  if(closed)return;closed=true;stop();expansion?.cancel();resolveReveal?.();resolveReveal=null;
  ending.classList.remove('proof-active','proof-expand','proof-manual');panel.hidden=true;film.width=film.height=1;
 }
 raf=requestAnimationFrame(tick);
 return {
  reveal(canvas){source=canvas;return new Promise(resolve=>{resolveReveal=resolve})},
  manual(){if(closed)return;stop();hint.textContent='';ending.classList.add('proof-manual')},
  close
 };
}
