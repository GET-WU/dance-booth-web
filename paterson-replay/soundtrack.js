// Keep two streaming decoders for the entire album. GainNodes provide continuous
// volume control on phones where HTMLMediaElement.volume is read-only.
export const albumMusic = Object.fromEntries(['opening','01','02','03','04','05','ending']
 .map((name,i)=>[i,'music/'+name+'.m4a']));

export function sceneSong(page,mode){
 if(page<=2)return 0;
 if(page<=7)return page-2;
 if(page<=10||page===11&&mode!=='retake')return 5;
 if(page===13||page===14)return 6;
 return null;
}

export function createSoundtrack(){
 const Context=window.AudioContext||window.webkitAudioContext;
 const context=Context?new Context():null;
 const channels=Array.from({length:2},()=>{
  const audio=new Audio();audio.loop=true;audio.playsInline=true;
  const gain=context?.createGain();
  if(gain){
   gain.gain.value=0;
   context.createMediaElementSource(audio).connect(gain).connect(context.destination);
  }else audio.volume=0;
  return {audio,gain,url:null,level:0};
 });
 let target=null,paused=document.hidden,ramp=null,nextURL=null,frame=0;
 function volume(channel,value,schedule=true){
  channel.level=value;
  if(!channel.gain)channel.audio.volume=value;
  else if(schedule){
   channel.gain.gain.cancelScheduledValues(context.currentTime);
   channel.gain.gain.setValueAtTime(value,context.currentTime);
  }
 }
 function load(channel,url){
  if(channel.url===url)return;
  channel.audio.pause();channel.audio.preload='auto';channel.audio.src=url;channel.url=url;
  channel.audio.load();
 }
 function play(channel){
  if(!paused&&channel.audio.paused)channel.audio.play().catch(()=>{});
 }
 function preload(){
  const idle=channels.find(c=>c!==target&&c.level===0);
  if(idle&&nextURL&&target?.url!==nextURL)load(idle,nextURL);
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
 function cue(url,ms=0,upcoming=null){
  nextURL=upcoming;
  if((target?.url??null)===url&&(ms||!ramp)){if(!ramp)preload();return}
  cancelAnimationFrame(frame);
  target=url?(channels.find(c=>c.url===url)||channels.reduce((a,b)=>a.level<=b.level?a:b)):null;
  if(target){
   if(target.url!==url){volume(target,0);load(target,url)}
   // Start a fresh side at its beginning, including a previously preloaded side.
   if(target.level===0&&target.audio.readyState)target.audio.currentTime=0;
   play(target);
  }
  const now=performance.now();
  ramp={from:channels.map(c=>c.level),start:now,duration:Math.max(ms,1)};
  for(const c of channels)if(c.gain&&ms){
   volume(c,c.level);
   c.gain.gain.linearRampToValueAtTime(c===target?1:0,context.currentTime+ms/1000);
  }
  preload();
  update(ms?now:now+1);
 }
 function unlock(){
  if(paused)return;
  if(context?.state!=='running')context?.resume().catch(()=>{});
  // Allow both persistent media elements under the same Safari user gesture.
  for(const c of channels)if(c.url){
   if(c===target||c.level>0)play(c);
   else if(c.audio.paused)c.audio.play().then(()=>{
    if(c!==target&&!c.level){c.audio.pause();c.audio.currentTime=0}
   }).catch(()=>{});
  }
 }
 function setPaused(value){
  paused=value;
  if(value){for(const c of channels)c.audio.pause()}
  else unlock();
 }
 for(const type of ['touchend','click','keydown'])
  document.addEventListener(type,unlock,{capture:true,passive:true});
 return {cue,setPaused};
}
