import {artworkURL} from './opening.js?v=8.6';
import * as T from './vendor/three.module.js';
import {story} from './story-data.js?v=8.6';

const PI=Math.PI, ink='#211b37', gold='#e5aa4e', paper='#fff8ea';
const surface=(color,roughness=.58,metalness=.04)=>new T.MeshStandardMaterial({color,roughness,metalness});
const printed=map=>new T.MeshBasicMaterial({map,side:T.DoubleSide});
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
}
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function box(p,w,h,d,c,x=0,y=0,z=0){return mesh(p,new T.BoxGeometry(w,h,d),c?.isMaterial?c:surface(c),x,y,z)}
function ball(p,w,h,d,c,x=0,y=0,z=0){const m=mesh(p,new T.SphereGeometry(1,28,18),c?.isMaterial?c:surface(c),x,y,z);m.scale.set(w,h,d);return m}
function tube(p,rt,rb,h,c,x=0,y=0,z=0,segments=36){return mesh(p,new T.CylinderGeometry(rt,rb,h,segments),c?.isMaterial?c:surface(c),x,y,z)}
function rod(p,a,b,r,c){const u=new T.Vector3(...a),v=new T.Vector3(...b),d=v.clone().sub(u);const m=tube(p,r,r,d.length(),c,0,0,0,10);m.position.copy(u.add(v).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m}
function tile(p,w,h,tex,x=0,y=0,z=0){return mesh(p,new T.PlaneGeometry(w,h),printed(tex),x,y,z)}
function texture(w,h,paint){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'),w,h);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function type(g,text,x,y,size,color,weight=800,font='"Recap Latin", Arial, "PingFang HK", sans-serif'){
  g.fillStyle=color;g.font=weight+' '+size+'px '+font;g.fillText(text,x,y);
}
function contour(g,x,y,r,colors){
 g.save();g.translate(x,y);g.rotate(-.42);
 for(let i=1;i<69;i++){const s=i/68;g.beginPath();for(let j=0;j<=220;j++){const a=j*PI/110;
 const d=r*s*(1+.19*Math.sin(5*a+4*s)+.08*Math.cos(2*a-5*s));
 const u=Math.cos(a)*d+20*Math.sin(s*2),v=.81*Math.sin(a)*d;
 if(j)g.lineTo(u,v);else g.moveTo(u,v);}
 g.strokeStyle=colors;g.lineWidth=1+2*s;g.stroke()}g.restore();
}

function coverTexture(){return texture(900,900,(g,w,h)=>{
 g.fillStyle='#f6a7d2';g.fillRect(0,0,w,h);g.fillStyle='#c9fe35';g.fillRect(0,0,w,95);
 type(g,'PATERSON STREET',32,62,42,ink,950);type(g,'2026',735,62,42,ink,900);
 contour(g,560,495,403,ink);
 g.save();g.translate(28,64);g.rotate(-.045);
 type(g,'百德新街',7,177,145,'#241534',950);type(g,'二周目',4,310,145,'#241534',950);g.restore();
 g.fillStyle='#241534';g.fillRect(0,789,w,111);
 type(g,'製作人  GET     /     發行商  GEE',27,837,34,'#c9fe35',800);
 type(g,'第二屆群聚    ·    2026.12.19',27,877,25,'#f6a7d2',650);
 for(let n=0;n<32;n++){g.fillStyle='#c9fe35';g.fillRect(700+n*5.4,815,1+n%3,48)}
})}
// Three spot inks form a spiral rosette. The gaps expose the live optical coating.
function discInk(){
 return texture(1536,1536,g=>{
  g.scale(1.5,1.5);
  const inks=['#2b163c','#ff9cd1','#c6f43d'];
  g.save();g.translate(512,512);g.rotate(-.28);
  for(let i=0;i<38;i++){
   const phase=i*2*PI/38;
   g.save();g.rotate(phase);
   g.beginPath();g.moveTo(142,-4);
   g.bezierCurveTo(226,-17,317,-174,448,-123);
   g.bezierCurveTo(364,-118,267,10,143,7);
   g.closePath();g.fillStyle=inks[i<15?0:i<28?1:2];g.fill();g.restore();
  }
  g.restore();
  g.strokeStyle='#422638';g.lineWidth=2;g.beginPath();g.arc(512,512,464,0,2*PI);g.stroke();
  function rim(text,angle,size){
   g.save();g.translate(512,512);g.fillStyle='#29172f';g.textAlign='center';
   g.font='800 '+size+'px "Recap Latin", Arial, "PingFang HK", sans-serif';
   for(const letter of text){const step=(g.measureText(letter).width+3)/474;
    g.save();g.rotate(angle+step/2);g.translate(0,-474);g.fillText(letter,0,0);g.restore();angle+=step}
   g.restore();
  }
  rim('百德新街二周目',-.75,26);rim('GET  ×  GEE',1.5,20);rim('2026.12.19',3.55,20);
 });
}
function booklet(){
 return texture(1024,1024,g=>{
  g.fillStyle='#28172e';g.fillRect(0,0,1024,1024);
  g.fillStyle='#d1f540';g.fillRect(0,0,1024,198);
  type(g,'百德新街二周目',51,78,45,ink,800);
  type(g,'曲目表',46,165,82,ink,950);
  const tracks=[...story.tracks.map(t=>[t.title,t.date]),['炫彩記憶球','12.19']];
  tracks.forEach(([name,date],i)=>{
   const y=279+i*119;type(g,'0'+(i+1),57,y,43,'#ffa2d1',850);
   type(g,name,155,y,54,'#fff4e4',900);type(g,date,832,y-2,36,'#f7c0d9',750);
   g.fillStyle='#71516d';g.fillRect(55,y+31,909,2);
  });
  type(g,'製作人 GET     ／     發行商 GEE',57,989,33,'#d6ef68',750);
 });
}
function opticalDisc(){
 const outer=1.36,hole=.205;
 const g=new T.Group();
 const foil=new T.MeshPhysicalMaterial({
   color:'#cfd1d3',metalness:.92,roughness:.24,clearcoat:.9,clearcoatRoughness:.10,side:T.DoubleSide
 });
 const inkMask=discInk();
 foil.onBeforeCompile=shader=>{
   shader.uniforms.labelMask={value:inkMask};
   shader.vertexShader='varying vec2 groovePosition; varying vec3 discAxisX; varying vec3 discAxisY;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     groovePosition=position.xy/1.36;
     discAxisX=normalize(mat3(modelViewMatrix)*vec3(1.,0.,0.));
     discAxisY=normalize(mat3(modelViewMatrix)*vec3(0.,1.,0.));`);
   shader.fragmentShader=`
     varying vec2 groovePosition;
     varying vec3 discAxisX;
     varying vec3 discAxisY;
     uniform sampler2D labelMask;
     vec3 spectralOrder(float lambda){
       vec3 delta=(vec3(lambda)-vec3(615.,538.,457.))/vec3(45.,38.,31.);
       return exp(-.5*delta*delta);
     }
     vec3 grating(vec3 eye,vec3 light,vec3 radial,vec3 tangent){
       vec3 path=eye+light;
       float grooveMismatch=dot(path,tangent);
       float spread=exp(-6.5*grooveMismatch*grooveMismatch);
       float opticalPath=1600.*abs(dot(path,radial));
       return spread*(spectralOrder(opticalPath)+.56*spectralOrder(opticalPath*.5)+.20*spectralOrder(opticalPath/3.));
     }
   `+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 r=normalize(groovePosition);
     vec3 radial=normalize(r.x*discAxisX+r.y*discAxisY);
     vec3 tangent=normalize(-r.y*discAxisX+r.x*discAxisY);
     vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     vec3 dispersed=vec3(0.);
     #if NUM_DIR_LIGHTS > 0
       dispersed+=grating(eye,normalize(directionalLights[0].direction),radial,tangent)*directionalLights[0].color*.47;
     #endif
     #if NUM_DIR_LIGHTS > 1
       dispersed+=grating(eye,normalize(directionalLights[1].direction),radial,tangent)*directionalLights[1].color*.41;
     #endif
     float radius=length(groovePosition);
     float land=smoothstep(.225,.285,radius)*(1.-smoothstep(.965,1.,radius));
     float rings=.5+.5*cos(radius*460.);
     vec4 ink=texture2D(labelMask,groovePosition*.5+.5);
     float anisotropic=pow(max(0.,1.-abs(dot(reflect(-eye,normalize(normal)),tangent))),9.);
     outgoingLight=(vec3(.27,.275,.29)+outgoingLight*.80)*(.94+.06*rings)
       +vec3(.23,.245,.26)*anisotropic+dispersed*land*1.32;
     outgoingLight=mix(outgoingLight,ink.rgb*.78+.008,ink.a);
     #include <opaque_fragment>`);
 };
 mesh(g,new T.RingGeometry(hole,outer,144),foil);
 const clear=new T.MeshPhysicalMaterial({color:'#dee5f0',metalness:.2,roughness:.12,clearcoat:1});
 const rim=mesh(g,new T.TorusGeometry(outer-.01,.011,8,116),clear);rim.position.z=-.003;
 mesh(g,new T.TorusGeometry(hole+.012,.012,8,72),clear);
 mesh(g,new T.TorusGeometry(.299,.009,8,72),surface('#babac0',.18,.6));
 return g;
}
// Extrude a real rounded outline and bevel both faces. The dimensions include the bevel.
function outline(w,h,r,target=new T.Shape()){
 const x=w*.5,y=h*.5;target.moveTo(-x+r,-y);target.lineTo(x-r,-y);
 target.quadraticCurveTo(x,-y,x,-y+r);target.lineTo(x,y-r);target.quadraticCurveTo(x,y,x-r,y);
 target.lineTo(-x+r,y);target.quadraticCurveTo(-x,y,-x,y-r);target.lineTo(-x,-y+r);
 target.quadraticCurveTo(-x,-y,-x+r,-y);target.closePath();return target;
}
function mould(p,w,h,d,r,edge,material,z,x=0,y=0,railWidth=0){
 const shape=outline(w-2*edge,h-2*edge,Math.max(.006,r-edge));
 if(railWidth)shape.holes.push(outline(w-2*railWidth+2*edge,h-2*railWidth+2*edge,Math.max(.005,r-railWidth+edge),new T.Path()));
 const geo=new T.ExtrudeGeometry(shape,{depth:d-2*edge,bevelEnabled:true,bevelSize:edge,
   bevelThickness:edge,bevelSegments:3,curveSegments:7,steps:1});
 geo.translate(0,0,-d*.5+edge);
 return mesh(p,geo,material,x,y,z);
}
// Roughness mask adapted from ambientCG Scratches004 (CC0), full surface with horizontal brushing filtered out.
let caseWear;
function glassStock(){
 caseWear??=new T.TextureLoader().load(new URL('./art/acrylic-004.webp',import.meta.url).href);
 const mat=new T.MeshPhysicalMaterial({color:'#f1d9e7',roughness:.23,metalness:0,clearcoat:.42,
   clearcoatRoughness:.078,transparent:true,opacity:.12,depthWrite:false,envMapIntensity:.28});
 // Approximate finite studio strip lights in the reflection. The point on the acrylic matters:
 // a large flat sheet sees its reflection sweep across the cover as it turns.
 mat.onBeforeCompile=shader=>{
   shader.uniforms.caseWear={value:caseWear};
   shader.vertexShader='varying vec3 vMould;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMould=position;');
   shader.fragmentShader=`
     varying vec3 vMould;
     uniform sampler2D caseWear;
   `+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',
     '#include <roughnessmap_fragment>\n float wear=texture2D(caseWear,vMould.xy/vec2(3.26,3.06)+.5).r; roughnessFactor=mix(roughnessFactor,.76,wear);');
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 eyeDir=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     vec3 ray=reflect(-eyeDir,normalize(normal));
     vec2 p=vMould.xy;
     vec2 windowUV=vec2(dot(p,vec2(.82,.39))+dot(ray.xy,vec2(2.5,.98))-.82,
                        dot(p,vec2(-.39,.82))+dot(ray.xy,vec2(-.8,1.4)));
     float keyStrip=exp(-1.8*windowUV.x*windowUV.x-.22*windowUV.y*windowUV.y);
     float scuff=smoothstep(.030,.52,wear)*(.12+.55*keyStrip);
     outgoingLight=mix(outgoingLight,vec3(1.,.91,.93),.78*keyStrip)+scuff*.91;
     diffuseColor.a=clamp(.040+.39*keyStrip+.79*scuff,.03,.88);
     #include <opaque_fragment>`);
 };
 return mat;
}
function caseRim(p,w,h,atZ,thick=.064,railTint='#d7a6bc',lipTint='#9b738a'){
 const rail=new T.MeshPhysicalMaterial({color:railTint,roughness:.23,metalness:.17,clearcoat:1,clearcoatRoughness:.095});
 mould(p,w,h,.086,.115,.012,rail,atZ,0,0,thick);
 const lip=new T.MeshPhysicalMaterial({color:lipTint,roughness:.25,metalness:.15,clearcoat:.8});
 mould(p,w-.025,h-.025,.032,.105,.006,lip,atZ-.042,0,0,.024);
}
function cdCase(){
 const object=new T.Group(),hinge=group(object,-1.62,0,.12),lid=group(hinge,1.62);
 const plastic=surface('#482943',.43,.05);
 mould(object,3.27,3.04,.16,.115,.027,plastic,0);caseRim(object,3.27,3.04,.088);
 const well=mesh(object,new T.RingGeometry(1.396,1.45,100),surface('#424551',.36,.16),.09,0,.104);
 well.material.side=T.DoubleSide;
 tube(object,.17,.17,.12,'#4b4d59',.09,0,.13).rotation.x=PI/2;
 for(let i=0;i<12;i++){const a=2*PI*i/12;
  const tab=box(object,.027,.095,.07,'#7e8391',.09+.155*Math.sin(a),.155*Math.cos(a),.207);tab.rotation.z=-a;
 }
 const disc=opticalDisc();disc.position.set(.09,0,.22);object.add(disc);
 mould(lid,3.23,3.01,.05,.105,.011,glassStock(),.255);caseRim(lid,3.27,3.05,.251);
 tile(lid,2.96,2.90,coverTexture(),.105,0,.229);
 mould(lid,.188,2.98,.105,.036,.014,plastic,.212,-1.487);
 for(let i=0;i<11;i++)box(lid,.007,2.92,.016,'#77808c',-1.57+i*.017,0,.270);
 const inner=tile(lid,3.12,2.94,booklet(),0,0,.159);inner.rotation.y=PI;
 const sleeveWindow=mould(lid,3.15,2.97,.018,.075,.004,glassStock(),.143);
 sleeveWindow.material.side=T.DoubleSide;
 for(const y of [-1.38,1.38])box(object,.18,.18,.27,'#aab5c5',-1.57,y,.11);
 return {object,hinge,disc,inner};
}
function jewelAlbum(catalog){
 const g=new T.Group(),w=2.79,h=2.49;
 const poly=glassStock();
 mould(g,w,h,.17,.102,.022,surface('#41432c',.37),-.01);
 const insert=tile(g,2.30,2.30,catalog,.110,0,.086);insert.userData.print=1;
 caseRim(g,w,h,.105,.044,'#b3ae83','#626346');
 mould(g,w-.065,h-.065,.03,.090,.007,poly,.128);
 box(g,.205,h-.09,.06,'#474932',-1.24,0,.093);
 for(let i=0;i<11;i++)box(g,.009,h-.13,.016,'#9a9977',-1.325+i*.017,0,.133);
 for(const y of [-.95,.95]){
   box(g,.11,.20,.08,'#aab2bd',-1.353,y,.072);
   box(g,.26,.030,.025,'#d2d7df',.80,Math.sign(y)*1.160,.123);
 }
 return g;
}
function speaker(){
 const g=new T.Group();
 const rounded=new T.Shape();rounded.moveTo(-1.15,-.62);rounded.lineTo(1.15,-.62);rounded.quadraticCurveTo(1.39,-.62,1.39,-.40);rounded.lineTo(1.39,.4);rounded.quadraticCurveTo(1.39,.63,1.15,.63);rounded.lineTo(-1.15,.63);rounded.quadraticCurveTo(-1.39,.63,-1.39,.4);rounded.lineTo(-1.39,-.4);rounded.quadraticCurveTo(-1.39,-.62,-1.15,-.62);
 mesh(g,new T.ExtrudeGeometry(rounded,{depth:.73,bevelEnabled:true,bevelSize:.065,bevelThickness:.07,bevelSegments:3}),surface('#25242c'),0,0,-.38);
 const grille=texture(800,344,(ctx,w,h)=>{ctx.fillStyle='#242326';ctx.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=10)for(let x=0;x<w;x+=12){ctx.fillStyle=y%20?'#a29b82':'#b7a989';ctx.fillRect(x+(y%20?5:0),y,6,2);ctx.fillStyle='#595856';ctx.fillRect(x,y+2,2,5)}
 });
 const front=tile(g,2.57,1.08,grille,0,0,.429);
 front.material=new T.MeshStandardMaterial({map:grille,bumpMap:grille,bumpScale:.022,roughness:.68,metalness:.23});
 const logo=texture(512,112,(ctx)=>{ctx.font='italic bold 85px Georgia';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('Marshall',256,84)});
 const emblem=tile(g,.99,.238,logo,0,0,.436);
 emblem.material=new T.MeshPhysicalMaterial({map:logo,color:'#ebc78a',transparent:true,roughness:.24,metalness:.66,clearcoat:.6});
 const brass=surface('#bfa16a',.20,.68);
 tube(g,.130,.130,.053,brass,-.23,.718,0);
 box(g,.096,.008,.015,'#725c3c',-.23,.748,0);
 box(g,.015,.008,.095,'#725c3c',-.23,.75,0);
 for(let i=0;i<9;i++)box(g,.027,.012,.071,i<6?'#f4bd58':'#555052',.41+i*.046,.699,0);
 for(const x of [-1.23,1.23])for(const y of [-.48,.48]){
  const screw=tube(g,.025,.025,.008,'#595652',x,y,.440,10);screw.rotation.x=PI/2;
 }
 return g;
}
function horse(p,color){
 const h=group(p);ball(h,.32,.14,.105,color);ball(h,.1,.2,.085,color,.22,.12,0).rotation.z=.25;ball(h,.15,.09,.085,color,.29,.26,0);
 ball(h,.05,.09,.04,color,.24,.35,0);ball(h,.10,.09,.117,'#7c3140',-.02,.095,0);
 for(const side of [-.065,.065])for(const x of [-.19,.16]){const dir=x<0?-1:1;rod(h,[x,-.065,side],[x+dir*.065,-.18,side],.032,color);rod(h,[x+dir*.065,-.18,side],[x+dir*.16,-.18,side],.027,color)}
 ball(h,.075,.15,.06,'#763738',-.31,-.06,0).rotation.z=-.55;
 for(const z of [-.073,.073]){
   ball(h,.013,.014,.009,'#231a22',.315,.288,z);
   ball(h,.045,.025,.030,'#8f6539',.35,-.18,z);
   ball(h,.045,.025,.030,'#8f6539',-.35,-.18,z);
   rod(h,[.33,.22,z],[.12,.06,z],.007,'#c19b59');
 }
 ball(h,.135,.054,.110,'#4d6175',-.05,.16,0);return h;
}
function carousel(){
 const g=new T.Group();tube(g,1.04,1.12,.16,'#aa3651',0,-.81);tube(g,1.04,1.04,.09,gold,0,-.69);
 tube(g,.13,.19,1.55,'#dcb976');tube(g,1.13,1.13,.18,'#d86178',0,.79);
 for(let i=0;i<12;i++){
  const a=i*PI/6;const panel=mesh(g,new T.ConeGeometry(1.18,.55,4,1,true,a,PI/6),surface(i%2?'#f3da9f':'#e05679'),0,1.13);panel.material.side=T.DoubleSide;
  ball(g,.046,.046,.046,'#ffdc98',1.11*Math.cos(a),.78,1.11*Math.sin(a));
 }
 const trim=surface('#ddae64',.21,.73);
 for(const y of [-.78,-.66,.72,.88]){
   const edge=mesh(g,new T.TorusGeometry(y>0?1.117:1.046,.026,8,84),trim,0,y,0);edge.rotation.x=PI/2;
 }
 for(let i=0;i<12;i++){const a=i*PI/6;
   rod(g,[0,1.406,0],[1.17*Math.sin(a),.857,1.17*Math.cos(a)],.011,trim);
 }
 tube(g,.025,.10,.25,trim,0,1.50);
 ball(g,.067,.079,.067,trim,0,1.66,0);
 for(let i=0;i<5;i++){let a=i*PI*2/5;let x=Math.cos(a)*.78,z=Math.sin(a)*.78;tube(g,.025,.025,1.45,gold,x,.01,z,12);
 const h=horse(g,['#f9e3cb','#e7c9b2','#edd6aa','#eee3d2','#efb9af'][i]);h.position.set(x,-.12+.13*Math.cos(a),z);h.rotation.y=-a-PI/2}
 return g;
}
// The slot lies at local y=0. Its two lips straddle the moving disc in depth.
function slotDrive(){
 const back=new T.Group(),front=new T.Group();
 const shell=new T.MeshPhysicalMaterial({color:'#87788c',metalness:.63,roughness:.31,clearcoat:.55});
 const chrome=surface('#e6ccde',.21,.77),felt=surface('#201726',.87,.02);
 mould(back,4.38,.56,.10,.16,.025,shell,-.06,0,-.11);
 mould(back,3.77,.17,.04,.075,.009,felt,.012,0,.038);
 mould(front,4.38,1.96,.14,.14,.021,shell,.045,0,-.98);
 mould(front,4.25,1.88,.06,.10,.012,chrome,.136,0,-1.00);
 const panel=texture(900,350,(g,w,h)=>{
  const metal=g.createLinearGradient(0,0,w,h*.5);
  ['#bcaebe','#eee3e9','#a59aae','#ded6dc'].forEach((c,i)=>metal.addColorStop(i/3,c));
  g.fillStyle=metal;g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=2){g.fillStyle=y%6?'#5238550b':'#ffffff22';g.fillRect(0,y,w,1)}
  type(g,'PATERSON',35,82,36,'#312239',900);type(g,'COMPACT DISC PLAYER',36,109,14,'#4e4154',700);
  g.fillStyle='#302635';g.fillRect(341,42,204,68);type(g,'▶   DISC  /  01',359,86,21,'#dafe83',700,'"Recap Latin", monospace');
  for(let i=0;i<8;i++){g.fillStyle='#514454';g.fillRect(612+i*10,63,4,42)}
 });
 tile(front,4.18,1.68,panel,0,-.98,.17);
 mould(front,3.69,.033,.02,.012,.003,chrome,.171,0,-.023);
 const button=surface('#635466',.29,.62);
 const eject=tube(front,.185,.185,.07,chrome,1.64,-.55,.192);eject.rotation.x=PI/2;
 const cap=tube(front,.145,.145,.032,button,1.64,-.55,.234);cap.rotation.x=PI/2;
 mesh(front,new T.CircleGeometry(.066,3),new T.MeshBasicMaterial({color:'#fae8f4'}),1.64,-.548,.253);
 return {back,front};
}
function wing(){
 // One softly folded sweep: plump drumette, flatter double-boned middle, bent wingtip.
 const sections=[
  [-1.10,-.015,.023,.028],[-1.03,.032,.142,.14],[-.90,.102,.262,.235],
  [-.75,.146,.323,.27],[-.54,.124,.286,.257],[-.37,.032,.242,.19],
  [-.22,-.006,.302,.155],[.005,.045,.298,.16],[.25,.145,.257,.154],
  [.46,.237,.21,.134],[.59,.238,.164,.12],[.66,.119,.136,.107],
  [.76,-.04,.117,.085],[.91,-.197,.085,.060],[1.06,-.347,.046,.033],
  [1.11,-.385,.009,.008]
 ];
 const curve=new T.CatmullRomCurve3(sections.map(([x,y])=>new T.Vector3(x,y,0)));
 const radii=new T.CatmullRomCurve3(sections.map((v,i)=>new T.Vector3(v[2],v[3],i)));
 const points=[],colors=[],indices=[],rings=105,sides=64;
 const skin=new T.Color('#e79838'),glaze=new T.Color('#ac4d1c'),toast=new T.Color('#733319');
 const flesh=new T.Color('#d59878'),goldenSkin=new T.Color('#dfab60');
 for(let i=0;i<=rings;i++){
  const t=i/rings,c=curve.getPoint(t),d=curve.getTangent(t),r=radii.getPoint(t);
  for(let j=0;j<sides;j++){
   const a=2*PI*j/sides,h=Math.cos(a)*r.x,z=Math.sin(a)*r.y;
   const x=c.x-d.y*h,y=c.y+d.x*h;
   // Low relief follows the skin rather than changing the three-joint silhouette.
   const ripple=Math.sin(35*x-19*y+.9*Math.sin(17*y+5*z));
   const blister=Math.max(0,Math.sin(49*x+12*y)*Math.cos(31*y-8*x+13*z));
   points.push(x,y,z+(.005*ripple+.012*blister*blister)*Math.sin(a));
   const color=skin.clone().lerp(glaze,.28+.26*(1-Math.sin(a)));
   const roasting=.5+.5*Math.sin(7*x-3*y+1.7*Math.sin(11*y+5*z));
   color.lerp(toast,.45*roasting*roasting+.12*blister);
   const joint=Math.exp(-18*(x+.35)*(x+.35)-23*(y-.13)*(y-.13));
   const thinSkin=.5+.5*Math.sin(15*x-7*y+1.5*Math.cos(13*y+4*z));
   color.lerp(flesh,.40*joint+.13*thinSkin*(1-roasting));
   color.lerp(goldenSkin,.16*(1-roasting)*Math.max(0,Math.sin(a)));
   color.offsetHSL(0,0,.011*ripple);
   // Broken contact marks over the shallower folds of the skin.
   for(const offset of [-.70,.015,.19]){
    const u=(x-offset-.79*(y-.10))/.039,v=(y-.095)/(offset>.1?.093:.135);
    const edge=u*u+v*v+.16*Math.sin(x*85+y*35);
    if(z>0&&edge<1.4)color.lerp(toast,.74*(1-T.MathUtils.smoothstep(edge,.55,1.4)));
   }
   colors.push(color.r,color.g,color.b);
   if(i<rings){const k=i*sides+j,l=i*sides+(j+1)%sides;indices.push(k,l,k+sides,l,l+sides,k+sides)}
  }
 }
 // Close both rounded tips.
 for(let j=1;j<sides-1;j++)indices.push(0,j+1,j,rings*sides,rings*sides+j,rings*sides+j+1);
 const geom=new T.BufferGeometry();
 geom.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));geom.setIndex(indices);geom.computeVertexNormals();
 const g=new T.Group();
 mesh(g,geom,new T.MeshPhysicalMaterial({vertexColors:true,roughness:.64,metalness:0,clearcoat:.13,clearcoatRoughness:.48}));
 const bamboo=surface('#dca961',.52,.02);
 rod(g,[-1.61,.005,-.029],[1.19,.154,-.029],.031,bamboo);
 const tip=tube(g,0,.031,.18,bamboo,1.28,.159,-.029,12);tip.rotation.z=-1.518;
 // Scatter sesame on actual vertices of the curved skin. The normal defines each seed's seat.
 const seeds=new T.InstancedMesh(new T.SphereGeometry(1,10,7),surface('#ffe7aa',.56,.012),14);
 const seed=new T.Object3D(),axis=new T.Vector3(0,0,1),normal=new T.Vector3();
 let state=1127;const random=()=>((state=(1664525*state+1013904223)>>>0)/4294967296);
 for(let i=0;i<seeds.count;i++){
  const ring=Math.floor(8+random()*64),side=Math.floor(5+random()*23),v=ring*sides+side;
  seed.position.fromBufferAttribute(geom.attributes.position,v);
  normal.fromBufferAttribute(geom.attributes.normal,v).normalize();
  if(normal.z<0)normal.negate();
  seed.position.addScaledVector(normal,.006);
  seed.quaternion.setFromUnitVectors(axis,normal);seed.rotateZ(random()*PI);
  const length=.025+random()*.014;seed.scale.set(length,length*.45,.009);
  seed.updateMatrix();seeds.setMatrixAt(i,seed.matrix);
 }
 g.add(seeds);
 return g;
}
const fxClock={value:0};
function memoryBall(multicolour=false){
 const orb=new T.Group();
 const colours={value:multicolour?1:0};
 // A soft aureole behind the solid silhouette. It can spill over the paper edge.
 const halo=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{colours},
  vertexShader:`varying vec2 disk;void main(){
   disk=uv*2.-1.;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
   center.xy+=position.xy*vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
   gl_Position=projectionMatrix*center;
  }`,
  fragmentShader:`varying vec2 disk;uniform float colours;void main(){
   float r=length(disk);
   float a=.54*exp(-6.5*max(r-.50,0.))*(1.-smoothstep(.76,.99,r));
   vec3 hue=mix(vec3(1.,.51,.07),mix(vec3(1.,.34,.43),vec3(.33,.20,.98),smoothstep(-.25,.58,disk.x)),colours);
   gl_FragColor=vec4(hue,a);
   #include <colorspace_fragment>
  }`
 });
 const cloud=mesh(orb,new T.PlaneGeometry(3.68,3.68),halo,0,0,-.14);cloud.userData.excludeFromBounds=true;
 const heart=new T.ShaderMaterial({
  uniforms:{time:fxClock,colours,memory:{value:null},hasMemory:{value:0},crop:{value:new T.Vector2(1,1)}},
  vertexShader:`varying vec3 sphere;varying vec3 sight;varying vec3 viewNormal;
   void main(){sphere=normalize(position);vec4 mv=modelViewMatrix*vec4(position,1.);
    sight=-mv.xyz;viewNormal=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec3 sphere,sight,viewNormal;uniform float time,colours,hasMemory;uniform sampler2D memory;uniform vec2 crop;
   void main(){
    vec3 n=normalize(sphere),nv=normalize(viewNormal);
    float face=clamp(dot(nv,normalize(sight)),0.,1.);
    float t=time*.12;
    // Broad, slow currents inside the light, anchored to the turning sphere.
    float drift=sin(3.1*n.y+1.8*n.x+1.25*sin(2.4*n.z-t)+t);
    float curl=sin(3.6*n.x-2.1*n.y+.9*sin(3.5*n.z+t)-t*.7);
    float mist=.53+.25*drift+.22*curl;
    vec3 gold=mix(vec3(.79,.247,.020),vec3(1.,.81,.23),mist);
    float ribbon=smoothstep(-.40,.38,n.x+.45*n.y+.29*drift);
    vec3 opal=mix(vec3(.98,.10,.30),vec3(.09,.19,.93),ribbon);
    opal=mix(opal,vec3(.58,.42,.92),.40*(1.-abs(ribbon*2.-1.)));
    vec3 body=mix(gold,mix(vec3(.99,.20,.055),opal,.82),colours);
    float inner=exp(-3.2*dot(nv.xy-vec2(-.20,.08),nv.xy-vec2(-.20,.08)))*face;
    vec3 light=mix(body,mix(vec3(1.,.93,.64),vec3(1.,.75,.87),colours),inner*(.47+.22*mist));
    // Unequal, folded paths form luminous bands at three apparent depths.
    float phase=5.6*n.y+2.8*n.x+1.9*sin(3.3*n.x-1.8*n.z-time*.30)-time*.63;
    float innerPhase=7.4*n.z-3.6*n.y+1.5*sin(3.5*n.x+time*.23)+time*.41;
    float outerPhase=9.6*n.y-2.7*n.x+2.6*sin(n.z*3.8+time*.18)-time*.37;
    float taper=.5+.5*sin(3.5*n.x+2.8*n.z-.31*time);
    float thread=pow(clamp(.5+.5*cos(phase),.00001,1.),mix(6.,31.,taper)),under=pow(clamp(.5+.5*cos(innerPhase),.00001,1.),mix(5.,18.,1.-taper));
    float filament=pow(clamp(.5+.5*cos(outerPhase),.00001,1.),mix(16.,44.,.5+.5*cos(innerPhase*.48)));
    vec3 amber=vec3(.64,.17,.019),honey=vec3(1.,.86,.26);
    vec3 opalescent=mix(vec3(.94,.12,.28),vec3(.28,.055,.84),.5+.5*cos(innerPhase*.34+time*.16));
    light=mix(light,mix(amber,opalescent,colours),.38*(1.-thread)*(.4+.6*face));
    vec3 stream=mix(honey,mix(vec3(.46,.36,1.),vec3(1.,.55,.87),ribbon),colours);
    light=mix(light,stream,.57*thread+.18*under);
    light+=vec3(.22,.16,.076)*(filament+.58*under);
    // Two drifting layers of angular gold dust. Normalized sphere coordinates keep
    // each grain attached to the orb as the viewer tilts it.
    for(int layer=0;layer<2;layer++){
     float k=float(layer);
     float angle=(.13+.045*k)*time+.48*sin(n.y*3.+k);
     vec3 flow=n;
     flow.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*n.xz;
     vec3 grid=flow*(19.+k*8.)+vec3(.13*sin(time*.38+k),0.,k*3.);
     vec3 id=floor(grid);
     vec3 seed=fract(sin(vec3(dot(id,vec3(12.1,71.7,31.4)),dot(id,vec3(54.3,17.1,62.7)),dot(id,vec3(83.2,49.7,15.1))))*4375.1);
     vec3 delta=abs(fract(grid)-(.25+.50*seed));
     float dust=(1.-smoothstep(.045,.28,length(delta*vec3(.86,1.14,.90))))*smoothstep(.28,.77,seed.y);
     float twinkle=.40+.60*pow(clamp(.5+.5*sin(time*(1.0+seed.y)+seed.z*31.),.00001,1.),3.);
     light=mix(light,mix(vec3(1.,.94,.60),vec3(1.,.85,.92),colours),dust*twinkle*.93);
     light+=vec3(.66,.38,.08)*dust*twinkle;
    }
    if(hasMemory>.5){
     vec2 at=.5+(.44*nv.xy+.04*n.xy)*crop;
     float luma=dot(texture2D(memory,at).rgb,vec3(.2126,.7152,.0722));
     float fade=1.-smoothstep(.38,.94,length(nv.xy));
     light*=1.-.46*fade*(1.-sqrt(max(.0,luma)));
    }
    float rim=1.-smoothstep(.03,.46,face);
    light=mix(light,mix(vec3(1.,.85,.36),vec3(.99,.83,.87),colours),.72*rim);
    gl_FragColor=vec4(light,1.);
    #include <colorspace_fragment>
   }`
 });
 mesh(orb,new T.SphereGeometry(.99,64,40),heart);
 orb.userData.setMemory=map=>{
  heart.uniforms.memory.value=map;heart.uniforms.hasMemory.value=map?1:0;
  if(map)heart.uniforms.crop.value.copy(map.repeat);
 };
 return orb;
}
function studioLights(scene,environment){
 scene.environment=environment;
 scene.add(new T.HemisphereLight(0xfff7e9,0x7e80aa,.80));
 const key=new T.DirectionalLight(0xfff2d9,2.0);key.position.set(-3.8,5.5,4.0);scene.add(key);
 const fill=new T.DirectionalLight(0xd2e3ff,1.28);fill.position.set(4.6,1.4,3.0);scene.add(fill);
 const rim=new T.DirectionalLight(0xffd6dd,1.38);rim.position.set(1.0,3.4,-4.5);scene.add(rim);
}
function studioEnvironment(renderer){
 // Neutral strip boxes generate material reflections. Spectral CD colour is calculated separately.
 const studio=new T.Scene();studio.background=new T.Color('#46454e');
 const panels=[
   [[-3.6,3.0,3.0],[2.6,6.0],4.0,0xfff5e5],
   [[4.1,.9,2.2],[.85,6.5],3.5,0xddeaff],
   [[.5,4.2,-2.0],[6.0,2.0],2.7,0xffebe4],
   [[.7,-1.7,4.0],[3.0,.65],1.65,0xd1d0e0]
 ];
 for(const [pos,size,power,tint] of panels){
   const light=mesh(studio,new T.PlaneGeometry(...size),new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(power),side:T.DoubleSide}),...pos);light.lookAt(0,0,0);
 }
 const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromScene(studio,.04,.1,20);
 pmrem.dispose();studio.traverse(m=>{m.geometry?.dispose();m.material?.dispose()});return target;
}
export function makeDisplay(renderer){
 const environment=studioEnvironment(renderer);
 const catalog=new T.TextureLoader().load(new URL('./art/easy-ride.jpg',import.meta.url).href);catalog.colorSpace=T.SRGBColorSpace;
 const jewel=cdCase();
 const emulsion=texture(384,384,(ctx,w,h)=>{
   const shade=ctx.createLinearGradient(0,0,w,h);
   shade.addColorStop(0,'#d5d3d0');shade.addColorStop(.52,'#eae7e2');shade.addColorStop(1,'#d8d5d3');
   ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 });
 const filmWear=new T.TextureLoader().load(new URL('./art/film-scuffs.webp',import.meta.url).href);
 const markerAtlas=new T.TextureLoader().load(new URL(artworkURL('./art/track-lettering.webp'),import.meta.url).href);
 markerAtlas.colorSpace=T.SRGBColorSpace;markerAtlas.anisotropy=4;
 const stock=surface(paper,.92,.01);
 const pearl=new T.MeshPhysicalMaterial({color:'#fffdfa',roughness:.25,metalness:.06,
   clearcoat:.9,clearcoatRoughness:.13,iridescence:.95,iridescenceIOR:1.38,iridescenceThicknessRange:[160,390]});
 // Sheet-space coordinates join the rails; their view-space normals move the reflection.
 pearl.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec2 sheetCoord; varying vec2 vSheet;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSheet=sheetCoord;');
   shader.fragmentShader='varying vec2 vSheet;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     vec3 refl=reflect(-eye,normalize(normal));
     float band=dot(vSheet,vec2(2.2,1.6))+dot(refl,vec3(4.,2.,.6));
     vec3 nacre=.5+.5*cos(band+vec3(.25,2.35,4.45));
     float glint=pow(clamp(.5+.5*cos(band*.85),.00001,1.),4.);
     outgoingLight=mix(vec3(.94,.93,.91),.46+.54*nacre,.22+.46*glint);
     outgoingLight+=.07*glint;
     #include <opaque_fragment>`);
 };
 // An embossed staggered dot matrix in local sheet coordinates stays on the stock
 // as the print turns. Derivatives fade it smoothly below pixel resolution.
 const spill={value:new T.Vector4()},spillColour={value:new T.Color()};
 const emitterPosition=new T.Vector3(),emitterScale=new T.Vector3();
 function lightPaper(emitter,multicolour){
  if(!emitter){spill.value.w=0;return}
  emitter.getWorldPosition(emitterPosition);emitter.getWorldScale(emitterScale);
  spill.value.set(emitterPosition.x,emitterPosition.y,emitterPosition.z,emitterScale.x);
  spillColour.value.set(multicolour?'#ffc9cf':'#ffca66');
 }
 for(const mat of [stock,pearl]){
  const original=mat.onBeforeCompile;
  mat.onBeforeCompile=function(shader,renderer){
   original.call(this,shader,renderer);
   shader.uniforms.spill=spill;shader.uniforms.spillColour=spillColour;
   shader.vertexShader='varying vec3 paperWorld;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n paperWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
   shader.fragmentShader='varying vec3 paperWorld;uniform vec4 spill;uniform vec3 spillColour;\n'+shader.fragmentShader;
   shader.uniforms.markerInk={value:markerAtlas};
   shader.vertexShader='attribute float sheetNumber; varying float inkRow;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n inkRow=sheetNumber;');
   shader.fragmentShader='uniform sampler2D markerInk; varying float inkRow;\n'+shader.fragmentShader;
   if(mat===stock){
    shader.vertexShader='attribute vec2 sheetCoord; varying vec2 vSheet;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSheet=sheetCoord;');
    shader.fragmentShader='varying vec2 vSheet;\n'+shader.fragmentShader;
   }
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 cell=vSheet*43.;cell.x+=.5*mod(floor(cell.y),2.);
    vec2 p=fract(cell)-.5;float aa=max(fwidth(vSheet.x),fwidth(vSheet.y))*43.;
    float pit=1.-smoothstep(.11,.30+aa*.20,length(p));
    float lip=1.-smoothstep(.07,.23+aa*.20,length(p-vec2(.09,-.11)));
    outgoingLight*=1.+(.09*lip-.16*pit)*(1.-smoothstep(.48,1.05,aa));
    if(spill.w>0.){
     vec3 offset=(paperWorld-spill.xyz)/spill.w;
     float wrap=.63*exp(-.32*dot(offset,offset));
     outgoingLight=mix(outgoingLight,spillColour,wrap);
    }
    vec2 label=(vSheet-vec2(-.795,-.97))/vec2(1.59,.30);
    if(all(greaterThanEqual(label,vec2(0.)))&&all(lessThanEqual(label,vec2(1.)))){
     vec4 ink=texture2D(markerInk,vec2(label.x,(6.-inkRow+label.y)/5.));outgoingLight=mix(outgoingLight,ink.rgb,ink.a);
    }
    #include <opaque_fragment>`);
  };
 }
 const whiteCore=texture(384,384,(ctx,w,h)=>{const shine=ctx.createLinearGradient(0,h,w,0);
   shine.addColorStop(0,'#f6f0f4');shine.addColorStop(.35,'#fffdfa');shine.addColorStop(.62,'#f5fcff');shine.addColorStop(1,'#fff9ee');
   ctx.fillStyle=shine;ctx.fillRect(0,0,w,h)});
 function print(n){
   const g=new T.Group();
   if(n===1)return jewelAlbum(catalog);
   // The stock, raised border and recessed emulsion remain separate meshes.
   const finish=n===6?pearl:stock;
   // Cut a real aperture in the stock. No paper face sits behind the emulsion.
   const frame=new T.Shape();frame.moveTo(-.885,-1.085);frame.lineTo(.885,-1.085);frame.lineTo(.885,1.085);frame.lineTo(-.885,1.085);frame.closePath();
   const hole=new T.Path();hole.moveTo(-.79,-.605);hole.lineTo(-.79,.945);hole.lineTo(.79,.945);hole.lineTo(.79,-.605);hole.closePath();frame.holes.push(hole);
   const sheet=new T.ExtrudeGeometry(frame,{depth:.036,bevelEnabled:false});sheet.translate(0,0,-.018);
   const vertex=sheet.attributes.position,coords=[];
   for(let i=0;i<vertex.count;i++)coords.push(vertex.getX(i),vertex.getY(i));
   sheet.setAttribute('sheetCoord',new T.Float32BufferAttribute(coords,2));
   sheet.setAttribute('sheetNumber',new T.Float32BufferAttribute(new Float32Array(vertex.count).fill(n),1));
   mesh(g,sheet,finish);
   const coat=new T.MeshPhysicalMaterial({map:n===6?whiteCore:emulsion,roughness:.43,
     clearcoat:1,clearcoatRoughness:.14,metalness:0,envMapIntensity:.30});
   coat.onBeforeCompile=shader=>{
    shader.uniforms.filmWear={value:filmWear};
    shader.fragmentShader='uniform sampler2D filmWear;\n'+shader.fragmentShader;
    shader.vertexShader='varying vec2 filmUv;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n filmUv=uv;');
    shader.fragmentShader='varying vec2 filmUv;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=reflect(-normalize(vViewPosition),normalize(normal));
      float pane=dot(filmUv-.5,vec2(.86,.58))+dot(ray.xy,vec2(.90,.42));
      float sheen=exp(-34.*(pane-.14)*(pane-.14))+.24*exp(-170.*(pane-.39)*(pane-.39));
      outgoingLight=mix(diffuseColor.rgb,outgoingLight,.19)+vec3(.12,.14,.16)*sheen;
      float scuff=texture2D(filmWear,filmUv).a;
      outgoingLight=mix(outgoingLight,vec3(.48+.52*sheen),scuff*(.18+.55*sheen));
      #include <opaque_fragment>`);
   };
   const img=mesh(g,new T.PlaneGeometry(1.58,1.55),coat,0,.17,.015);
   img.userData.print=n;
   return g;
 }
 function composition(n){
   const g=new T.Group(),photo=print(n);g.add(photo);
   if(n===1){photo.rotation.set(-.055,-.17,.075);return g}
   const prop=({2:speaker,3:carousel,4:wing,5:memoryBall})[n]();g.add(prop);
   // Keep each cluster on two distinct depth planes. The full wing sits over the lower paper margin.
   const layouts={
     2:{photo:[.14,-.11,.93,.215,1.52],prop:[-.88,1.64,-.70,.13,.23,-.10,.86]},
     3:{photo:[-.14,.065,.88,-.20,1.55],prop:[1.13,-.40,2.13,.12,-.24,.06,.66]},
     4:{photo:[-.095,.12,.09,.17,1.50],prop:[.77,-.30,1.11,.21,-.18,-.46,.86]},
     5:{photo:[-.08,-.07,.92,-.20,1.55],prop:[1.20,1.12,1.94,.17,.19,.18,.77]}
   };
   const a=layouts[n].photo,b=layouts[n].prop;
   photo.position.set(...a.slice(0,3));photo.rotation.set(-.035,.085,a[3]);photo.scale.setScalar(a[4]);
   prop.position.set(...b.slice(0,3));prop.rotation.set(...b.slice(3,6));prop.scale.setScalar(b[6]);
   return g;
 }
 const pages=Array.from({length:5},(_,i)=>composition(i+1)),stack=new T.Group();
 const stacked=Array.from({length:6},(_,i)=>{const m=print(i+1);stack.add(m);return m});
 return {jewel,pages,stack,stacked,drive:slotDrive(),lightPaper,createMemoryBall:memoryBall,setTime:seconds=>{fxClock.value=seconds},lights:scene=>studioLights(scene,environment.texture)};
}
