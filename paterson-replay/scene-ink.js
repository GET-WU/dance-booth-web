// Sample the actual fluid behind each block once per beat. Sampling immediately
// after draw also works with WebGL contexts that discard their back buffer.
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const luminance=rgb=>.2126*linear(rgb[0])+.7152*linear(rgb[1])+.0722*linear(rgb[2]);
const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
function hue([r,g,b]){
 const max=Math.max(r,g,b),d=max-Math.min(r,g,b);
 if(d<.015)return 0;
 const sector=max===r?(g-b)/d:max===g?2+(b-r)/d:4+(r-g)/d;
 return (sector*60+360)%360;
}
function ink(h,s,l){
 const f=n=>{const k=(n+h/30)%12;return l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1))};
 return [f(0),f(8),f(4)];
}
const css=rgb=>'rgb('+rgb.map(v=>Math.round(255*v)).join(' ')+')';
export function sceneInk(host){
 const swatch=document.createElement('canvas');swatch.width=24;swatch.height=36;
 const ctx=swatch.getContext('2d',{willReadFrequently:true});
 const areas=[...document.querySelectorAll('#copy,.event-poster h1,.event-name,.event-date,.reelWindow,.result-copy,.brand,#serial,.library-body h2')];
 const prior=new WeakMap();
 let last=-Infinity,lastPage=-1;
 return (surface,palette,now,force=false)=>{
  const page=Number(document.body.dataset.page);
  if(!ctx||(!force&&page===lastPage&&now-last<1450))return;
  last=now;lastPage=page;
  ctx.drawImage(surface,0,0,24,36);
  const data=ctx.getImageData(0,0,24,36).data,bounds=surface.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  const strength=Number(/brightness\(([\d.]+)/.exec(getComputedStyle(host).filter)?.[1]||1);
  for(const area of areas){
   const box=area.getBoundingClientRect();if(!box.width||!box.height)continue;
   const brightness=[],sum=[0,0,0];let weight=0;
   for(let y=0;y<5;y++)for(let x=0;x<9;x++){
    const u=(box.left+box.width*(x+.5)/9-bounds.left)/bounds.width;
    const v=(box.top+box.height*(y+.5)/5-bounds.top)/bounds.height;
    const i=4*(Math.max(0,Math.min(35,Math.floor(v*36)))*24+Math.max(0,Math.min(23,Math.floor(u*24))));
    const rgb=[data[i],data[i+1],data[i+2]].map(c=>c/255);
    const w=Math.max(...rgb)-Math.min(...rgb);
    rgb.forEach((c,k)=>sum[k]+=w*c);weight+=w;
    brightness.push(luminance(rgb.map(c=>c*strength)));
   }
   brightness.sort((a,b)=>a-b);
   const low=brightness[4],high=brightness[40],old=prior.get(area);
   const lightScore=contrast(.96,high),darkScore=contrast(.008,low);
   // Small ripples should not flip the lettering between light and dark.
   const keep=old?.page===page;
   const light=lightScore*(keep&&old.light?1.28:1)>=darkScore*(keep&&!old.light?1.28:1);
   const tint=palette.map((c,k)=>.55*c+.45*(weight?sum[k]/weight:c));
   const h=Math.round(hue(tint)/6)*6;
   function tone(s,l,target){
    let rgb=ink(h,s,l);
    const bg=light?high:low;
    while(contrast(luminance(rgb),bg)<target&&l>.025&&l<.985){l+=light?.015:-.015;rgb=ink(h,s,Math.max(0,Math.min(1,l)))}
    return css(rgb);
   }
   area.style.setProperty('--scene-ink',tone(.40,light?.92:.10,4.5));
   area.style.setProperty('--scene-title',tone(.86,light?.80:.16,3));
   area.style.setProperty('--scene-accent',tone(.94,light?.75:.19,4.5));
   prior.set(area,{page,light});
  }
 };
}
