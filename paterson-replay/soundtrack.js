// Encoded bytes for resumable downloads and exact source lengths at 32 kHz.
// AAC packets are padded to whole frames. Never loop the encoder's padding.
export const albumMusic=[
 ['opening',225395,593120,6144],['01',321410,844640],['02',371528,1034133],
 ['03',191862,520800],['04',299792,796693],['05',563268,1574880],
 ['ending',749998,2115200]
].map(([name,bytes,frames,lead=0])=>({url:'music/'+name+'.m4a?v=11.6',bytes,frames,lead}));

export function sceneSong(page,mode){
 if(page<2)return 0;
 if(page===2)return null;
 if(page<=7)return page-2;
 if(page<=10||page===11&&mode!=='retake')return 5;
 if(page===13||page===14)return 6;
 return null;
}

// Wind the opening backwards under a rising reel whine, then brake at the last date.
// Read the decoded track in place without changing the music used on the cover.
function rewindSound(context,opening){
 const rate=context.sampleRate,buffer=context.createBuffer(1,Math.round(1.8*rate),rate);
 const out=buffer.getChannelData(0),tape=opening.getChannelData(0);
 let cursor=Math.floor(12*rate),phase=0;
 for(let i=0;i<out.length;i++){
  const t=i/out.length;
  const speed=Math.min(1,.24+t*9,.18+(1-t)*6)*(.84+.16*t);
  const next=cursor-(1+6*speed),end=Math.floor(next);
  let sum=0;
  for(let j=Math.floor(cursor);j>end;j--)sum+=tape[j];
  const reverse=sum/(Math.floor(cursor)-end);
  cursor=next;
  phase+=2*Math.PI*(95+225*speed)/rate;
  const motor=.055*Math.sin(phase)+.032*Math.sin(phase*3+.5*Math.sin(phase/10));
  out[i]=Math.min(1,t*42,(1-t)*16)*(motor+.48*reverse);
 }
 return buffer;
}

export function createSoundtrack(onState=()=>{}){
 const Context=window.AudioContext||window.webkitAudioContext;
 let context;
 try{context=new Context({sampleRate:32000})}catch{context=new Context()}
 const playing=new Set();
 let target=null,paused=document.hidden;
 function feedback(){
  onState(target&&!paused&&context.state!=='running'?'blocked':'');
 }
 function unlock(){
  if(!paused&&context.state!=='running')context.resume().catch(feedback);
 }
 context.addEventListener('statechange',feedback);
 for(const type of ['pointerup','touchend','click','keydown'])
  document.addEventListener(type,unlock,{capture:true,passive:true});
 async function prepareTrack(blob,frames,lead=0){
  const buffer=await context.decodeAudioData(await blob.arrayBuffer());
  const end=Math.min(buffer.length,Math.round(frames*buffer.sampleRate/32000));
  const start=Math.round(lead*buffer.sampleRate/32000);
  const overlap=Math.min(Math.round(1.2*buffer.sampleRate),Math.floor((end-start)/2));
  // Mix the next pass into the tail once, on the sample clock. The first
  // pass still starts at zero; every wrap resumes just after the mixed intro.
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  for(let j=0;j<overlap;j++){
   const angle=Math.PI*.5*j/(overlap-1);
   const out=Math.cos(angle),into=Math.sin(angle);
   const tail=end-overlap+j;
   for(const data of channels){
    data[tail]=data[tail]*out+data[start+j]*into;
   }
  }
  return {buffer,start:(start+overlap)/buffer.sampleRate,end:end/buffer.sampleRate};
 }
 function cue(track,ms=0){
  if((target?.track??null)===track&&(track||ms))return;
  const now=context.currentTime,finish=now+ms/1000;
  for(const deck of playing){
   if(deck!==target&&ms)continue;
   const volume=deck.gain.gain,current=volume.value;
   volume.cancelScheduledValues(now);
   volume.setValueAtTime(current,now);
   volume.linearRampToValueAtTime(0,finish);
   deck.node.stop(finish);
  }
  target=null;
  if(track){
   unlock();
   const node=context.createBufferSource(),gain=context.createGain();
   node.buffer=track.buffer;node.loop=true;node.loopStart=track.start;node.loopEnd=track.end;
   node.connect(gain).connect(context.destination);
   gain.gain.setValueAtTime(ms?0:1,now);
   gain.gain.linearRampToValueAtTime(1,finish);
   const deck={track,node,gain};
   playing.add(deck);target=deck;
   node.onended=()=>{playing.delete(deck);node.disconnect();gain.disconnect()};
   node.start(now);
  }
  feedback();
 }
 let rewindBuffer,rewindNode;
 function stopRewind(){
  if(!rewindNode)return;
  rewindNode.stop();rewindNode=null;
 }
 function rewind(opening,ms,progress){
  if(progress>=1){stopRewind();return}
  if(rewindNode||paused||context.state!=='running')return;
  rewindBuffer??=rewindSound(context,opening.buffer);
  rewindNode=context.createBufferSource();
  rewindNode.buffer=rewindBuffer;
  rewindNode.playbackRate.value=rewindBuffer.duration*1000/ms;
  rewindNode.connect(context.destination);
  rewindNode.start(0,rewindBuffer.duration*progress);
 }
 function setPaused(value){
  if(paused===value)return;
  paused=value;
  if(value)context.suspend().catch(()=>{});else unlock();
 }
 function effect(play){
  if(!paused&&context.state==='running')play(context);
 }
 return {context,prepareTrack,cue,rewind,stopRewind,setPaused,effect,prepareEffect:load=>load(context)};
}
