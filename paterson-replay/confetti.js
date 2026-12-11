// Positions and velocities are measured in CSS pixels and seconds.
export function burstConfetti(){
 const layer=document.createElement('canvas');
 layer.className='finale-confetti';layer.setAttribute('aria-hidden','true');
 const ctx=layer.getContext('2d');
 if(!ctx)return;
 document.body.append(layer);
 const {width,height}=layer.getBoundingClientRect();
 const dpr=Math.min(devicePixelRatio||1,2);
 layer.width=Math.round(width*dpr);layer.height=Math.round(height*dpr);
 ctx.scale(dpr,dpr);
 const colors=['#ff6c58','#ffa03d','#ff87c6','#ab8cff','#77cbff','#fbe38a'];
 const range=(lo,hi)=>lo+Math.random()*(hi-lo);
 const reach=Math.min(width*.95,height*.7,590);
 const pieces=Array.from({length:64},(_,i)=>{
  const angle=(i+Math.random())/64*Math.PI*2,speed=range(.72,1.65)*reach;
  const ribbon=i%4===0;
  return {x:width/2,y:height/2,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-reach*.32,
   phase:range(0,Math.PI*2),spin:range(-6,6),roll:range(3,8),angle,drag:range(1.4,2.4),
   length:ribbon?range(27,48):range(7,12),width:ribbon?range(2.8,4.4):range(5,10),
   color:colors[i%colors.length],ribbon,life:range(2.4,3.4)};
 });
 let previous=performance.now(),age=0;
 function draw(now){
  if(!layer.isConnected)return;
  const dt=Math.min(.048,Math.max(0,(now-previous)/1000));
  previous=now;age+=dt;
  ctx.clearRect(0,0,width,height);
  for(const p of pieces){
   if(age>=p.life)continue;
   const wave=Math.sin(p.phase+age*p.roll);
   // Broadside pieces catch more air. After the impulse they drift and flutter down.
   const drag=p.drag*(.7+.48*Math.abs(wave));
   const wind=38*Math.sin(age*2.4+p.phase);
   p.vx+=(wind-p.vx)*(-Math.expm1(-drag*dt));
   p.vy+=(Math.min(780,height*.84)-drag*p.vy)*dt;
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=(p.spin+wave*1.6)*dt;
   ctx.save();ctx.translate(p.x,p.y);
   ctx.globalAlpha=Math.min(1,(p.life-age)/.55);
   ctx.fillStyle=p.color;
   if(p.ribbon){
    // The head follows its velocity, while the loose end curls out of phase.
    ctx.rotate(Math.atan2(p.vy,p.vx)+Math.PI);
    ctx.beginPath();
    for(let side=0;side<2;side++){
     for(let j=0;j<=10;j++){
      const u=side?1-j/10:j/10;
      const twist=p.phase+age*p.roll-u*7;
      const offset=Math.sin(twist)*p.length*.19*u;
      const edge=(side?1:-1)*p.width*(.2+.8*Math.abs(Math.cos(twist)))/2;
      const x=u*p.length,y=offset+edge;
      if(!side&&!j)ctx.moveTo(x,y);else ctx.lineTo(x,y);
     }
    }
    ctx.closePath();ctx.fill();
   }else{
    ctx.rotate(p.angle);ctx.scale(.12+.88*Math.abs(wave),1);
    ctx.fillRect(-p.width/2,-p.length/2,p.width,p.length);
    if(wave<0){ctx.fillStyle='rgba(48,23,68,.24)';ctx.fillRect(-p.width/2,-p.length/2,p.width,p.length)}
   }
   ctx.restore();
  }
  if(age<3.4)requestAnimationFrame(draw);else layer.remove();
 }
 requestAnimationFrame(draw);
}
