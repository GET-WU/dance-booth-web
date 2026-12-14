// A short mono foley clip, built once. The shutter and rollers share the
// resonances of the same camera body. No fetch or second audio session.
const rate=24000,turn=2*Math.PI;
let shutter;
function makeShutter(context){
 const clip=context.createBuffer(1,Math.round(.92*rate),rate);
 const pcm=clip.getChannelData(0);
 let seed=97531;
 function noise(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/2147483648-1;
 }
 // Impact, blade return, roller engagement, then the paper clearing the latch.
 function tap(at,power,pitch){
  const first=Math.round(at*rate);
  let grain=0;
  for(let i=0;i<rate*.088;i++){
   const t=i/rate,phase=t*turn*pitch;
   grain+=.72*(noise()-grain);
   pcm[first+i]+=power*(grain*Math.exp(-t*420)+
    (.37*Math.sin(phase*413)+.26*Math.sin(phase*936))*Math.exp(-t*144)+
    .18*Math.sin(phase*2210)*Math.exp(-t*300));
  }
 }
 tap(0,.54,1.34);tap(.009,1,1.07);tap(.026,.27,1.5);
 tap(.069,.85,.78);tap(.073,.52,1.17);tap(.093,.23,.86);
 tap(.151,.43,.73);tap(.747,.50,.79);tap(.766,.27,1.25);
 let phase=0,low=0,mid=0,wobble=0;
 for(let i=0;i<pcm.length;i++){
  const t=i/rate-.127;
  if(t<0||t>.68)continue;
  const speed=Math.min(1,t/.068,(.68-t)/.083);
  wobble+=.008*(noise()-wobble);
  phase+=turn*87/rate*(.55+.45*speed+.026*Math.sin(t*44)+.14*wobble);
  // The motor labours slightly against the stock. Each tooth lifts the
  // paper briefly, modulating the friction rather than beeping in time.
  const grain=noise();
  low+=.079*(grain-low);
  mid+=.31*(grain-mid);
  const teeth=.5+.5*Math.sin(phase*7+.48*Math.sin(phase));
  const rub=(mid-low)*(.055+.105*teeth*teeth)+.011*(grain-mid);
  const gears=.031*Math.sin(phase*2)+.033*Math.sin(phase*4)+.020*Math.sin(phase*7+.48*Math.sin(phase));
  pcm[i]+=speed*(gears+rub*(1+.32*Math.sin(t*29)+wobble*1.4));
 }
 // Soft, closely spaced reflections keep the snap audible on small speakers.
 for(let i=pcm.length-1;i>=0;i--){
  const x=pcm[i]+.15*(pcm[i-197]||0)-.09*(pcm[i-379]||0);
  pcm[i]=.79*x/(.79+Math.abs(x)*.62);
 }
 return clip;
}
export function playShutter(context){
 if(context?.state!=='running')return;
 try{
  shutter??=makeShutter(context);
  const source=context.createBufferSource();
  source.buffer=shutter;
  source.connect(context.destination);
  source.onended=()=>source.disconnect();
  source.start();
 }catch{/* A lost audio session must never interrupt capture. */}
}
