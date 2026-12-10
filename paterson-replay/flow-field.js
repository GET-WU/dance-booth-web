// The moving surface is sampled in poster space. Neighbouring points travel on
// different curves; the folds at the rim can advance while the centre recedes.
const vertex = `
attribute vec2 aPosition;
varying vec2 uv;
void main(){
  uv=vec2(.5+.5*aPosition.x,.5-.5*aPosition.y);
  gl_Position=vec4(aPosition,0.,1.);
}`;
const fragment = `
precision mediump float;
varying vec2 uv;
uniform float time, blend, oldPage, newPage;
uniform sampler2D oldArt, newArt;
const float tau=6.2831853;
float cinema(float page){return float(abs(page-12.)<.1||abs(page-15.)<.1);}
vec2 flow(vec2 p,float page){
  float film=cinema(page),seed=page*1.71;
  float speed=.54+mod(page,4.)*.09+film*.6;
  float t=time*speed+seed;
  float quiet=(1.-smoothstep(.52,.81,p.y)*(1.-smoothstep(.59,.94,p.x)));
  float amp=(.054+.021*mod(page,3.))*(.24+.76*quiet);
  if(abs(page-14.)<.1||abs(page-8.)<.1)amp*=.48;
  vec2 c=vec2(.48+.23*sin(.55*t),.40+.13*cos(.61*t+seed));
  vec2 r=p-c;
  float curl=exp(-5.*dot(r,r));
  vec2 wave=vec2(sin(7.*p.y+1.15*sin(4.*p.x-t*.65)+t),
                 cos(5.*p.x+1.3*sin(4.8*p.y+t*.83)-t*.86));
  vec2 displacement=amp*(wave+2.2*vec2(-r.y,r.x)*curl*sin(t*.88+3.*p.y));
  displacement+=film*.022*vec2(sin(12.*p.y-t*1.4),cos(10.*p.x+t*.94));
  vec2 pin=smoothstep(vec2(0.),vec2(.09),p)*smoothstep(vec2(0.),vec2(.09),1.-p);
  return clamp(p+pin*displacement,0.,1.);
}
vec3 lights(vec3 color,vec2 p,float page){
  float film=cinema(page);
  if(film<.5)return color;
  // A travelling ribbon carries the pulse around the frame, leaving the movie's centre quiet.
  vec2 orbit=(p-vec2(.5,.50))*vec2(.92,1.12);
  float phi=atan(orbit.y,orbit.x);
  float curved=length(orbit)+.037*sin(3.*phi+.96*time)+.022*cos(5.*phi-1.3*time);
  float rail=exp(-1650.*pow(curved-.48-.045*sin(.76*time),2.));
  float beat=pow(.5+.5*cos(phi*2.-time*3.4),3.);
  vec3 spectrum=.56+.44*cos(tau*(time*.115+phi/tau)+vec3(.1,2.2,4.1));
  float second=exp(-3100.*pow(curved-.50+.037*cos(2.*phi+time),2.));
  float angle=.92*sin(time*.88+phi*1.38);
  vec3 axis=vec3(.57735);
  color=color*cos(angle)+cross(axis,color)*sin(angle)+axis*dot(axis,color)*(1.-cos(angle));
  vec3 ribbon=spectrum*rail*(.15+.57*beat)+spectrum.brg*second*(.04+.22*(1.-beat));
  return clamp(color*(.85+.12*beat)+ribbon,0.,.98);
}
vec3 poster(sampler2D art,vec2 at){
 vec3 base=texture2D(art,at).rgb;
 vec2 d=vec2(.014,.010);
 vec3 wide=.25*(texture2D(art,at+d).rgb+texture2D(art,at-d).rgb+
                texture2D(art,at+vec2(d.x,-d.y)).rgb+texture2D(art,at+vec2(-d.x,d.y)).rgb);
 float peak=max(max(wide.r,wide.g),wide.b);
 return min(vec3(1.),base+.19*wide*smoothstep(.52,.96,peak)*(1.-base));
}
void main(){
  vec3 newer=lights(poster(newArt,flow(uv,newPage)),uv,newPage);
  if(blend>=1.){gl_FragColor=vec4(newer,1.);return;}
  vec3 older=lights(poster(oldArt,flow(uv,oldPage)),uv,oldPage);
  gl_FragColor=vec4(mix(older,newer,blend),1.);
}`;

function linked(gl) {
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
      const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);gl.deleteProgram(program);throw Error(message);
    }
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);throw Error('Flow program unavailable')}
  return program;
}

function hardware(canvas,gl) {
  const program=linked(gl),buffer=gl.createBuffer();
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const position=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  const uniforms={};
  for(const name of ['oldArt','newArt','time','blend','oldPage','newPage'])uniforms[name]=gl.getUniformLocation(program,name);
  gl.uniform1i(uniforms.oldArt,0);gl.uniform1i(uniforms.newArt,1);
  function prepare(image) {
    const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);return texture;
  }
  return {budget:670000,interval:42,prepare,release:t=>gl.deleteTexture(t),
    draw(a,b,mix,t){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,a.art);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,b.art);
      gl.uniform1f(uniforms.oldPage,a.page);gl.uniform1f(uniforms.newPage,b.page);
      gl.uniform1f(uniforms.blend,mix);gl.uniform1f(uniforms.time,t);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext()}
  };
}

// Warp at a coarser resolution on devices without a second WebGL context.
// Smoothly interpolate the UV and light field inside each small block, instead
// of evaluating trigonometric functions for every output pixel.
function software(canvas) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const pass=document.createElement('canvas'),paint=pass.getContext('2d',{alpha:false});
  const width=352,height=416,step=12;
  let output=null;
  function prepare(image){
    const copy=document.createElement('canvas');copy.width=width;copy.height=height;
    const g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,width,height);
    // Bake a soft highlight layer once for the low-power renderer.
    g.save();g.globalCompositeOperation='screen';g.globalAlpha=.14;
    g.filter='blur(5px) contrast(140%)';g.drawImage(image,0,0,width,height);g.restore();
    return g.getImageData(0,0,width,height).data;
  }
  function point(x,y,page,t){
    const film=page===12||page===15,seed=page*1.71,phase=t*(.55+(page%4)*.09+Number(film)*.6)+seed;
    const amp=(page===14||page===8?.032:.081)*(.44+.56*Math.min(1,Math.abs(x-.5)*2+Math.abs(y-.58)));
    const edge=Math.min(1,x*12,y*12,(1-x)*12,(1-y)*12);
    const u=x+amp*edge*Math.sin(7*y+1.2*Math.sin(4*x-phase*.65)+phase);
    const v=y+amp*edge*Math.cos(5*x+1.3*Math.sin(4.8*y+phase*.83)-phase*.86);
    let glow=0;
    if(film){
      const a=Math.atan2(y-.5,x-.5),radius=Math.hypot((x-.5)*.92,(y-.5)*1.12)+.038*Math.sin(3*a+t);
      glow=Math.exp(-1650*(radius-.48-.045*Math.sin(t*.76))**2)*(.3+.7*(.5+.5*Math.cos(2*a-t*3.4))**3);
    }
    return [Math.min(width-1,Math.max(0,u*(width-1))),Math.min(height-1,Math.max(0,v*(height-1))),glow];
  }
  function layer(frame,t){
    const w=canvas.width,h=canvas.height,data=output.data,src=frame.art;
    const nodes=Math.ceil(w/step)+1,colors=[0,2.2,4.1].map(offset=>40+95*(.5+.5*Math.cos(t*.75+offset)));
    const row=y=>Array.from({length:nodes},(_,i)=>point(Math.min(i*step,w)/w,y/h,frame.page,t));
    let top=row(0);
    for(let sy=0;sy<h;sy+=step){
      const ey=Math.min(h,sy+step),bottom=row(ey);
      for(let sx=0,b=0;sx<w;sx+=step,b++){
        const ex=Math.min(w,sx+step),count=ex-sx;
        for(let y=sy;y<ey;y++){
          const f=(y-sy)/(ey-sy),a=top[b],c=bottom[b],d=top[b+1],e=bottom[b+1];
          let u=a[0]+(c[0]-a[0])*f,v=a[1]+(c[1]-a[1])*f,g=a[2]+(c[2]-a[2])*f;
          const du=(d[0]+(e[0]-d[0])*f-u)/count,dv=(d[1]+(e[1]-d[1])*f-v)/count,dg=(d[2]+(e[2]-d[2])*f-g)/count;
          let i=4*(y*w+sx);
          for(let x=sx;x<ex;x++,u+=du,v+=dv,g+=dg,i+=4){
            const k=4*((v|0)*width+(u|0));data[i]=src[k]+g*colors[0];data[i+1]=src[k+1]+g*colors[1];data[i+2]=src[k+2]+g*colors[2];data[i+3]=255;
          }
        }
      }
      top=bottom;
    }
    paint.putImageData(output,0,0);
  }
  return {budget:91000,interval:80,prepare,release(){},dispose(){},draw(a,b,mix,t){
    if(pass.width!==canvas.width||pass.height!==canvas.height||!output){
      pass.width=canvas.width;pass.height=canvas.height;output=paint.createImageData(pass.width,pass.height);
    }
    if(mix<1){layer(a,t);ctx.globalAlpha=1;ctx.drawImage(pass,0,0)}
    layer(b,t);ctx.globalAlpha=mix;ctx.drawImage(pass,0,0);ctx.globalAlpha=1;
  }};
}

export function mountFlowField(host=document.querySelector('.inkfield')){
  if(!host)return ()=>{};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),wide=matchMedia('(min-aspect-ratio:1/1)');
  let canvas,engine,observer,current=null,previous=null,queued=null,request=0,raf=0,last=-Infinity,transition=0,visibleTime=0,nowThen=0,stopped=false;
  function stopEngine(){
    cancelAnimationFrame(raf);raf=0;request++;
    if(engine){for(const item of [current,previous,queued])if(item)engine.release(item.art);engine.dispose()}
    current=previous=queued=null;engine=null;canvas?.remove();canvas=null;last=-Infinity;nowThen=0;
  }
  function startEngine(forceSoftware=false){
    if(reduce.matches||stopped||engine)return;
    canvas=document.createElement('canvas');canvas.className='poster-flow';
    if(!forceSoftware){
      try{const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});if(gl)engine=hardware(canvas,gl)}catch{}
    }
    if(!engine){canvas=document.createElement('canvas');canvas.className='poster-flow';engine=software(canvas)}
    canvas.addEventListener('webglcontextlost',event=>{
      if(stopped||event.target!==canvas||!engine)return;
      event.preventDefault();stopEngine();startEngine(true);
    });
    host.append(canvas);resize();reload();schedule();
  }
  function resize(){
    if(!canvas||!engine)return;
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
    const scale=Math.min(1.4,window.devicePixelRatio||1,Math.sqrt(engine.budget/(w*h)));
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));last=-Infinity;
  }
  function startFrame(item){
    if(previous)engine.release(previous.art);
    previous=current;current=item;transition=visibleTime;
  }
  async function reload(){
    if(!engine)return;
    const stamp=++request;
    const declaration=getComputedStyle(host).getPropertyValue(wide.matches?'--poster-wide':'--poster-mobile').trim();
    const match=/^url\(\s*["']?(.*?)["']?\s*\)$/.exec(declaration);
    if(!match)return;
    const page=Number(document.body.dataset.page)||0;
    if(current?.src===match[1]&&current.page===page&&!queued)return;
    const image=new Image();image.src=match[1];
    try{
      await image.decode();
      if(stamp!==request||stopped||!engine)return;
      const item={src:match[1],page,art:engine.prepare(image)};
      if(queued){engine.release(queued.art);queued=null}
      if(previous)queued=item;else startFrame(item);
      last=-Infinity;schedule();
    }catch{/* A failed load leaves the CSS poster available underneath. */}
  }
  function schedule(){if(!raf&&!document.hidden&&engine)raf=requestAnimationFrame(tick)}
  function tick(now){
    raf=0;if(!engine||document.hidden)return;
    if(nowThen)visibleTime+=Math.min(.12,(now-nowThen)/1000);nowThen=now;
    if(current&&now-last>=engine.interval){
      last=now;const p=previous?Math.min(1,(visibleTime-transition)/.72):1;
      engine.draw(previous||current,current,p*p*(3-2*p),visibleTime);
      canvas.style.opacity='1';
      if(p===1&&previous){engine.release(previous.art);previous=null;if(queued){const next=queued;queued=null;startFrame(next)}}
    }
    schedule();
  }
  function preference(){if(reduce.matches)stopEngine();else startEngine()}
  function visibility(){nowThen=0;if(document.hidden){cancelAnimationFrame(raf);raf=0}else schedule()}
  observer=new MutationObserver(reload);observer.observe(document.body,{attributes:true,attributeFilter:['data-page']});
  reduce.addEventListener('change',preference);wide.addEventListener('change',reload);
  const size=new ResizeObserver(resize);size.observe(host);
  document.addEventListener('visibilitychange',visibility);startEngine();
  return ()=>{stopped=true;observer.disconnect();size.disconnect();reduce.removeEventListener('change',preference);wide.removeEventListener('change',reload);document.removeEventListener('visibilitychange',visibility);stopEngine()};
}
