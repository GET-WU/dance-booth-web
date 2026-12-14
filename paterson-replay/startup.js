// The movie must be locally seekable before capture, but neither it nor the
// segmentation model should delay the cover. Keep successes across retries.
let movieReady=false;
async function bufferMovie(memories,report){
 if(movieReady){report(1);return}
 const response=await fetch(memories.defaultClip,{cache:'force-cache',priority:'low'});
 if(!response.ok||response.status===206)throw Error('影片載入中斷');
 const total=Number(response.headers.get('Content-Length'));
 const parts=[];
 if(response.body){
  const reader=response.body.getReader();
  let count=0;
  try{
   for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    parts.push(value);count+=value.byteLength;
    if(total)report(Math.min(.99,count/total));
   }
  }finally{reader.releaseLock()}
 }else parts.push(await response.blob());
 const movie=new Blob(parts,{type:'video/mp4'});
 if(!movie.size)throw Error('影片係空嘅');
 memories.setPreparedClip(URL.createObjectURL(movie));movieReady=true;report(1);
}
export async function prepareCameraAssets(memories,progress){
 let movie=0,model=0,last=-1;
 function update(){
  const percent=Math.min(99,Math.floor(movie*37+model*63));
  if(percent!==last){last=percent;progress(percent)}
 }
 const results=await Promise.allSettled([
  bufferMovie(memories,value=>{movie=value;update()}),
  memories.preparePortrait(value=>{model=value;update()})
 ]);
 for(const r of results)if(r.status==='rejected')throw r.reason;
 return memories;
}
