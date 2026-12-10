// Safari requests permission only from a real gesture. Treat the first valid
// sensor sample as confirmation, not the permission dialog's return value.
export const tiltAngle={yaw:.37*1.5,pitch:.23*1.5};
export function mountTilt(button,status,aim){
 const O=window.DeviceOrientationEvent,M=window.DeviceMotionEvent;
 const mobile=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
 if(!mobile)return;
 const permissionAPI=[O,M].find(api=>typeof api?.requestPermission==='function');
 let base=null,gravity=null,orientationTime=-Infinity,pending=false,explicit=false;
 let triedFromGesture=false;
 let samples=0,reportTimer=0,clearTimer=0;
 const limit=x=>Math.max(-1,Math.min(1,x));
 function message(text){
  clearTimeout(clearTimer);status.textContent=text;status.hidden=false;
  clearTimer=setTimeout(()=>{status.hidden=true},3800);
 }
 function update(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  const angle=(screen.orientation?.angle??window.orientation??0)*Math.PI/180;
  aim(limit(x*Math.cos(angle)+y*Math.sin(angle)),limit(y*Math.cos(angle)-x*Math.sin(angle)),explicit);
  if(samples++===0){clearTimeout(reportTimer);button.hidden=true;status.hidden=true}
 }
 function orientation(e){
  if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
  const pose=new DOMMatrix().rotateAxisAngle(0,0,1,e.alpha||0).rotateAxisAngle(1,0,0,e.beta).rotateAxisAngle(0,1,0,e.gamma);
  base??=pose.inverse();const rel=base.multiply(pose);orientationTime=performance.now();
  update((rel.m31+.55*rel.m12)*3.3,-rel.m32*3.3);
 }
 function motion(e){
  if(performance.now()-orientationTime<800)return;
  const a=e.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;
  gravity??=[a.x,a.y,a.z];update((a.x-gravity[0])*.30,((a.z-gravity[2])*.8+(a.y-gravity[1])*.55)*.30);
 }
 function listen(){
  // Re-register after approval for engines that suppress pre-permission listeners.
  window.removeEventListener('deviceorientation',orientation);window.removeEventListener('devicemotion',motion);
  window.addEventListener('deviceorientation',orientation);window.addEventListener('devicemotion',motion);
 }
 function watch(){
  clearTimeout(reportTimer);reportTimer=setTimeout(()=>{
   if(samples)return;button.hidden=false;button.textContent='重試傾斜';
   message('暫時收唔到感應，可以左右拖動畫面。');
  },2600);
 }
 async function request(){
  if(pending)return;explicit=true;pending=true;
  try{
   let granted=true;
   if(permissionAPI){
    try{granted=await permissionAPI.requestPermission()==='granted'}catch{granted=false}
   }
   if(!granted){
    button.hidden=false;button.textContent='重試傾斜';message('未開啟感應，可以喺瀏覽器設定允許，或者左右拖動。');return;
   }
   listen();watch();
  }finally{pending=false}
 }
 const reset=()=>{base=null;gravity=null};screen.orientation?.addEventListener('change',reset);window.addEventListener('orientationchange',reset);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)reset()});
 button.onclick=request;
 if(permissionAPI){
  listen();
  const firstGesture=e=>{
   if(navigator.userActivation?.isActive===false||samples||pending||triedFromGesture||!e.isTrusted||e.target.closest('#sensor')||Number(document.body.dataset.page)>=11)return;
   triedFromGesture=true;
   // Keep the permission call on Safari's trusted event stack, before page navigation.
   request();
  };
  const player=document.getElementById('player');
  for(const type of ['pointerup','touchend','click'])player.addEventListener(type,firstGesture,{capture:true,passive:true});
 }else if(O||M){listen();watch()}
 let start=null;
 document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!e.target.closest('button,dialog,input,video'))start=[e.clientX,e.clientY]},{passive:true});
 document.addEventListener('pointermove',e=>{
  if(!start||e.pointerType!=='touch'||samples)return;
  const dx=e.clientX-start[0],dy=e.clientY-start[1];if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>5)aim(limit(dx/90),limit(-dy/100),true);
 },{passive:true});
 for(const name of ['pointerup','pointercancel'])document.addEventListener(name,()=>{if(start&&!samples)aim(0,0,true);start=null},{passive:true});
}
