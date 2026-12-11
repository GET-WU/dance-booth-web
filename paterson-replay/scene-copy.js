const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const curve='cubic-bezier(.68,0,.32,1)';

// Fade the existing typeset node while its original grid and page styles still apply.
export function fadeCopy(element,duration){
 if(reduced.matches||!element||!element.getClientRects().length)return null;
 return element.animate([{opacity:getComputedStyle(element).opacity},{opacity:0}],{duration,easing:curve,fill:'forwards'});
}
export function revealCopy(element){
 if(!reduced.matches&&element&&!element.hidden&&element.id!=='mixCanvas')
  element.animate([{opacity:0},{opacity:1}],{duration:540,easing:curve});
}
// The film's final raster frame has no text layout to preserve.
export function dissolveFilm(canvas){
 if(reduced.matches)return;
 const box=canvas.getBoundingClientRect();if(!box.width||!box.height)return;
 const frame=document.createElement('canvas');frame.width=canvas.width;frame.height=canvas.height;
 frame.getContext('2d').drawImage(canvas,0,0);frame.setAttribute('aria-hidden','true');
 Object.assign(frame.style,{position:'fixed',left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',objectFit:'cover',objectPosition:getComputedStyle(canvas).objectPosition,pointerEvents:'none',zIndex:3});
 document.body.append(frame);
 frame.animate([{opacity:1},{opacity:0}],{duration:510,easing:curve,fill:'forwards'}).finished.then(()=>frame.remove(),()=>frame.remove());
}

export function moveSurface(element,origin){
 if(reduced.matches||!origin?.width||!origin.height)return;
 const end=element.getBoundingClientRect();
 if(!end.width||!end.height)return;
 const x=origin.left+origin.width/2-end.left-end.width/2,y=origin.top+origin.height/2-end.top-end.height/2;
 const scale=Math.min(origin.width/end.width,origin.height/end.height);
 element.animate([{transform:'translate('+x+'px,'+y+'px) scale('+scale+')'},{transform:'none'}],{duration:640,easing:'cubic-bezier(.68,0,.32,1)'});
}

export const shakePrompt='摇手机加速显影';
const exposureMs=4000;
export function exposureClock(start,bleachedMs=0){
 let boost=0,previousGravity=null,previousAngle=null;
 function accelerate(){boost=Math.min(1900,boost+190)}
 function motion(event){
  const a=event.acceleration,gravity=event.accelerationIncludingGravity;
  if(a&&[a.x,a.y,a.z].every(Number.isFinite)){
   if(Math.hypot(a.x,a.y,a.z)>4)accelerate();
  }else if(gravity&&[gravity.x,gravity.y,gravity.z].every(Number.isFinite)){
   if(previousGravity&&Math.hypot(gravity.x-previousGravity.x,gravity.y-previousGravity.y,gravity.z-previousGravity.z)>4)accelerate();
   previousGravity={x:gravity.x,y:gravity.y,z:gravity.z};
  }
 }
 function orientation({beta,gamma}){
  if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
  if(previousAngle&&Math.abs(beta-previousAngle.beta)+Math.abs(gamma-previousAngle.gamma)>6)accelerate();
  previousAngle={beta,gamma};
 }
 window.addEventListener('devicemotion',motion);
 window.addEventListener('deviceorientation',orientation);
 return {
  fraction(now){return Math.min(1,Math.max(0,(now-start+boost)/(exposureMs-bleachedMs)))},
  close(){window.removeEventListener('devicemotion',motion);window.removeEventListener('deviceorientation',orientation)}
 };
}

// The image gains density against white paper as its exposure settles.
export function printExposure(t){
 const opacity=t*t*(3-2*t);
 return {opacity,brightness:1+1.45*(1-t)*(1-t)};
}
export function developSavedPrint(update,isCurrent){
 const clock=exposureClock(performance.now());
 update(printExposure(0));
 return new Promise(resolve=>{
  function tick(now){
   if(!isCurrent()){clock.close();resolve();return}
   const t=clock.fraction(now);update(printExposure(t));
   if(t<1){requestAnimationFrame(tick);return}
   clock.close();resolve();
  }
  requestAnimationFrame(tick);
 });
}

export function captureFrame(video){
 if(!video.videoWidth||!video.videoHeight)throw Error('camera frame unavailable');
 const c=document.createElement('canvas'),size=Math.min(900,video.videoWidth,video.videoHeight);
 c.width=c.height=size;const g=c.getContext('2d');const side=Math.min(video.videoWidth,video.videoHeight);
 g.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,size,size);
 return c;
}
