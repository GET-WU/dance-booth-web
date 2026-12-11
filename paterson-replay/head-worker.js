// The bundled WASM loader uses importScripts, so the worker itself is classic.
const engine=import('./head-cut.js?v=10.1');
self.onmessage=async ({data:{id,image}})=>{
 try{
  const model=await engine;
  if(!image){await model.warmHead(progress=>self.postMessage({progress}));self.postMessage({id});return}
  const head=await model.cutHead(image);
  const bitmap=head.transferToImageBitmap();
  self.postMessage({id,bitmap},[bitmap]);
 }catch(error){self.postMessage({id,error:error.message})}
 finally{image?.close()}
};
