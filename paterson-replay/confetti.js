// Two side cannons, then a lighter second volley. Lengths are CSS pixels.
export function burstConfetti(){
 const layer=document.createElement('canvas');
 layer.className='finale-confetti';layer.setAttribute('aria-hidden','true');
 const ctx=layer.getContext('2d');
 if(!ctx)return;
 document.body.append(layer);
 const {width,height}=layer.getBoundingClientRect();
 if(!width||!height){layer.remove();return}
 const dpr=Math.min(devicePixelRatio||1,2);
 layer.width=Math.round(width*dpr);layer.height=Math.round(height*dpr);
 ctx.scale(dpr,dpr);
 // Foil face, coloured reverse and the glint where a fold catches the light.
 const foil=[
  ['#ff5478','#d73265','#ffdaeb'],['#ff9246','#e65a35','#ffe3a5'],
  ['#ffcddd','#ed66ae','#fff5fa'],['#b290ff','#7953df','#eadfff'],
  ['#68d9ff','#4c82f8','#dbfaff'],['#ffe075','#ff992d','#fff5c5'],
  ['#e0ff64','#78dc9b','#f6ffe2'],['#ff70da','#c83aab','#ffddeb']
 ];
 const range=(lo,hi)=>lo+Math.random()*(hi-lo);
 const unit=Math.min(1.4,Math.max(.78,width/390));
 const gravity=height*1.18,launchY=height*.6;
 const pieces=[];
 for(const direction of [-1,1]){
  for(let i=0;i<80;i++){
   const ribbon=i%6===0,second=i>=58;
   const fan=(i%10+Math.random())/10;
   const scale=range(.58,1.1)*unit;
   const x=direction>0?-8:width+8,y=launchY+range(-12,12);
   const vx=direction*width*range(1.08,2.33)*(1.19-.61*fan);
   const vy=-height*(.27+fan*1.43)*range(.8,1.15);
   const length=(ribbon?range(61,117):range(7,15))*scale;
   const steps=14,link=length/steps;
   const trail=ribbon?Array.from({length:steps+1},(_,j)=>({x:x-direction*j*link,y,vx:0,vy:0})):null;
   pieces.push({x,y,vx,vy,trail,link,length,
    start:(second?.20:0)+range(0,second?.1:.075),life:range(1.65,2.65),
    phase:range(0,Math.PI*2),roll:range(7,15),angle:range(0,Math.PI),
    spin:range(-8,8),drag:range(1.7,2.55),width:(ribbon?range(3.4,6.1):range(4,10))*scale,
    colour:foil[(i+(direction>0?3:0))%foil.length]});
  }
 }
 // A light strip trails its weighted tip. Each joint lags and catches a different
 // crosswind; constraining each link keeps the strip from stretching at launch.
 function follow(p,dt,phase){
  const points=p.trail;
  points[0].x=p.x;points[0].y=p.y;
  const damping=Math.exp(-6*dt);
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   const curl=phase-i*.83;
   const dx=b.x+(b.vx+dt*1350*Math.sin(curl))*dt-a.x;
   const dy=b.y+(b.vy+dt*(gravity+710*Math.cos(curl)))*dt-a.y;
   const k=p.link/Math.max(.001,Math.sqrt(dx*dx+dy*dy));
   const x=a.x+dx*k,y=a.y+dy*k;
   b.vx=(x-b.x)/dt*damping;b.vy=(y-b.y)/dt*damping;
   b.x=x;b.y=y;
  }
 }
 function streamer(p,phase){
  let lx,ly,rx,ry;
  for(let i=0;i<p.trail.length;i++){
   const c=p.trail[i],a=p.trail[Math.max(i-1,0)],b=p.trail[Math.min(i+1,p.trail.length-1)];
   const dx=b.x-a.x,dy=b.y-a.y,twist=Math.cos(phase-i*.56);
   const k=p.width*(.1+.4*Math.abs(twist))/Math.max(.1,Math.sqrt(dx*dx+dy*dy));
   const x=dy*k,y=-dx*k;
   if(i){
    ctx.fillStyle=p.colour[Math.abs(twist)<.27?2:twist>0?0:1];
    ctx.beginPath();ctx.moveTo(lx,ly);ctx.lineTo(rx,ry);
    ctx.lineTo(c.x-x,c.y-y);ctx.lineTo(c.x+x,c.y+y);ctx.closePath();ctx.fill();
   }
   lx=c.x+x;ly=c.y+y;rx=c.x-x;ry=c.y-y;
  }
 }
 const start=performance.now();
 let previous=0;
 function draw(now){
  if(!layer.isConnected)return;
  const elapsed=Math.max(0,(now-start)/1000);
  ctx.clearRect(0,0,width,height);
  let active=false;
  for(const p of pieces){
   const age=elapsed-p.start;
   if(age>=p.life||p.y>height+p.length)continue;
   active=true;
   if(age<=0)continue;
   const duration=Math.min(.12,age,elapsed-previous);
   const steps=Math.ceil(duration*90),dt=duration/steps;
   for(let i=0;i<steps;i++){
    const t=age-duration+i*dt,phase=p.phase+t*p.roll;
    const wave=Math.sin(phase);
    // A tumbling piece loses more speed as it turns broadside to the air.
    const drag=p.drag*(.68+.5*Math.abs(wave)),wind=56*unit*Math.sin(3*t+p.phase);
    const response=-Math.expm1(-drag*dt);
    p.vx+=(wind-p.vx)*response;
    p.vy+=(gravity/drag-p.vy)*response;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=(p.spin+wave*2.8)*dt;
    if(p.trail)follow(p,dt,phase);
   }
   // Keep the central portrait and the controls below it readable.
   const edge=Math.min(1,Math.abs(p.x/width-.5)*3.7);
   const opacity=Math.min(1,(p.life-age)/.54,Math.max(0,(.91-p.y/height)/.29));
   ctx.globalAlpha=opacity*(.52+.48*edge);
   const phase=p.phase+age*p.roll;
   if(p.trail){streamer(p,phase);continue}
   const turn=Math.sin(phase);
   ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);
   const w=p.width*(.13+.87*Math.abs(turn));
   ctx.fillStyle=p.colour[Math.abs(turn)<.25?2:turn>0?0:1];
   ctx.fillRect(-w/2,-p.length/2,w,p.length);
   ctx.restore();
  }
  previous=elapsed;
  if(active)requestAnimationFrame(draw);else layer.remove();
 }
 requestAnimationFrame(draw);
}
