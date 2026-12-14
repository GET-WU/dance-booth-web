import {poseSettings} from './pose-settings.js?v=9.9';
import {burstConfetti} from './confetti.js?v=11.2';
import {playShutter} from './shutter-sound.js?v=11.2';
import {mountTilt} from './tilt.js?v=9.3';
import {downloadMedia,loadAlbum} from './startup.js?v=11.0';
import {albumMusic,sceneSong,createSoundtrack} from './soundtrack.js?v=11.2';
import {artworkURL,entranceDuration,printMaps} from './opening.js?v=11.2';
import {mountFlowField} from './flow-field.js?v=9.5';
import {fadeCopy,revealCopy,dissolveFilm,moveSurface,developSavedPrint,shakePrompt,captureFrame} from './scene-copy.js?v=10.2';
import {story} from './story-data.js?v=9.4';

const $=id=>document.getElementById(id),drawer=$('drawer'),stage=$('stage'),copy=$('copy');
// Enable a specific occasion here only when the album design calls for a toast.
const toastScenes=new Set();
let toastTimer;
function clearToast(){
 clearTimeout(toastTimer);$('toast').hidden=true;$('toast').textContent='';
}
function showToast(scene,text){
 if(!toastScenes.has(scene))return;
 clearToast();$('toast').textContent=text;$('toast').hidden=false;
 toastTimer=setTimeout(clearToast,2600);
}
const cam=$('camera'),clip=$('encore');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pages=[
 {title:'',meta:'',lines:[]},
 {title:'百德新街二周目',meta:'製作人 GET　／　發行商 GEE',lines:[story.sleeveNote]},
 {title:'',meta:'',lines:[]},
 ...story.tracks.map(t=>({title:t.title,meta:'TRACK 0'+t.track+'　／　'+t.date,lines:t.lines,song:t.song})),
 {title:'其實我知\n今晚會抽到你。',meta:'12.19　／　第二屆群聚',lines:story.tribute},
 {title:'猿糞真係好神奇',meta:'12.19　／　第二屆群聚',lines:story.memory},
 {title:'',meta:'',lines:story.finale}
];
$('albumNote').textContent=story.sleeveNote;
const guest=window.PATERSON_SHARED||null;
const editing=!guest&&new URLSearchParams(location.search).get('layout')==='1';
const poses=poseSettings();
if(editing){document.body.classList.add('pose-edit');$('player').inert=true}
const photos={...guest?.photos},songs=guest?{...guest.songs}:{...albumMusic};
const music=editing?null:createSoundtrack(state=>{
 const button=$('sound');
 button.hidden=!state;
 button.textContent=state==='loading'?'載入配樂中…':state==='failed'?'重試配樂':'開聲';
});
$('sound').onclick=()=>music?.retry();
function cuePage(n,duration){
 const track=sceneSong(n,mode);
 const next=track!==null&&track<6?songs[track+1]:null;
 return music?.cue(songs[track]||null,duration,next);
}
const dateLabels=[];
for(let day=Date.UTC(2026,11,19);day>=Date.UTC(2026,7,10);day-=86400000){
 const iso=new Date(day).toISOString();dateLabels.push(iso.slice(5,7)+'.'+iso.slice(8,10));
}
function dateColumn(){
 const window=document.createElement('span'),strip=document.createElement('span');
 const current=document.createElement('b'),next=document.createElement('b');
 for(const row of [current,next])row.append(document.createElement('span'),document.createElement('span'));
 window.className='date-column';strip.append(current,next);window.append(strip);
 return {window,strip,current,next};
}
const month=dateColumn(),dayNumber=dateColumn();
$('dates').replaceChildren(month.window,'.',dayNumber.window);
function roll(column,current,next,fraction){
 for(const [row,value] of [[column.current,current],[column.next,next]]){
  if(row.textContent!==value){row.firstChild.textContent=value[0];row.lastChild.textContent=value[1]}
 }
 // Rotate two complete faces of a drum; neither glyph crosses a clipping edge.
 const angle=fraction*Math.PI/2,up=Math.cos(angle),down=Math.sin(angle);
 column.current.style.transform='translateY('+(-.49*down)+'em) scaleY('+up+')';
 column.next.style.transform='translateY('+(.49*up)+'em) scaleY('+down+')';
 column.current.style.opacity=up;column.next.style.opacity=down;
}
// Give each of the four month boundaries a readable roll inside the short rewind.
const stops=[0];
for(let i=1;i<dateLabels.length;i++){
 const sameMonth=dateLabels[i].slice(0,2)===dateLabels[i-1].slice(0,2);
 stops.push(stops[i-1]+(sameMonth?1:7));
}
function dateAt(progress){
 const position=progress*stops.at(-1);
 const index=Math.max(0,stops.findIndex((end,i)=>i===stops.length-1||end<=position&&stops[i+1]>position));
 const fraction=index===stops.length-1?0:(position-stops[index])/(stops[index+1]-stops[index]);
 const [m,d]=dateLabels[index].split('.');
 const [nextM,nextD]=dateLabels[Math.min(index+1,dateLabels.length-1)].split('.');
 roll(month,m,nextM,m===nextM?0:fraction);roll(dayNumber,d,nextD,fraction);
}
let page=-1,epoch=0,busy=false,showing=true,clock=0,prevTime=0,controller=null;
let proof=null,pendingShot=null;
let finaleBurstPending=false;
let live=null,cutTimer=0,askId=0,waiting=false,mode=guest?'guest':'first',latest=guest?{photo:guest.photo}:null;
let dateStart=null,dateFade=null;
let takeHistory=[],memoryModule,captureTask=null;
const memories=()=>memoryModule ||= import('./memories.js?v=11.0').catch(error=>{memoryModule=null;throw error});
document.body.classList.toggle('guest',!!guest);
let historyLoad;
function loadHistory(){
 if(!historyLoad)historyLoad=memories().then(m=>m.listTakes()).then(rows=>{
  const known=new Set(takeHistory.map(t=>t.id));takeHistory.push(...rows.filter(t=>!known.has(t.id)));
  latest??=takeHistory[0]||null;
 }).catch(()=>{historyLoad=null});
 return historyLoad;
}
const accents=['999+','磁帶基','啊姨死爹嚕喲～','22 隻雞翼唔使囉。','金色記憶球','交畀你。'];
function para(text){
 const el=document.createElement('p');
 text.split('**').forEach((part,i)=>{
  if(i%2){const strong=document.createElement('strong');strong.textContent=part;el.append(strong);return}
  const accent=accents.find(word=>part.includes(word));
  if(!accent){el.append(part);return}
  const at=part.indexOf(accent),mark=document.createElement('mark');mark.textContent=accent;
  el.append(part.slice(0,at),mark,part.slice(at+accent.length));
 });return el;
}
function heading(item,n){
 const h=$('title');h.replaceChildren();
 const lead=({1:'百德新街',6:'18',7:'濕趴',9:'猿糞'})[n];
 if(!lead){h.textContent=item.title;return}
 const span=document.createElement('span');span.textContent=lead;h.append(span,item.title.slice(lead.length));
}
const preview=document.querySelector('#viewfinder .instant');
function stopCamera(){
 preview.classList.remove('preview-on','preview-attached');
 askId++;waiting=false;clearTimeout(cutTimer);
 if(live){controller?.cameraFeed(null);live.getTracks().forEach(t=>t.stop());live=null}
 cam.pause();cam.srcObject=null;
}
clip.addEventListener('ended',()=>{
 if(page===12&&captureTask)cuePage(13,1250);
});
function renderStill(n){const img=$('fallback');if(controller||n===0||n===8||n>11){img.hidden=true;return}
 const z=$('stageWrap').getBoundingClientRect(),size=Math.min(z.width,z.height)*(n===6?1.25:1);
 Object.assign(img.style,{width:size+'px',height:size+'px',left:(z.left+(z.width-size)/2)+'px',top:(z.top+(z.height-size)/2)+'px'});
 img.hidden=false;img.src=artworkURL('art/still-'+n+'.webp');img.alt=(pages[n]?.title||'取景框')+' · 三維模型';
 const stamp=epoch;
 if(Object.keys(photos).length && (n>=3&&n<=7||n===9)){
   import('./print-fallback.js?v=11.2').then(m=>m.compositePrints(n,{...photos})).then(url=>{
     if(!controller && stamp===epoch)img.src=url;
   }).catch(()=>{});
 }
}
function textAt(n){
 if(n===2)return $('dateReel');
 if(n>=0&&n<=10)return n===0?document.querySelector('.event-poster'):copy;
 if(n===12)return $('mixCanvas');
 if(n===13)return $('result');
 return null;
}
function setPage(n,from=-1){
 if(sharing.open&&n!==13)cancelShare();
 if(from===13&&n===0)controller?.fadeResult?.();
 const fadingDate=from===2&&n!==2&&!reduced&&$('dateReel').style.visibility==='visible';
 dateFade?.cancel();dateFade=null;
 if(from===12&&n===13&&!pendingShot)dissolveFilm($('mixCanvas'));
 if(page===15&&n!==15)endHistory();

 document.querySelector('.finale-confetti')?.remove();
 finaleBurstPending=n===13&&from!==14&&!reduced;
 clearToast();$('replayHint').textContent='';
 epoch++;busy=false;clock=0;prevTime=performance.now();
 if(n!==11)stopCamera();
 cuePage(n,from<0||n===12||n===15||n===11&&mode==='retake'?0:entranceDuration(n));
 if(n!==12&&pendingShot)clearReview();
 if(n!==12&&proof){captureTask?.abort();proof.close();proof=null}
 page=n;document.body.dataset.page=n;
 document.body.classList.toggle('camera-mode',n>=11);document.body.classList.toggle('hero',n<3);document.body.classList.toggle('text-only',n===8);
 $('player').hidden=n>=14;$('collection').hidden=n!==14;$('historyViewer').hidden=n!==15;
 $('viewfinder').hidden=n!==11;$('ending').hidden=n!==12;$('result').hidden=n!==13;
 $('dateReel').hidden=n!==2&&!fadingDate;
 if(fadingDate){
  dateFade=$('dateReel').animate([{opacity:1},{opacity:0}],{duration:340,easing:'cubic-bezier(.68,0,.32,1)',fill:'forwards'});
  dateFade.finished.then(()=>{if(page!==2)$('dateReel').hidden=true},()=>{});
 }
 $('menu').hidden=n>=11;
 $('player').style.setProperty('--percent',(Math.min(12,n+1)/12*100)+'%');
 $('advance').disabled=true;$('cameraCue').disabled=true;$('advance').setAttribute('aria-label',n===10&&mode==='first'?'開相機拍照':'下一幕');
 $('stillFrame').hidden=true;$('player').classList.remove('shutter-close');
 $('sensor').classList.toggle('during-capture',n>=11);
 if(n===2){dateStart=null;$('dateReel').style.visibility='hidden';dateAt(0)}
 $('leaveRetake').hidden=n!==11||mode!=='retake';
 if(n===11){$('retry').hidden=true;$('shutter').hidden=true}
 if(n===10&&!guest&&!editing){loadHistory();warmReplay()}
 if(!editing&&n===5&&!guest&&mode==='first')memories().then(m=>{if(page>=5&&page<=10&&mode==='first')m.warmFinale(clip,m.defaultClip)});
 if(!editing&&n===10&&!guest&&mode==='first')memories().then(m=>{if(page===10&&mode==='first')m.warmFinale(clip,m.defaultClip)});
 const item=pages[n];
 if(item){heading(item,n);$('meta').textContent=item.meta;$('lines').replaceChildren(...item.lines.map(para));$('media').replaceChildren();

 }
 if(n===13){
   $('restart').textContent=guest?'重播':'重溫';
   for(const id of ['retake','share','showGallery'])$(id).hidden=!!guest;
   if(latest)controller?.printPhoto(latest.photo);
   if(!guest&&!editing&&latest)warmReplay();
 }
 if(n<=10 && (from>10||n===0))controller?.printPhoto(null);
 $('cameraCue').hidden=n!==10||mode!=='first';
 // Capture keeps the camera pose of the existing Track 06 print.
 controller?.setLayoutPage?.(n);
 if(n!==12||editing)controller?.setPage(n===12?11:n,from);
 renderStill(n);window.scrollTo(0,0);
 revealCopy(n===2?null:textAt(n));
}
function afterTextExit(action,destination){
 if(busy)return;
 const text=(page>=0&&page<=10&&page!==2)||page===13?textAt(page):null;
 const fade=fadeCopy(text,page===13?360:210);
 const exit=fade?(page===13?360:210):0;
 const entrance=reduced||destination===11&&mode==='retake'?0:entranceDuration(destination);
 const song=destination===undefined?null:cuePage(destination,exit+entrance);
 busy=true;syncAdvance();const stamp=epoch;
 // Commit the new scene once its chosen song is playing and the exit has finished.
 Promise.all([fade?.finished,song]).then(()=>{
  if(epoch!==stamp)return;
  busy=false;action();
 }).finally(()=>{fade?.cancel();if(epoch===stamp)busy=false});
}
function navigate(n){
 if(n<0||n>10||busy||n===page)return;
 afterTextExit(()=>setPage(n,page),n);
}
function pause(ms){return new Promise(ok=>setTimeout(ok,ms))}
function cameraRetry(error){
 stopCamera();cuePage(11,250);$('retry').hidden=false;$('shutter').hidden=true;
 $('replayHint').textContent=error?.name==='NotAllowedError'
  ?'未獲相機權限。請喺瀏覽器嘅網站設定允許相機，再撳「開相機」。'
  :error?.name==='NotFoundError'?'搵唔到前置鏡頭，可以再試。':'未能開啟鏡頭，撳「開相機」再試。';
}
function fitPreview(){
 const box=controller?.imageWindow();
 if(!box||box.width<=0||box.height<=0)return false;
 Object.assign(preview.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
 return true;
}
async function takePicture(){
 if(!live||!cam.videoWidth||page!==11||captureTask)return;
 $('shutter').hidden=true;
 let frame;
 try{frame=captureFrame(cam)}catch{cameraRetry();return}
 // setPage releases the camera synchronously, before encoding the still or loading any model.
 setPage(12,11);
 music?.effect(playShutter);
 const stamp=epoch;
 let m;
 try{m=await memories()}catch{
  if(stamp===epoch)reviewShot(null,frame,'片尾未載入，撳確認再試。');return;
 }
 if(stamp!==epoch)return;
 if(mode==='retake'){reviewShot(m,frame);return}
 processShot(m,frame);
}
function clearReview(){
 pendingShot=null;$('reviewActions').hidden=true;$('proof').hidden=true;
 $('ending').classList.remove('proof-active','proof-manual');
}
function reviewShot(m,frame,message=''){
 pendingShot={m,frame};
 controller.showFilm(frame);
 controller.developPhoto({opacity:1,brightness:1});
 $('ending').classList.add('proof-active');$('proof').hidden=false;
 $('proofTitle').textContent=m?'用呢張相？':message;if(message&&m)showToast('compose-failed',message);
 $('shakeHint').textContent='';$('reviewActions').hidden=false;
 $('playClip').hidden=true;
}
$('shootAgain').onclick=()=>{if(pendingShot){mode='retake';enterCamera()}};
$('useShot').onclick=async()=>{
 if(!pendingShot||captureTask)return;
 const shot=pendingShot;
 let m=shot.m;
 if(!m){try{m=await memories()}catch{return}}
 if(pendingShot!==shot)return;
 clearReview();m.primeAudio(clip);processShot(m,shot.frame);
};
async function processShot(m,frame){
 const stamp=epoch,source=m.defaultClip;
 $('proofTitle').textContent='';
 const lab=m.developPrint(frame,controller);proof=lab;
 const job=new AbortController();captureTask=job;
 $('playClip').hidden=true;
 let recipe;
 try{
  if(clip.readyState<2||clip.getAttribute('src')!==source)await m.readyForCapture(clip,source);
  if(epoch!==stamp||job.signal.aborted)return;
  const photo=frame.toDataURL('image/jpeg',.9);
  recipe=await m.headRecipe(frame);
  if(epoch!==stamp||job.signal.aborted)return;
  const take=await m.compose({canvas:$('mixCanvas'),video:clip,photo,source,recipe,signal:job.signal,
   showProof:lab.reveal,onBlocked:play=>{
    lab.manual();$('playClip').textContent='播放';$('playClip').hidden=false;
    $('playClip').onclick=()=>{play();$('playClip').hidden=true};
   }});
  if(epoch!==stamp||job.signal.aborted)return;
  latest=take;takeHistory=[take,...takeHistory.filter(t=>t.id!==take.id)];
  try{await m.saveTake(take)}catch(error){console.warn('未能儲存記憶球',error);showToast('save-failed','裝置未能儲存，今次開啟期間仍可重溫。')}
  if(epoch===stamp)setPage(13,12);
 }catch(error){
  if(epoch!==stamp||job.signal.aborted)return;
  lab.close();proof=null;
  reviewShot(m,frame,error.message.includes('未睇清')?error.message:'可以用返呢張再試一次，或者重新影過。');
 }finally{recipe?.headImage?.close?.();if(captureTask===job)captureTask=null}
}
async function frontCamera(){
 const devices=navigator.mediaDevices;
 if(!devices?.getUserMedia)throw new Error('Camera API unavailable');
 const frontLabel=/front|user.facing|facetime|前置|前置き|前面|avant|frontal/i;
 const rearLabel=/rear|back|後置|后置|背面|arrière|trasera/i;
 async function acquire(video){
  try{
   const stream=await devices.getUserMedia({video,audio:false});
   const track=stream.getVideoTracks()[0],face=track?.getSettings?.().facingMode;
   if(track&&(face==='user'||(!face&&!rearLabel.test(track.label))))return stream;
   stream.getTracks().forEach(t=>t.stop());
  }catch(e){if(!['OverconstrainedError','NotFoundError','TypeError'].includes(e.name))throw e}
  return null;
 }
 const strict=await acquire({facingMode:{exact:'user'}});
 if(strict)return strict;
 const inputs=await devices.enumerateDevices?.().catch(()=>[])??[];
 const named=inputs.find(d=>d.kind==='videoinput'&&d.deviceId&&frontLabel.test(d.label));
 if(named){const identified=await acquire({deviceId:{exact:named.deviceId}});if(identified)return identified}
 return acquire({facingMode:{ideal:'user'}});
}
const firstCaptureDelayMs=800;
// Start the permission request on the actual button/swipe event. The existing
// print can complete its transition while Safari is presenting the system sheet.
function enterCamera(){
 if(waiting||busy||drawer.open)return;
 const id=++askId;
 const acquisition=guest||mode==='replay'?null:frontCamera().then(stream=>{
  if(id!==askId||document.hidden){stream?.getTracks().forEach(t=>t.stop());return {}}
  live=stream;
  return {stream};
 },error=>({error}));
 const enter=()=>{
  if(id!==askId)return;
  if(mode==='retake'&&page===13)controller?.printPhoto(null);
  if(page!==11)setPage(11,page);
  cameraEntry(id,acquisition);
 };
 if(page===11)enter();else afterTextExit(enter,11);
}
async function cameraEntry(id,acquisition){
 waiting=true;$('retry').hidden=true;
 try{
   if(!acquisition){
     await pause(reduced?0:960);
     if(id!==askId||document.hidden)return;
     music?.cue(null,reduced?0:220);
     $('player').classList.add('shutter-close');await pause(reduced?0:220);
     $('player').classList.remove('shutter-close');if(id!==askId)return;
     music?.cue(null,0);music?.effect(playShutter);controller?.printPhoto(latest.photo);$('stillFrame').src=latest.photo;$('stillFrame').hidden=false;
     $('replayHint').textContent=shakePrompt;await developSavedPrint(settings=>controller?.developPhoto(settings),()=>id===askId&&page===11);
     if(id===askId&&page===11)setPage(13,11);return;
   }
   $('replayHint').textContent='等緊前置鏡頭…';
   const {stream,error}=await acquisition;
   if(id!==askId||page!==11)return;
   if(error||!stream){cameraRetry(error||new DOMException('Front camera unavailable','NotFoundError'));return}
   const track=stream.getVideoTracks()[0];
   track.addEventListener('ended',()=>{if(id===askId&&page===11)cameraRetry()},{once:true});
   fitPreview();preview.classList.add('preview-attached');
   cam.muted=true;cam.playsInline=true;cam.srcObject=stream;
   cam.play().catch(err=>{if(id===askId)cameraRetry(err)});
   // Display the native video in the film window, including on Safari where
   // a hidden video's WebGL texture may never receive a first frame.
   const deadline=performance.now()+10000;
   while(id===askId){
    if(!cam.paused&&cam.readyState>=2&&cam.videoWidth&&cam.videoHeight&&controller?.entryComplete()&&fitPreview())break;
    if(performance.now()>deadline){cameraRetry();return}
    await pause(32);
   }
   if(id!==askId)return;
   preview.classList.add('preview-on');$('replayHint').textContent='';
   if(mode==='retake')$('shutter').hidden=false;
   else{
    music?.cue(null,firstCaptureDelayMs);
    cutTimer=setTimeout(()=>{if(id===askId&&page===11){if(cam.paused||cam.readyState<2)cameraRetry();else takePicture()}},firstCaptureDelayMs);
   }
 }catch(error){if(id===askId&&!guest)cameraRetry(error)}finally{if(id===askId)waiting=false}
}
function canAdvance(){
 return page>=0&&page<=10&&page!==2&&showing&&!busy&&!waiting&&!drawer.open&&!!controller?.entryComplete();
}
function syncAdvance(){
 const disabled=!canAdvance();
 if($('advance').disabled!==disabled){$('advance').disabled=disabled;$('cameraCue').disabled=disabled}
}
function advance(){if(!canAdvance())return;if(page===10){if(!guest)memories().then(m=>m.primeAudio(clip));enterCamera();return}if(page>=0&&page<10&&page!==2)navigate(page+1)}
function previous(){if(busy)return;if(page===14||page===15){libraryBack();return}if(page===12&&pendingShot){if(latest)setPage(13,12);else{mode='first';setPage(10,12)}return}if(page===13){mode=guest?'guest':'replay';afterTextExit(()=>setPage(10,13),10);return}if(page===11){if(mode==='retake'&&latest){setPage(13,11);return}if(!guest&&!latest)mode='first';setPage(10,11);return}if(page>0&&page<=10&&canAdvance())navigate(page-1)}
$('leaveRetake').onclick=previous;
$('cameraCue').onclick=advance;$('advance').onclick=advance;$('retry').onclick=enterCamera;$('shutter').onclick=takePicture;
$('restart').onclick=()=>{if(busy)return;mode=guest?'guest':'replay';afterTextExit(()=>setPage(0,13),0)};
$('retake').onclick=()=>{if(guest||busy)return;mode='retake';memories().then(m=>m.primeAudio(clip));enterCamera()};
// Preparing the shared player is local. Only a tap can hand the current
// photograph to the system share sheet, and cancellation invalidates that tap.
const sharing=$('sharing');
let replayJob=null,shareAttempt=null;
function warmReplay(){
 if(replayJob)return replayJob;
 const job={abort:new AbortController()};
 replayJob=job;
 job.ready=import('./share-replay.js?v=11.2').then(m=>
  m.prepareReplay({photos,songs,signal:job.abort.signal})
 ).then(build=>job.build=build).catch(error=>{
  if(replayJob===job)replayJob=null;
  if(!job.abort.signal.aborted)console.warn('未能準備重溫檔',error);
  return null;
 });
 return job;
}
function closeShare(){
 shareAttempt=null;
 if(sharing.open)sharing.close();
}
function cancelShare(){
 if(shareAttempt&&replayJob&&!replayJob.build){
  replayJob.abort.abort();replayJob=null;
 }
 closeShare();
}
function shareStatus(message,action=''){
 sharing.setAttribute('aria-busy',String(!action));
 $('shareStatus').textContent=message;
 $('shareAgain').hidden=!action;
 $('shareAgain').textContent=action;
 if(!sharing.open)sharing.showModal();
}
function downloadReplay(file){
 const url=URL.createObjectURL(file),link=document.createElement('a');
 link.href=url;link.download=file.name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function openShare(){
 if(guest||page!==13||!latest||shareAttempt)return;
 const id=latest.id,job=warmReplay(),token={};
 shareAttempt=token;
 const current=()=>shareAttempt===token&&latest?.id===id&&page===13&&sharing.open;
 shareStatus('準備緊重溫檔…');
 try{
  // Fast path stays on the original tap, even after a retake.
  const build=job.build||await job.ready;
  if(!current())return;
  if(!build){shareStatus('未能整好重溫檔','再試一次');return}
  const file=build(latest.photo);
  if(!navigator.share||(navigator.canShare&&!navigator.canShare({files:[file]}))){
   downloadReplay(file);closeShare();return;
  }
  shareStatus('開緊分享選單…');
  await navigator.share({files:[file],title:'百德新街二周目'});
  if(current())closeShare();
 }catch(error){
  if(!current())return;
  if(error.name==='AbortError'){closeShare();return}
  if(error.name==='NotAllowedError'&&job.build){
   shareStatus('重溫檔準備好喇','開啟分享選單');
  }else shareStatus('未能分享重溫檔','再試一次');
 }finally{if(shareAttempt===token)shareAttempt=null}
}
$('share').onclick=openShare;
$('shareAgain').onclick=openShare;
$('cancelShare').onclick=cancelShare;
sharing.addEventListener('cancel',e=>{e.preventDefault();cancelShare()});
window.addEventListener('pagehide',cancelShare);
let historyUrl='',historyRun=null,activeTake=null,libraryScroll=0;
function endHistory(){
 historyRun?.abort();historyRun=null;const v=$('historyClip');v.pause();v.removeAttribute('src');v.load();
 if(historyUrl)URL.revokeObjectURL(historyUrl);historyUrl='';v.hidden=true;
 $('historyCanvas').hidden=true;$('historyPlay').hidden=true;
}
function libraryPath(id){return id?'#/gallery/'+encodeURIComponent(id):'#/gallery'}
function pushLibrary(take,thumbnail){
 if(guest)return;
 const path=libraryPath(take?.id);history.pushState({patersonLibrary:true},'',path);
 if(take){libraryScroll=$('collection').scrollTop;const origin=thumbnail?.getBoundingClientRect();playHistory(take);moveSurface(document.querySelector('.movie-frame'),origin)}else openCollection();
}
function libraryBack(){
 if(history.state?.patersonLibrary){history.back();return}
 if(page===15){history.replaceState(null,'',libraryPath());openCollection()}
 else{history.replaceState(null,'',location.pathname+location.search);setPage(13,page)}
}
function openCollection(){
 if(guest||!takeHistory.length)return;
 setPage(14,page);$('grid').replaceChildren();
 takeHistory.forEach((take,i)=>{const b=document.createElement('button'),im=new Image();
  const number=takeHistory.length-i;im.src=take.photo;im.alt='第 '+number+' 張炫彩記憶球';
  b.append(im,'06　／　'+String(number).padStart(2,'0'));b.onclick=()=>pushLibrary(take,im);$('grid').append(b);
 });
 $('collection').scrollTop=libraryScroll;$('closeGallery').focus({preventScroll:true});
}
async function playHistory(take){
 if(guest||!take)return;endHistory();setPage(15,page);activeTake=take;
 $('takeNumber').textContent='炫彩記憶球　／　'+String(takeHistory.length-takeHistory.indexOf(take)).padStart(2,'0');
 $('closeViewer').focus({preventScroll:true});
 if(take.movie){
  historyUrl=URL.createObjectURL(take.movie);const v=$('historyClip');v.poster=take.photo;v.src=historyUrl;v.hidden=false;
  v.play().catch(()=>{});return;
 }
 const signal=(historyRun=new AbortController()).signal;$('historyCanvas').hidden=false;
 const m=await memories();if(signal.aborted)return;
 const recipePlayer=document.createElement('video');recipePlayer.playsInline=true;
 try{
  await m.compose({canvas:$('historyCanvas'),video:recipePlayer,source:take.source,photo:take.photo,recipe:take.recipe,record:false,signal,onBlocked:play=>{
   $('historyPlay').hidden=false;$('historyPlay').textContent='播放';$('historyPlay').onclick=()=>{play();$('historyPlay').hidden=true}
  }});
  if(!signal.aborted){$('historyPlay').hidden=false;$('historyPlay').textContent='重播';$('historyPlay').onclick=()=>playHistory(take)}
 }catch{if(!signal.aborted)showToast('gallery-play','未能播放呢個記憶球。')}
}
function restoreLibrary(){
 if(guest)return;
 const path=location.hash.split('/');if(path[1]==='gallery'&&takeHistory.length){
  const take=takeHistory.find(t=>t.id===path[2]);if(take)playHistory(take);else openCollection();
 }else if(page===14||page===15)setPage(13,page);
}
$('showGallery').onclick=()=>{libraryScroll=0;pushLibrary(null)};
$('closeGallery').onclick=libraryBack;$('closeViewer').onclick=libraryBack;
window.addEventListener('popstate',()=>{if(!guest&&location.hash.startsWith('#/gallery'))loadHistory().then(restoreLibrary);else restoreLibrary()});
let touch=null,lastSwipe=-Infinity;
$('player').addEventListener('touchstart',e=>{if(e.touches.length!==1||(e.target.closest('button,video,label,dialog')&&!e.target.closest('#advance'))){touch=null;return}touch={x:e.touches[0].clientX,y:e.touches[0].clientY,scroll:window.scrollY}}, {passive:true});
$('player').addEventListener('touchend',e=>{if(!touch)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;
 if(dx>58&&Math.abs(dx)>Math.abs(dy)*1.25){lastSwipe=performance.now();previous()}else if(Math.abs(dy)>40&&Math.abs(dy)>Math.abs(dx)&&Math.abs(window.scrollY-touch.scroll)<8){lastSwipe=performance.now();if(dy<0)advance();else previous()}touch=null},{passive:true});
$('player').addEventListener('click',e=>{if(performance.now()-lastSwipe<450||e.target.closest('button,input,label,video,dialog,header,footer,#viewfinder,#ending'))return;advance()});
let wheelSum=0,wheelEnd=0,wheelUsed=false;
window.addEventListener('wheel',event=>{
 if(editing||drawer.open||page>=11||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
 if(document.documentElement.scrollHeight>innerHeight+3)return;
 const now=performance.now();if(now-wheelEnd>220){wheelSum=0;wheelUsed=false}wheelEnd=now;
 wheelSum+=event.deltaY*(event.deltaMode===1?16:1);
 if(!wheelUsed&&Math.abs(wheelSum)>55){wheelUsed=true;if(wheelSum>0)advance();else previous()}
},{passive:true});
document.addEventListener('keydown',e=>{if(editing||drawer.open||sharing.open||e.repeat)return;if(page>=14 && (e.key==='Escape'||e.key==='ArrowLeft')){e.preventDefault();libraryBack();return}if(e.target.closest('button,input,video'))return;if(['ArrowRight','ArrowDown',' '].includes(e.key)){e.preventDefault();advance()}if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();previous()}});
$('menu').onclick=()=>{if(busy)return;drawer.showModal();syncAdvance()};$('close').onclick=()=>drawer.close();drawer.addEventListener('close',()=>{prevTime=performance.now();syncAdvance()});
[[0,'百德新街二周目'],[1,'曲目表'],...story.tracks.map(t=>[t.track+2,'0'+t.track+'　'+t.title]),[8,'某种预感'],[9,'猿粪'],[10,'06　炫彩記憶球']].forEach(([n,title])=>{const b=document.createElement('button');b.textContent=title;b.onclick=()=>{drawer.close();if(n!==page)navigate(n)};$('entries').append(b)});
function tilt(x,y,direct=false){
 if(controller){controller.aim(x,y,direct);return}
 if(!reduced){stage.style.setProperty('--yaw',Math.max(-1,Math.min(1,x))*5+'deg');stage.style.setProperty('--pitch',Math.max(-1,Math.min(1,y))*4+'deg')}
}
if(!editing)mountTilt($('sensor'),showToast,tilt);
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')tilt(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)});
document.addEventListener('visibilitychange',()=>{
 showing=!document.hidden;prevTime=performance.now();music?.setPaused(!showing);
 if(!showing){
   if(page!==12)clip.pause();
   if(page===11){
     if(guest||mode==='replay'){askId++;waiting=false;$('player').classList.remove('shutter-close')}
     else if(live)cameraRetry();
   }
 }else if(page===11&&(guest||mode==='replay')&&!waiting){enterCamera()}
});
window.addEventListener('pagehide',()=>{captureTask?.abort();proof?.close();stopCamera();music?.setPaused(true);clip.pause();if(page===15)endHistory()});
window.addEventListener('pageshow',e=>{if(e.persisted)music?.setPaused(document.hidden);if(e.persisted&&page===12){setPage(latest?13:10,12)}else if(e.persisted&&page===15&&activeTake)playHistory(activeTake)});
function tick(now){
 if(editing){controller?.render(now);requestAnimationFrame(tick);return}
 const dt=Math.max(0,now-prevTime);prevTime=now;
 if(showing&&!drawer.open){
   clock+=dt;
   if(page===2){
    controller?.rewindTo(clock);controller?.render(now);
    const reel=$('dateReel');
    if(dateStart===null&&controller&&controller.discTop()>reel.getBoundingClientRect().bottom+2){
     dateStart=clock;reel.style.visibility='visible';
     if(!reduced)reel.animate([{opacity:0},{opacity:1}],{duration:135,easing:'ease-in-out'});
    }
    if(dateStart!==null){
     const t=Math.min(1,(clock-dateStart)/Math.max(220,2440-dateStart));
     dateAt(.58*t+.42*t*t*(3-2*t));
     if(t===1&&clock>=2650)navigate(3);
    }
   }else if(page<14&&(page!==12||$('ending').classList.contains('proof-active')))controller?.render(now);
  if(page===11&&preview.classList.contains('preview-attached'))fitPreview();
  if(finaleBurstPending&&controller?.entryComplete()){
   finaleBurstPending=false;burstConfetti();
  }
 }
 syncAdvance();requestAnimationFrame(tick)
}
const query=new URLSearchParams(location.search);
const start=guest?0:query.get('scene')==='memory'?9:query.get('scene')==='06'?10:0;
async function decodeImages(sources){
 await Promise.all([...new Set(sources)].map(src=>{
   const image=new Image();image.src=src;return image.decode();
 }));
}
async function prepareDisplay(){
 await Promise.all([document.fonts.load('800 18px "Recap Latin"','TRACK 06'),
   document.fonts.load('24px "Paterson Event"','百德新街')]);
 if(!guest&&!editing){
   const background=getComputedStyle(document.querySelector('.inkfield')).backgroundImage;
   const backdrop=/^url\(["']?(.+?)["']?\)$/.exec(background)?.[1];
   const textures=['art/acrylic-004.webp','art/easy-ride.jpg',artworkURL('art/track-lettering.webp'),...Object.values(printMaps)];
   if(backdrop)textures.push(backdrop);
   await decodeImages(textures);
 }
 if(!controller){
   try{
     const {gallery}=await import('./display.js?v=11.2');
     controller=gallery(stage,poses,editing);
     document.body.classList.add('live-model');
   }catch(error){
     console.info('使用三維模型定格預覽',error.message);
     const {flatGallery}=await import('./still-display.js?v=11.2');
     controller=flatGallery(stage,poses);
   }
   for(const [n,url] of Object.entries(photos))controller.photo(Number(n),url);
   $('fallback').hidden=true;
 }
 if(!guest&&!editing&&!document.body.classList.contains('live-model')){
   await decodeImages([...Array.from(stage.querySelectorAll('img[src]'),img=>img.src),
     ...[3,4,5,6,7].map(n=>artworkURL('art/still-'+n+'.webp'))]);
 }
}
if(guest||editing){
 await prepareDisplay();
}else{
 const tasks=Object.entries(albumMusic).map(([id,url])=>async progress=>{
   songs[id]=await downloadMedia(url,'audio/mp4',progress);
   if(id==='0'&&start===0)music.prepareOpening(songs[id]);
 });
 tasks.push(prepareDisplay,async progress=>{
   const m=await memories();
   m.setPreparedClip(await downloadMedia(m.defaultClip,'video/mp4',progress));
 },async progress=>{
   const m=await memories();
   await m.preparePortrait(progress);
 });
 await loadAlbum(tasks);
}
$('albumLoader').hidden=true;
$('player').inert=editing;
setPage(start);mountFlowField();requestAnimationFrame(tick);
if(!editing&&!guest&&location.hash.startsWith('#/gallery'))loadHistory().then(restoreLibrary);

if(editing){
 const {mountPoseEditor}=await import('./pose-editor.js?v=9.9');
 mountPoseEditor(poses,controller?.layoutItems?controller:null,n=>{setPage(n);if(n===2){dateAt(0);$('dateReel').style.visibility='visible'}});
}
