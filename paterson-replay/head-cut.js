import {cachedFile} from './asset-cache.js?v=11.5';
import {FilesetResolver, ImageSegmenter} from './vendor/vision/vision_bundle.mjs';
function surface(w, h) {
  if(typeof document==='undefined')return new OffscreenCanvas(w,h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Isolate one connected head so that hair or skin from a bystander stays out.
function selectHead(labels, w, h) {
  const visited = new Uint8Array(labels.length);
  const queue = new Int32Array(labels.length);
  let selected, score = 0;
  function enqueue(i, tail) {
    if (visited[i] || (labels[i] !== 1 && labels[i] !== 3)) return tail;
    visited[i] = 1; queue[tail] = i;
    return tail + 1;
  }
  for (let i = 0; i < labels.length; i++) {
    let end = enqueue(i, 0);
    if (!end) continue;
    let faces = 0, left = w, right = 0, top = h, bottom = 0;
    for (let start = 0; start < end; start++) {
      const pos = queue[start], x = pos % w, y = Math.floor(pos / w);
      if (labels[pos] === 3) faces++;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      if (x > 0) end = enqueue(pos - 1, end);
      if (x + 1 < w) end = enqueue(pos + 1, end);
      if (y > 0) end = enqueue(pos - w, end);
      if (y + 1 < h) end = enqueue(pos + w, end);
    }
    const centerDistance = Math.abs((left + right) / w - 1);
    const rank = faces / (1 + centerDistance);
    if (faces > w * h * 0.002 && rank > score) {
      score = rank; selected = {indices: queue.slice(0, end), left, right, top, bottom};
    }
  }
  if (!selected) throw Error('未睇清你個樣，望住鏡頭再影一次。');
  return selected;
}

// The gzip stream starts with the original byte count, then four byte lanes.
 // Restore the existing model directly into its final buffer while inflating it.
async function unpackModel(stream){
 const reader=stream.pipeThrough(new DecompressionStream('gzip')).getReader();
 const header=new Uint8Array(4);
 let headerBytes=0,model,lane=0,index=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   let i=0;
   if(!model){
    const count=Math.min(4-headerBytes,value.length);
    header.set(value.subarray(0,count),headerBytes);headerBytes+=count;i=count;
    if(headerBytes<4)continue;
    const length=new DataView(header.buffer).getUint32(0,true);
    if(!length||length>32*1024*1024)throw Error('模型資料長度有誤。');
    model=new Uint8Array(length);
   }
   for(;i<value.length;i++){
    if(lane>=4)throw Error('模型資料過長。');
    model[index]=value[i];index+=4;
    if(index>=model.length)index=++lane;
   }
  }
 }finally{reader.releaseLock()}
 if(lane!==4)throw Error('模型資料未載入完整。');
 return model;
}
async function modelBytes(report){
 const compact=typeof DecompressionStream==='function'&&typeof TransformStream==='function';
 // Only static model weights enter this cache. Photos never pass through it.
 const path=compact?'./vendor/vision/head-planes.bin?v=11.5':'./vendor/vision/head.tflite';
 const url=new URL(path,import.meta.url);
 const cached=await cachedFile(url);
 if(cached){
  try{return await decodeWeights(new Response(cached),compact,report)}
  catch{} // Re-fetch and replace a damaged entry.
 }
 const response=await fetch(url,{cache:'force-cache'});
 if(!response.ok||response.status===206)throw Error('未能載入顯影工具。');
 const chunks=[];
 const bytes=await decodeWeights(response,compact,report,chunks);
 if(chunks.length)await cachedFile(url,await new Blob(chunks).arrayBuffer());
 return bytes;
}
async function decodeWeights(response,compact,report,chunks){
 const total=Number(response.headers.get('content-length'));
 let stream=response.body;
 if(stream&&typeof TransformStream==='function'){
  let received=0,reported=0;
  stream=stream.pipeThrough(new TransformStream({transform(chunk,controller){
   chunks?.push(chunk);received+=chunk.byteLength;controller.enqueue(chunk);
   if(total&&received-reported>=262144){report(.78*Math.min(1,received/total));reported=received}
  }}));
 }
 const data=compact?await unpackModel(stream):new Uint8Array(await (stream?new Response(stream):response).arrayBuffer());
 report(.78);return data;
}

// Fetch the selected SIMD or scalar runtime alongside the model, not after it.
// Save the validated public runtime only after the segmenter starts successfully.
async function runtimeFiles(){
 const files=await FilesetResolver.forVisionTasks(new URL('./vendor/vision/wasm',import.meta.url).href);
 const url=files.wasmBinaryPath;
 const cached=await cachedFile(url);
 if(cached)return {files,url,binary:cached,cached:true};
 const response=await fetch(url,{cache:'force-cache'});
 if(!response.ok)throw Error('未能載入顯影工具。');
 return {files,url,binary:await response.arrayBuffer(),cached:false};
}
async function createSegmenter(report) {
  let weights=0,runtime=0;
  const update=()=>report(weights*.65+runtime*.27);
  const [engine,bytes]=await Promise.all([
   runtimeFiles().then(value=>{runtime=1;update();return value}),
   modelBytes(value=>{weights=value/.78;update()})
  ]);
  const blob=URL.createObjectURL(new Blob([engine.binary],{type:'application/wasm'}));
  const options={baseOptions:{modelAssetBuffer:bytes},runningMode:'IMAGE',
   outputCategoryMask:true,outputConfidenceMasks:false};
  let model;
  try{
   model=await ImageSegmenter.createFromOptions({...engine.files,wasmBinaryPath:blob},options);
   if(!engine.cached)await cachedFile(engine.url,engine.binary);
  }catch{
   // Preserve the native loader on engines that disallow WASM via blob URLs.
   model=await ImageSegmenter.createFromOptions(engine.files,options);
  }finally{URL.revokeObjectURL(blob)}
  // Initialise the inference graph before the shutter, including the first invocation.
  try{report(.92);model.segment(surface(256,256),()=>{});report(1);return model}catch(error){model.close();throw error}
}

let ready;
export function warmHead(report=()=>{}){
  return ready ||= createSegmenter(report).catch(error=>{ready=null;throw error});
}

export async function cutHead(photo){
  const model=await warmHead();
  const input=surface(256,256);
  input.getContext('2d').drawImage(photo,0,0,256,256);
  let head;
  model.segment(input, result => {
    const mask = result.categoryMask, w = mask.width, h = mask.height;
    const {indices, left, right, top, bottom} = selectHead(mask.getAsUint8Array(), w, h);
    const alpha = surface(w, h), ctx = alpha.getContext('2d');
    const pixels = ctx.createImageData(w, h);
    for (const i of indices) pixels.data[i * 4 + 3] = 255;
    ctx.putImageData(pixels, 0, 0);
    const sx = photo.width / w, sy = photo.height / h;
    head = surface(Math.ceil((right - left + 1) * sx), Math.ceil((bottom - top + 1) * sy));
    const out = head.getContext('2d');
    out.drawImage(photo, -left * sx, -top * sy);
    out.globalCompositeOperation = 'destination-in';
    out.drawImage(alpha, -left * sx, -top * sy, photo.width, photo.height);
  });
  return head;
}

export function releaseHead(){
 const current=ready;ready=null;current?.then(model=>model.close(),()=>{});
}
