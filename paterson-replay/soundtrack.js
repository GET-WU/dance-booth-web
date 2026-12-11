// Keep two streaming decoders for the entire album. GainNodes provide continuous
// volume control on phones where HTMLMediaElement.volume is read-only.
export const albumMusic = Object.fromEntries(['opening','01','02','03','04','05','ending']
 .map((name,i)=>[i,'music/'+name+'.m4a?v=10.1']));

export function sceneSong(page,mode){
 if(page<=2)return 0;
 if(page<=7)return page-2;
 if(page<=10||page===11&&mode!=='retake')return 5;
 if(page===13||page===14)return 6;
 return null;
}

// Ask for the upcoming header even while both media elements are still audible.
function prepareStarts(){
 if(window.PATERSON_SHARED||location.protocol==='file:')return ()=>{};
 const sw=navigator.serviceWorker;
 const urls=new Set(Object.values(albumMusic));
 let registration,wanted;
 function send(){
  if(wanted&&registration?.active)registration.active.postMessage({warm:new URL(wanted,location.href).href});
 }
 if(sw){
  sw.register('./music-start-worker.js').then(async reg=>{
   registration=reg;await sw.ready;send();
  }).catch(()=>{});
  sw.addEventListener('controllerchange',send);
 }
 return url=>{if(url!==wanted&&urls.has(url)){wanted=url;send()}};
}

export function createSoundtrack(onState=()=>{}){
 const warm=prepareStarts();
 const Context=window.AudioContext||window.webkitAudioContext;
 const context=Context?new Context():null;
 const channels=Array.from({length:2},()=>{
  const audio=new Audio();audio.loop=true;audio.playsInline=true;
  const gain=context?.createGain();
  if(gain){
   gain.gain.value=0;
   context.createMediaElementSource(audio).connect(gain).connect(context.destination);
  }else audio.volume=0;
  return {audio,gain,url:null,level:0,played:false};
 });
 let target=null,paused=document.hidden,ramp=null,nextURL=null,frame=0,sequence=0,release=null,notice=0;
 function volume(channel,value,schedule=true){
  channel.level=value;
  if(!channel.gain)channel.audio.volume=value;
  else if(schedule){
   channel.gain.gain.cancelScheduledValues(context.currentTime);
   channel.gain.gain.setValueAtTime(value,context.currentTime);
  }
 }
 function load(channel,url,preload='auto'){
  if(channel.url===url)return;
  channel.audio.pause();channel.audio.preload=preload;channel.audio.src=url;channel.url=url;
  channel.audio.load();
 }
 function resumeContext(){
  if(context&&context.state!=='running')context.resume().catch(()=>{});
 }
 function feedback(){
  if(target&&!paused&&context&&context.state!=='running')onState('blocked');
  else if(target&&!target.audio.paused&&target.audio.readyState>=2)onState('');
 }
 context?.addEventListener('statechange',feedback);
 function finish(){
  release?.();release=null;
 }
 async function start(channel,seq,previous){
  try{
   await channel.audio.play();
   if(seq!==sequence||channel!==target)return;
   channel.played=true;clearTimeout(notice);onState('');feedback();finish();
  }catch(error){
   if(seq!==sequence||channel!==target||paused)return;
   // WebKit can grant autoplay to a particular element. Reuse that element
   // for an automatic scene change if the other decoder lacks permission.
   if(error.name==='NotAllowedError'&&previous?.played){
    const url=channel.url;volume(channel,0);channel.audio.pause();
    target=previous;load(previous,url);volume(previous,1);
    return start(previous,seq,null);
   }
   if(error.name==='AbortError')return;
   clearTimeout(notice);onState(error.name==='NotAllowedError'?'blocked':'failed');
   // A browser policy block is recoverable with the visible sound button.
   // A network failure keeps this transition pending until a retry plays.
   if(error.name==='NotAllowedError')finish();
  }
 }
 function preload(){
  const idle=channels.find(c=>c!==target&&c.level===0);
  if(idle&&nextURL&&target?.url!==nextURL){
   const cachedStarts=!window.PATERSON_SHARED&&navigator.serviceWorker?.controller?.scriptURL.endsWith('/music-start-worker.js');
   load(idle,nextURL,cachedStarts?'metadata':'auto');
  }
 }
 function update(now){
  if(!ramp)return;
  const t=Math.min(1,Math.max(0,(now-ramp.start)/ramp.duration));
  channels.forEach((c,i)=>volume(c,ramp.from[i]+((c===target?1:0)-ramp.from[i])*t,t===1));
  if(t<1){frame=requestAnimationFrame(update);return}
  ramp=null;
  for(const c of channels)if(c!==target)c.audio.pause();
  preload();
 }
 function fade(ms){
  const now=performance.now();
  ramp={from:channels.map(c=>c.level),start:now,duration:Math.max(ms,1)};
  for(const c of channels)if(c.gain&&ms){
   volume(c,c.level);
   c.gain.gain.linearRampToValueAtTime(c===target?1:0,context.currentTime+ms/1000);
  }
  update(ms?now:now+1);
 }
 function cue(url,ms=0,upcoming=null){
  nextURL=upcoming;warm(upcoming);
  if((target?.url??null)===url){
   if(!url&&!ms&&ramp){cancelAnimationFrame(frame);fade(0)}
   if(!ramp)preload();
   return;
  }
  finish();
  const ready=new Promise(resolve=>{release=resolve});
  const seq=++sequence,previous=target;
  clearTimeout(notice);onState('');
  cancelAnimationFrame(frame);ramp=null;
  for(const c of channels)volume(c,c.level);
  target=url?(channels.find(c=>c.url===url)||channels.reduce((a,b)=>a.level<=b.level?a:b)):null;
  if(target){
   if(target.url!==url){volume(target,0);load(target,url)}
   target.audio.preload='auto';
   if(target.audio.readyState&&target.audio.currentTime>0)target.audio.currentTime=0;
   resumeContext();
   notice=setTimeout(()=>{if(seq===sequence)onState(context?.state==='suspended'?'blocked':'loading')},650);
   if(paused)finish();else start(target,seq,previous);
  }else finish();
  // The outgoing channel always finishes its own fade, even if decoding stalls.
  fade(ms);preload();return ready;
 }
 function unlock(){
  if(paused||!target)return;
  resumeContext();
  if(target.audio.paused){
   if(target.audio.error)target.audio.load();
   start(target,sequence,null);
  }
 }
 function retry(){
  if(!target||paused)return;
  if(target.audio.error||target.audio.readyState<2){target.audio.load();resumeContext();start(target,sequence,null)}
  else unlock();
 }
 function setPaused(value){
  if(paused===value)return;
  paused=value;
  if(value){finish();for(const c of channels)c.audio.pause()}
  else unlock();
 }
 for(const type of ['touchend','click','keydown'])
  document.addEventListener(type,unlock,{capture:true,passive:true});
 return {cue,setPaused,retry};
}
