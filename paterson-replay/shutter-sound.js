// "Polaroid Camera Shutter" by StevenMyat_ (CC0 1.0).
// https://freesound.org/people/StevenMyat_/sounds/676387/
// Trimmed the pause and balanced the motor relative to the shutter.
let recording;
export function loadShutter(context){
 if(!context)return;
 return recording??=fetch('music/instant.m4a',{cache:'force-cache'}).then(res=>{
  if(!res.ok)throw Error('快門聲未能載入');
  return res.arrayBuffer();
 }).then(bytes=>context.decodeAudioData(bytes)).catch(error=>{recording=null;throw error});
}
export function playShutter(context){
 if(context.state!=='running')return;
 const time=context.currentTime;
 loadShutter(context)?.then(buffer=>{
  if(!buffer||context.state!=='running'||context.currentTime-time>.15)return;
  const src=context.createBufferSource();
  src.buffer=buffer;src.connect(context.destination);
  src.onended=()=>src.disconnect();
  src.start();
 }).catch(()=>{});
}
