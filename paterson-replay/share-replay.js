// Only the thumbnail travels with the link. Never put it in a server request,
// and never interpret a missing/damaged fragment as permission to record.
const marker='#print-';
export function readReplay(){
 const url=new URL(location.href);
 if(!url.searchParams.has('replay')&&!url.hash.startsWith(marker))return null;
 const fallback={photo:'art/still-0.webp?v=11.2'};
 const match=/^#print-([wj])([a-z0-9]{1,4})-([a-zA-Z0-9_-]{40,4000})$/.exec(url.hash);
 if(!match||parseInt(match[2],36)!==match[3].length)return fallback;
 const raw=match[3].replace(/-/g,'+').replace(/_/g,'/');
 const mime=match[1]==='w'?'webp':'jpeg';
 if(!raw.startsWith(mime==='webp'?'UklGR':'/9j/'))return fallback;
 return {photo:'data:image/'+mime+';base64,'+raw.padEnd(Math.ceil(raw.length/4)*4,'=')};
}

export async function replayURL(photo){
 const image=new Image();
 image.src=photo;
 await image.decode();
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const url=new URL('./',location.href);
 url.search='?replay=1';
 // Some mobile encoders silently return PNG when WebP is unsupported.
 // Keep the entire URL within a chat-friendly budget, including its origin.
 let format='image/webp';
 for(const [size,q] of [[224,.7],[180,.58],[152,.48],[128,.4],[96,.32],[72,.25],[48,.21]]){
  canvas.width=canvas.height=size;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,0,0,size,size);
  let data=canvas.toDataURL(format,q);
  if(!data.startsWith('data:'+format+';')){
   format='image/jpeg';
   data=canvas.toDataURL(format,q);
  }
  const payload=data.split(',')[1].replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  url.hash=marker+(format==='image/webp'?'w':'j')+payload.length.toString(36)+'-'+payload;
  if(url.href.length<=3850)return url.href;
 }
 throw Error('未能縮細相片');
}
