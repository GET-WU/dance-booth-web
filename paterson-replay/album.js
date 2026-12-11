import {mountTilt} from './tilt.js?v=9.3';
import {artworkURL} from './opening.js?v=9.0';
import {mountFlowField} from './flow-field.js?v=8.5';
import {fadeCopy,revealCopy,dissolveFilm,moveSurface,developSavedPrint,shakePrompt} from './scene-copy.js?v=9.0';
import {story} from './story-data.js?v=8.6';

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
const audio=$('song'),cam=$('camera'),clip=$('encore');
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
const photos={...guest?.photos},songs={...guest?.songs};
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
let finaleUrl='',takeHistory=[],shareFile=null,shareJob=null,memoryModule,captureTask=null;
const memories=()=>memoryModule ||= import('./memories.js?v=9.0');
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
function stopCamera(){
 askId++;waiting=false;clearTimeout(cutTimer);
 if(live){controller?.cameraFeed(null);live.getTracks().forEach(t=>t.stop());live=null}
 cam.pause();cam.srcObject=null;
}
function stopAudio(){audio.pause();audio.removeAttribute('src');audio.load()}
function renderStill(n){const img=$('fallback');if(controller||n===0||n===8||n>11){img.hidden=true;return}
 const z=$('stageWrap').getBoundingClientRect(),size=Math.min(z.width,z.height);
 Object.assign(img.style,{width:size+'px',height:size+'px',left:(z.left+(z.width-size)/2)+'px',top:(z.top+(z.height-size)/2)+'px'});
 img.hidden=false;img.src=artworkURL('art/still-'+n+'.webp');img.alt=(pages[n]?.title||'取景框')+' · 三維模型';
 const stamp=epoch;
 if(Object.keys(photos).length && (n>=3&&n<=7||n===9)){
   import('./print-fallback.js?v=9.0').then(m=>m.compositePrints(n,{...photos})).then(url=>{
     if(!controller && stamp===epoch)img.src=url;
   }).catch(()=>{});
 }
}
function updateShareButton(){
 const preparing=!!shareJob&&shareJob.id===latest?.id;
 $('share').disabled=preparing;
 $('share').textContent=preparing?'準備緊…':'分享';
}
function textAt(n){
 if(n===2)return $('dateReel');
 if(n>=0&&n<=10)return n===0?document.querySelector('.event-poster'):copy;
 if(n===12)return $('mixCanvas');
 if(n===13)return $('result');
 return null;
}
function setPage(n,from=-1){
 if(from===13&&n===0)controller?.fadeResult?.();
 const fadingDate=from===2&&n!==2&&!reduced&&$('dateReel').style.visibility==='visible';
 dateFade?.cancel();dateFade=null;
 if(from===12&&n===13&&!pendingShot)dissolveFilm($('mixCanvas'));
 if(page===15&&n!==15)endHistory();

 document.querySelector('.finale-confetti')?.remove();
 finaleBurstPending=n===13&&from!==14&&!reduced;
 clearToast();$('replayHint').textContent='';
 epoch++;busy=false;clock=0;prevTime=performance.now();
 if(n!==11)stopCamera();stopAudio();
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
 if(n===10&&!guest)loadHistory();
 if(n===5&&!guest&&mode==='first')memories().then(m=>{if(page>=5&&page<=10&&mode==='first')m.warmFinale(clip,finaleUrl||m.defaultClip)});
 if(n===10&&!guest&&mode==='first')memories().then(m=>{if(page===10&&mode==='first')m.warmFinale(clip,finaleUrl||m.defaultClip)});
 const item=pages[n];
 if(item){heading(item,n);$('meta').textContent=item.meta;$('lines').replaceChildren(...item.lines.map(para));$('media').replaceChildren();
   if(item.song&&songs[n-2]){
     audio.src=songs[n-2];audio.play().catch(()=>{
       if(page!==n)return;const play=document.createElement('button');play.textContent='撳呢度開聲';play.onclick=()=>audio.play().then(()=>play.remove()).catch(()=>{});$('media').append(play);
     });
   }
 }
 if(n===13){
   $('restart').textContent=guest?'重播':'重溫';
   for(const id of ['retake','share','showGallery'])$(id).hidden=!!guest;
   if(latest)controller?.printPhoto(latest.photo);
   updateShareButton();
 }
 if(n<=10 && (from>10||n===0))controller?.printPhoto(null);
 $('cameraCue').hidden=n!==10||mode!=='first';controller?.setPage(n,from);renderStill(n);window.scrollTo(0,0);
 revealCopy(n===2?null:textAt(n));
}
function afterTextExit(action){
 if(busy)return;
 const text=(page>=0&&page<=10&&page!==2)||page===13?textAt(page):null;
 const fade=fadeCopy(text,page===13?360:210);
 if(!fade){action();return}
 busy=true;syncAdvance();const stamp=epoch;
 fade.finished.then(()=>{
  if(epoch!==stamp)return;
  busy=false;action();
 }).finally(()=>{fade.cancel();if(epoch===stamp)busy=false});
}
function navigate(n){
 if(n<0||n>10||busy||n===page)return;
 afterTextExit(()=>setPage(n,page));
}
function pause(ms){return new Promise(ok=>setTimeout(ok,ms))}
function cameraRetry(){stopCamera();$('retry').hidden=false;$('shutter').hidden=true;showToast('camera-unavailable','未能開啟鏡頭，撳「開相機」再試。')}
async function takePicture(){
 if(!live||!cam.videoWidth||page!==11||captureTask)return;
 $('shutter').hidden=true;
 const request=askId,m=await memories();
 if(request!==askId||page!==11||!live)return;
 let frame;
 try{frame=m.captureFrame(cam)}catch{cameraRetry();return}
 // setPage releases the camera synchronously, before encoding the still or loading any model.
 setPage(12,11);
 if(mode==='retake'){reviewShot(m,frame);return}
 processShot(m,frame);
}
function clearReview(){
 pendingShot=null;$('reviewActions').hidden=true;$('proof').hidden=true;
 $('ending').classList.remove('proof-active','proof-manual');
}
function reviewShot(m,frame,message=''){
 pendingShot={m,frame};
 const film=$('proofPhoto');film.width=frame.width;film.height=frame.height;
 film.getContext('2d').drawImage(frame,0,0);film.style.opacity='1';
 $('ending').classList.add('proof-active');$('proof').hidden=false;
 $('proofTitle').textContent='用呢張相？';if(message)showToast('compose-failed',message);
 $('shakeHint').textContent='';$('reviewActions').hidden=false;
 $('playClip').hidden=true;
}
$('shootAgain').onclick=()=>{if(pendingShot){mode='retake';cameraEntry()}};
$('useShot').onclick=()=>{
 if(!pendingShot||captureTask)return;
 const {m,frame}=pendingShot;clearReview();m.primeAudio(clip);processShot(m,frame);
};
async function processShot(m,frame){
 const stamp=epoch,source=finaleUrl||m.defaultClip;
 $('proofTitle').textContent='';
 const lab=m.developPrint(frame);proof=lab;
 const job=new AbortController();captureTask=job;
 $('playClip').hidden=true;
 let recipe;
 try{
  if(clip.readyState<2||clip.getAttribute('src')!==source)await m.readyForCapture(clip,source);
  if(epoch!==stamp||job.signal.aborted)return;
  const photo=frame.toDataURL('image/jpeg',.9);
  if(source===m.defaultClip)recipe=await m.headRecipe(frame);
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
async function cameraEntry(){
 if(waiting||busy||drawer.open)return;
 if(page!==11)setPage(11,page);
 const id=++askId;waiting=true;$('retry').hidden=true;
 try{
   await pause(reduced?0:960);
   if(id!==askId||page!==11||document.hidden)return;
   if(guest||mode==='replay'){
     $('player').classList.add('shutter-close');await pause(reduced?0:220);
     $('player').classList.remove('shutter-close');if(id!==askId)return;
     controller?.printPhoto(latest.photo);$('stillFrame').src=latest.photo;$('stillFrame').hidden=false;
     $('replayHint').textContent=shakePrompt;await developSavedPrint(stage,()=>id===askId&&page===11);
     if(id===askId&&page===11)setPage(13,11);return;
   }
   const m=await memories();
   showToast('camera-loading','準備緊相機…');
   try{await m.readyForCapture(clip,finaleUrl||m.defaultClip)}
   catch{if(id===askId){showToast('camera-assets','素材未準備好，撳一下再試。');$('retry').hidden=false}return}
   if(id!==askId||page!==11||document.hidden)return;
   const stream=await frontCamera();
   if(!stream){if(id===askId){showToast('camera-front','呢部裝置未能開啟前置鏡頭。');$('retry').hidden=false}return}
   if(id!==askId||page!==11||document.hidden){stream.getTracks().forEach(t=>t.stop());return}
   live=stream;cam.srcObject=stream;await cam.play();if(id!==askId)return;
   controller?.cameraFeed(cam);
   if(mode==='retake')$('shutter').hidden=false;
   else cutTimer=setTimeout(()=>{if(id===askId&&page===11&&!cam.paused)takePicture()},1650);
 }catch{if(id===askId&&!guest)cameraRetry()}finally{if(id===askId)waiting=false}
}
function canAdvance(){
 return page>=0&&page<=10&&page!==2&&showing&&!busy&&!waiting&&!drawer.open&&!!controller?.entryComplete();
}
function syncAdvance(){
 const disabled=!canAdvance();
 if($('advance').disabled!==disabled){$('advance').disabled=disabled;$('cameraCue').disabled=disabled}
}
function advance(){if(!canAdvance())return;if(page===10){if(!guest)memories().then(m=>m.primeAudio(clip));afterTextExit(cameraEntry);return}if(page>=0&&page<10&&page!==2)navigate(page+1)}
function previous(){if(busy)return;if(page===14||page===15){libraryBack();return}if(page===12&&pendingShot){if(latest)setPage(13,12);else{mode='first';setPage(10,12)}return}if(page===13){mode=guest?'guest':'replay';afterTextExit(()=>setPage(10,13));return}if(page===11){if(mode==='retake'&&latest){setPage(13,11);return}if(!guest&&!latest)mode='first';setPage(10,11);return}if(page>0&&page<=10&&canAdvance())navigate(page-1)}
$('leaveRetake').onclick=previous;
$('cameraCue').onclick=advance;$('advance').onclick=advance;$('retry').onclick=cameraEntry;$('shutter').onclick=takePicture;
$('restart').onclick=()=>{if(busy)return;mode=guest?'guest':'replay';afterTextExit(()=>setPage(0,13))};
$('retake').onclick=()=>{if(guest||busy)return;mode='retake';memories().then(m=>m.primeAudio(clip));afterTextExit(()=>{controller?.printPhoto(null);cameraEntry()})};
$('share').onclick=async()=>{
 if(guest||page!==13||!latest)return;
 const id=latest.id,stamp=epoch;
 if(shareFile?.memoryId!==id){
  if(shareJob?.id===id)return;
  const job={id},input={photo:latest.photo,photos:{...photos},songs:{...songs}};
  shareJob=job;updateShareButton();
  try{
   const {shareReplay}=await import('./share-replay.js?v=9.2');
   const file=await shareReplay(input);
   if(shareJob!==job||latest?.id!==id)return;
   shareFile=file;shareFile.memoryId=id;
  }catch(error){
   console.warn('重溫檔準備失敗',error);
   if(shareJob===job&&page===13&&epoch===stamp)showToast('share-prepare','未能整好分享檔，撳「分享」再試。');
   return;
  }finally{
   if(shareJob===job)shareJob=null;
   if(page===13)updateShareButton();
  }
  if(page!==13||epoch!==stamp)return;
  // Safari needs a fresh tap if the file took longer than a user gesture lasts.
  if(navigator.userActivation&&!navigator.userActivation.isActive){
   $('share').textContent='分享重溫檔';return;
  }
 }
 try{
  if(navigator.canShare?.({files:[shareFile]})){
   await navigator.share({files:[shareFile],title:'百德新街二周目'});
  }else{
   const url=URL.createObjectURL(shareFile),a=document.createElement('a');
   a.href=url;a.download=shareFile.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
   showToast('share-exported','已匯出重溫檔。');
  }
 }catch(error){if(error.name!=='AbortError')showToast('share-failed','分享檔已整好，撳「分享」再試。')}
};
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
 if(drawer.open||page>=11||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;
 if(document.documentElement.scrollHeight>innerHeight+3)return;
 const now=performance.now();if(now-wheelEnd>220){wheelSum=0;wheelUsed=false}wheelEnd=now;
 wheelSum+=event.deltaY*(event.deltaMode===1?16:1);
 if(!wheelUsed&&Math.abs(wheelSum)>55){wheelUsed=true;if(wheelSum>0)advance();else previous()}
},{passive:true});
document.addEventListener('keydown',e=>{if(drawer.open||e.repeat)return;if(page>=14 && (e.key==='Escape'||e.key==='ArrowLeft')){e.preventDefault();libraryBack();return}if(e.target.closest('button,input,video'))return;if(['ArrowRight','ArrowDown',' '].includes(e.key)){e.preventDefault();advance()}if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();previous()}});
$('menu').onclick=()=>{if(busy)return;audio.pause();if(page===11&&!guest&&mode!=='replay')cameraRetry();drawer.showModal()};$('close').onclick=()=>drawer.close();drawer.addEventListener('close',()=>{prevTime=performance.now();if(audio.getAttribute('src'))audio.play().catch(()=>{})});
[[0,'封面'],[1,'打開唱片盒'],...story.tracks.map(t=>[t.track+2,'0'+t.track+'　'+t.title]),[8,pages[8].title],[9,pages[9].title],[10,'06　炫彩記憶球']].forEach(([n,title])=>{const b=document.createElement('button');b.textContent=title;b.onclick=()=>{drawer.close();if(n!==page)navigate(n)};$('entries').append(b)});
$('files').onchange=e=>{
 if(guest)return;let matched=0;for(const f of e.target.files){const match=f.name.match(/^0?([1-6])\.[^.]+$/);if(!match)continue;const n=Number(match[1]);let target;
 if(n===6&&f.type.startsWith('video/')){if(finaleUrl)URL.revokeObjectURL(finaleUrl);finaleUrl=URL.createObjectURL(f)}
 else{if(n>5)continue;if(f.type.startsWith('audio/'))target=songs;else if(f.type.startsWith('image/'))target=photos;else continue;
 if(target[n])URL.revokeObjectURL(target[n]);target[n]=URL.createObjectURL(f);if(target===photos)controller?.photo(n,target[n])}
 matched++}if(matched){shareFile=null;shareJob=null}e.target.value='';showToast(matched?'import-ready':'import-failed',matched?'已載入 '+matched+' 個素材。':'請檢查素材檔名。');if(page>=0&&page<=10){setPage(page);audio.pause()}
};
function tilt(x,y,direct=false){
 if(controller){controller.aim(x,y,direct);return}
 if(!reduced){stage.style.setProperty('--yaw',Math.max(-1,Math.min(1,x))*5+'deg');stage.style.setProperty('--pitch',Math.max(-1,Math.min(1,y))*4+'deg')}
}
mountTilt($('sensor'),showToast,tilt);
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')tilt(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)});
document.addEventListener('visibilitychange',()=>{
 showing=!document.hidden;prevTime=performance.now();
 if(!showing){
   audio.pause();if(page!==12)clip.pause();
   if(page===11){
     if(guest||mode==='replay'){askId++;waiting=false;$('player').classList.remove('shutter-close')}
     else cameraRetry();
   }
 }else if(page===11&&(guest||mode==='replay')&&!waiting){cameraEntry()}
 else if(!drawer.open&&audio.getAttribute('src'))audio.play().catch(()=>{});
});
window.addEventListener('pagehide',()=>{captureTask?.abort();proof?.close();stopCamera();audio.pause();clip.pause();if(page===15)endHistory()});
window.addEventListener('pageshow',e=>{if(e.persisted&&page===12){setPage(latest?13:10,12)}else if(e.persisted&&page===15&&activeTake)playHistory(activeTake)});
function burstConfetti(){
 const bounds=$('stageWrap').getBoundingClientRect();
 const photo=controller.imageWindow?.();
 const originX=photo?.width?photo.left+photo.width*.88:bounds.left+bounds.width*.64;
 const originY=photo?.height?photo.top+photo.height*.88:bounds.top+bounds.height*.6;
 const layer=document.createElement('div');layer.className='finale-confetti';layer.setAttribute('aria-hidden','true');
 const colors=['#ff6c58','#ffa03d','#ff87c6','#ab8cff','#77cbff','#fbe38a'];
 const reach=Math.min(innerWidth*.65,innerHeight*.44,325);
 for(let i=0;i<46;i++){
  const piece=document.createElement('i'),ribbon=i%4===0;
  const angle=Math.PI*(1.06+Math.random()*.88),speed=reach*(.57+Math.random()*.55);
  const dx=Math.cos(angle)*speed,dy=Math.sin(angle)*speed,fall=reach*(1.1+Math.random()*.55);
  const spin=(Math.random()-.5)*680,twist=120+Math.random()*420;
  if(ribbon)piece.className='ribbon';
  Object.assign(piece.style,{left:originX+'px',top:originY+'px',width:(ribbon?4:5+Math.random()*5)+'px',height:(ribbon?22+Math.random()*14:6+Math.random()*5)+'px',backgroundColor:colors[i%colors.length]});
  layer.append(piece);
  const frames=[0,.12,.36,.62,.82,1].map(t=>{
   const travel=1-Math.pow(1-t,2.7);
   const x=dx*travel+Math.sin(t*6+i)*t*17,y=dy*travel+fall*t*t;
   return {offset:t,transform:'translate('+x+'px,'+y+'px) rotate('+spin*t+'deg) rotateY('+twist*t+'deg)',opacity:t<.82?1:(1-t)/.18};
  });
  piece.animate(frames,{duration:1350+Math.random()*650,fill:'both'});
 }
 document.body.append(layer);
 Promise.allSettled(layer.getAnimations({subtree:true}).map(animation=>animation.finished)).then(()=>layer.remove());
}
function tick(now){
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
   }else if(page<14&&page!==12)controller?.render(now);
  if(finaleBurstPending&&controller?.entryComplete()){
   finaleBurstPending=false;burstConfetti();
  }
 }
 syncAdvance();requestAnimationFrame(tick)
}
const query=new URLSearchParams(location.search);
const start=guest?0:query.get('scene')==='memory'?9:query.get('scene')==='06'?10:0;
setPage(start);if(!guest&&location.hash.startsWith('#/gallery'))loadHistory().then(restoreLibrary);mountFlowField();requestAnimationFrame(tick);
await document.fonts.load('800 18px "Recap Latin"','TRACK 06').catch(()=>{});
try{const {gallery}=await import('./display.js?v=9.0');controller=gallery(stage);controller.setPage(page);Object.entries(photos).forEach(([n,url])=>controller.photo(Number(n),url));document.body.classList.add('live-model');$('fallback').hidden=true}
catch(error){console.info('使用三維模型定格預覽',error.message);const {flatGallery}=await import('./still-display.js?v=9.0');
 controller=flatGallery(stage);controller.setPage(page);Object.entries(photos).forEach(([n,url])=>controller.photo(Number(n),url));$('fallback').hidden=true}
