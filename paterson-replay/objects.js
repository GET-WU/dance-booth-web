import * as T from './vendor/three.module.js';
import {story} from './story-data.js';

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
function type(g,text,x,y,size,color,weight=800,font='Arial, "PingFang HK", sans-serif'){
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

// Centre lines of individual marker strokes, drawn at paper resolution. The
// small changes in width, lean and baseline keep repeated digits handwritten.
const digits={
 '0':'M22 7 C6 7 1 55 14 59 C29 65 42 10 26 7 Q20 5 16 13',
 '1':'M8 21 Q18 14 24 7 L16 59',
 '2':'M5 23 C8 5 33 2 31 19 C28 32 10 47 4 57 Q15 54 29 56',
 '3':'M6 14 Q20 4 32 10 Q29 22 16 30 C40 25 27 63 6 56',
 '4':'M25 7 Q12 25 4 38 L34 35 M27 20 L20 60',
 '5':'M34 8 L13 10 L7 32 C32 18 37 52 17 58 Q8 61 4 54',
 '6':'M31 8 C10 16 -1 56 13 59 C30 65 38 27 20 31 Q10 34 7 42',
 '7':'M5 12 L34 7 Q23 27 12 59',
 '8':'M20 32 C-1 18 19 1 30 10 C41 24 6 37 7 51 C8 70 42 51 20 32',
 '9':'M30 20 C35 3 14 3 8 19 C2 39 20 39 31 16 Q28 35 13 60',
 '.':'M10 55 L11 57'
};
function handwriting(g,text,x,y,scale,seed){
 g.save();g.translate(x,y);g.scale(scale,scale);g.lineCap='round';g.lineJoin='round';
 for(const [i,c] of [...text].entries()){
  g.save();g.translate(0,Math.sin(seed+i*1.7)*2.1);g.rotate(-.043+.041*Math.cos(seed+2*i));
  const path=new Path2D(digits[c]);g.strokeStyle='#2c2634';g.lineWidth=5.4+.65*Math.sin(i+seed);g.stroke(path);
  g.translate(.7,.4);g.lineWidth=2.2;g.strokeStyle='#231e28aa';g.stroke(path);g.restore();
  g.translate(c==='.'?17:37,0);
 }
 g.restore();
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
   g.font='800 '+size+'px Arial, "PingFang HK", sans-serif';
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
   const y=284+i*114;type(g,'0'+(i+1),57,y,43,'#ffa2d1',850);
   type(g,name,155,y,54,'#fff4e4',900);type(g,date,832,y-2,36,'#f7c0d9',750);
   g.fillStyle='#71516d';g.fillRect(55,y+31,909,2);
  });
  type(g,'製作人 GET     ／     發行商 GEE',57,986,33,'#d6ef68',750);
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
function glassStock(){
 const mat=new T.MeshPhysicalMaterial({color:'#f1d9e7',roughness:.23,metalness:0,clearcoat:.42,
   clearcoatRoughness:.078,transparent:true,opacity:.12,depthWrite:false,envMapIntensity:.28});
 // Approximate finite studio strip lights in the reflection. The point on the acrylic matters:
 // a large flat sheet sees its reflection sweep across the cover as it turns.
 mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vMould;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vMould=position;');
   shader.fragmentShader=`
     varying vec3 vMould;
     float hash12(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   `+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 eyeDir=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     vec3 ray=reflect(-eyeDir,normalize(normal));
     vec2 p=vMould.xy;
     vec2 windowUV=vec2(dot(p,vec2(.82,.39))+dot(ray.xy,vec2(2.5,.98))-.82,
                        dot(p,vec2(-.39,.82))+dot(ray.xy,vec2(-.8,1.4)));
     float keyStrip=exp(-1.8*windowUV.x*windowUV.x-.22*windowUV.y*windowUV.y);
     vec2 lanes=vec2(p.x*102.+p.y*11.,p.y*4.8-p.x*.28);
     float strand=1.-smoothstep(.02,.16,abs(fract(lanes.x)-.5));
     float scratch=strand*step(.938,hash12(floor(lanes)))*smoothstep(.03,.28,fract(lanes.y))*(1.-smoothstep(.62,.98,fract(lanes.y)));
     float wornA=(1.-smoothstep(.002,.010,abs(p.y-.54+.28*p.x+.014*p.x*p.x)))*smoothstep(.15,.28,p.x)*(1.-smoothstep(.80,.97,p.x));
     float wornB=(1.-smoothstep(.001,.004,abs(p.y-.57+.30*p.x)))*smoothstep(.31,.48,p.x)*(1.-smoothstep(.71,.79,p.x));
     float scuff=(scratch+.45*wornA+.38*wornB)*(.27+.82*keyStrip+.25*abs(ray.x));
     outgoingLight=mix(outgoingLight,vec3(1.,.91,.93),.78*keyStrip)+scuff*.48;
     diffuseColor.a=clamp(.040+.39*keyStrip+.59*scuff,.03,.74);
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
function roastSkin(){
 let seed=7183;
 function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 const glaze=texture(768,512,(ctx,w,h)=>{
   ctx.fillStyle='#c47632';ctx.fillRect(0,0,w,h);
   // Blotched browning, soft grill contact, tiny blisters and rendered skin relief.
   for(let i=0;i<900;i++){
     const x=random()*w,y=random()*h,r=4+48*random();
     const col=i%4===0?'136,58,24':i%3===0?'255,193,96':'167,81,35';
     const stain=ctx.createRadialGradient(x,y,0,x,y,r);
     stain.addColorStop(0,'rgba('+col+',.33)');stain.addColorStop(1,'rgba('+col+',0)');
     ctx.fillStyle=stain;ctx.fillRect(x-r,y-r,r*2,r*2);
   }
   for(let n=0;n<9;n++){
     const x=32+n*87+17*Math.sin(n*3.1),y=370+34*Math.sin(n*2.7);
     ctx.save();ctx.translate(x,y);ctx.rotate(-.51+n%3*.13);ctx.scale(.72+.35*random(),2.4+2.1*random());
     const scar=ctx.createRadialGradient(0,0,0,0,0,10);
     scar.addColorStop(0,'#3d2018');scar.addColorStop(.33,'#632a15dc');scar.addColorStop(1,'#6b381800');
     ctx.fillStyle=scar;ctx.fillRect(-10,-10,20,20);ctx.restore();
   }
   for(let i=0;i<8700;i++){
     const x=random()*w,y=random()*h,r=.42+2.4*random();
     ctx.beginPath();ctx.ellipse(x,y,r,r*.72,random()*PI,0,2*PI);
     ctx.fillStyle=i%5===0?'rgba(83,33,14,.37)':'rgba(254,199,104,.32)';ctx.fill();
   }
 });
 const bumps=texture(256,256,(ctx,w,h)=>{
   ctx.fillStyle='#969696';ctx.fillRect(0,0,w,h);
   for(let i=0;i<1500;i++){const x=random()*w,y=random()*h,r=.55+2*random();
     const c=Math.round(35+100*random());ctx.fillStyle='rgb('+c+','+c+','+c+')';
     ctx.beginPath();ctx.ellipse(x,y,r,r*.72,0,0,PI*2);ctx.fill()}
 });
 return new T.MeshPhysicalMaterial({map:glaze,bumpMap:bumps,bumpScale:.014,roughness:.40,metalness:0,
   clearcoat:.37,clearcoatRoughness:.26,side:T.DoubleSide});
}
function wing(){
 const g=new T.Group(),skin=roastSkin();
 // Each cut has a different cross-section. Fold the wingtip under the flat,
 // with a full drumette meeting the wide two-bone section at the elbow.
 function section(rows,offset){
  const line=new T.CatmullRomCurve3(rows.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const xyz=[],uv=[],tri=[],steps=44,sides=36;
  for(let i=0;i<=steps;i++){
   const t=i/steps,k=t*(rows.length-1),j=Math.min(Math.floor(k),rows.length-2),f=k-j;
   const p=line.getPoint(t),d=line.getTangent(t),l=Math.hypot(d.x,d.y);
   const width=T.MathUtils.lerp(rows[j][3],rows[j+1][3],f),depth=T.MathUtils.lerp(rows[j][4],rows[j+1][4],f);
   for(let n=0;n<=sides;n++){
    const a=n/sides*2*PI,c=Math.cos(a),r=1+.028*Math.sin(6*a+6*t)+.016*Math.cos(11*a-8*t);
    xyz.push(p.x-d.y/l*width*c*r,p.y+d.x/l*width*c*r,p.z+depth*Math.sin(a)*r);
    uv.push(.065+t*.87,n/sides+offset);
    if(i<steps&&n<sides){const v=i*(sides+1)+n;tri.push(v,v+1,v+sides+1,v+1,v+sides+2,v+sides+1)}
   }
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(tri);geom.computeVertexNormals();mesh(g,geom,skin);
 }
 section([[-.98,-.12,0,.015,.02],[-.88,-.21,0,.19,.14],[-.57,-.27,0,.27,.19],[-.15,-.28,.02,.30,.22],[.32,-.25,.02,.28,.19],[.67,-.20,.01,.23,.17],[.84,-.09,0,.15,.13],[.86,-.01,0,.014,.02]],0);
 section([[.86,-.08,.02,.02,.02],[.75,-.09,.03,.17,.16],[.53,.02,.04,.185,.18],[.24,.20,.08,.25,.23],[-.07,.32,.12,.33,.30],[-.38,.36,.13,.36,.32],[-.62,.32,.10,.255,.22],[-.76,.25,.08,.12,.11],[-.83,.23,.07,.02,.025]],.05);
 section([[-.86,-.14,-.02,.02,.035],[-.96,-.19,-.03,.15,.13],[-1.01,-.34,-.04,.12,.09],[-.88,-.48,-.05,.105,.075],[-.60,-.55,-.05,.092,.059],[-.31,-.55,-.055,.061,.039],[-.08,-.50,-.06,.015,.012]],.10);
 // A continuous fold of browned skin spans the elbow and partly covers
 // the parallel bones, giving the silhouette its characteristic triangular web.
 section([[-.54,-.11,-.075,.02,.025],[-.37,-.05,-.07,.19,.10],[.02,-.015,-.055,.245,.14],[.40,-.025,-.035,.19,.15],[.69,-.08,-.02,.13,.11],[.78,-.11,-.015,.02,.02]],-.10);
 const bone=surface('#d8b087',.68,0);ball(g,.075,.065,.065,bone,-.79,.25,.07);
 g.rotation.z=.12;return g;
}
const fxClock={value:0};
function radiant(g,pearl,size,at,kind,phase){
 const mat=new T.ShaderMaterial({
   transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{time:fxClock,seed:{value:phase},star:{value:kind==='star'?1:0},pearl:{value:pearl?1:0}},
   vertexShader:`
    varying vec2 point;
    void main(){
      point=uv*2.-1.;
      vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
      center.xy+=position.xy*vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
      gl_Position=projectionMatrix*center;
    }`,
   fragmentShader:`
    varying vec2 point;uniform float time;uniform float seed;uniform float star;uniform float pearl;
    void main(){
      float r=length(point),angle=atan(point.y,point.x);
      vec3 spectral=.62+.38*cos(angle+time*.28+vec3(0.,2.2,4.45));
      vec3 glow=mix(vec3(1.,.59,.11),spectral,pearl);
      float alpha;
      if(star>.5){
        vec2 p=abs(point);
        float pulse=.66+.34*sin(time*2.45+seed);
        float crossRay=exp(-p.x*(48.+65.*p.y))*pow(max(0.,1.-p.y),1.3)
                     +exp(-p.y*(48.+65.*p.x))*pow(max(0.,1.-p.x),1.3);
        alpha=clamp(crossRay*pulse+exp(-r*r*65.)*.85,0.,1.);
        glow=mix(glow,vec3(1.,.995,.92),clamp(1.10-r,0.,1.));
      }else{
        float spread=exp(-16.*max(r-.44,0.)*max(r-.44,0.));
        float rays=.67+.33*pow(.5+.5*cos(18.*angle+seed+time*.26),5.);
        alpha=spread*(.76+.24*rays)*.56*(1.-smoothstep(.68,1.,r));
      }
      if(alpha<.007)discard;
      gl_FragColor=vec4(glow,alpha);
      #include <colorspace_fragment>
    }`
 });
 const o=mesh(g,new T.PlaneGeometry(size,size),mat,...at);
 o.name='memory-ball-'+kind;o.userData.excludeFromBounds=true;return o;
}
function memoryBall(pearlescent=false){
 const g=new T.Group();
 radiant(g,pearlescent,3.74,[0,0,-.11],'halo',1.7);
 // Integrate light along the chord through the sphere. The dense hot centre and
 // cooler corona emit their own colour independently of the studio lights.
 const plasma=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{clock:fxClock,pearl:{value:pearlescent?1:0}},
  vertexShader:`varying vec3 vn;varying vec3 eye;void main(){
   vec4 v=modelViewMatrix*vec4(position,1.);eye=-v.xyz;vn=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec3 vn;varying vec3 eye;uniform float clock,pearl;
   void main(){
    vec3 n=normalize(vn),v=normalize(eye);
    float chord=max(dot(n,v),0.);vec3 mid=n-v*chord;
    float density=0.;vec3 energy=vec3(0.);
    for(int i=0;i<10;i++){
     vec3 p=mid+v*chord*((float(i)+.5)*.2-1.);
     float r=length(p),t=clock*.38;
     float wave=sin(5.*p.x+3.*p.z+t+1.4*sin(4.*p.y-t));
     float mass=exp(-3.7*r*r)*(.96+.14*wave);
     vec3 hue=mix(vec3(1.,.34,.025),.50+.50*cos(3.*p.x-2.7*p.y+1.3*p.z+t+vec3(.4,2.55,4.5)),pearl);
     float core=exp(-5.8*r*r);vec3 hot=mix(hue,vec3(1.,.976,.90),core);
     energy+=mass*hot;density+=mass;
    }
    float intensity=density*chord*.20;
    float alpha=1.-exp(-5.8*intensity);
    vec3 emission=(energy/max(density,.001))*(.8+intensity*1.32);
    gl_FragColor=vec4(emission,alpha);
    #include <colorspace_fragment>
   }`
 });
 mesh(g,new T.SphereGeometry(.99,56,36),plasma);
 return g;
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
     float glint=pow(.5+.5*cos(band*.85),4.);
     outgoingLight=mix(vec3(.94,.93,.91),.46+.54*nacre,.22+.46*glint);
     outgoingLight+=.07*glint;
     #include <opaque_fragment>`);
 };
 // An embossed staggered dot matrix in local sheet coordinates stays on the stock
 // as the print turns. Derivatives fade it smoothly below pixel resolution.
 for(const mat of [stock,pearl]){
  const original=mat.onBeforeCompile;
  mat.onBeforeCompile=function(shader,renderer){
   original.call(this,shader,renderer);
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
   box(g,1.77,2.17,.036,finish);
   const sheet=g.children[0].geometry,vertex=sheet.attributes.position,coords=[];
   for(let i=0;i<vertex.count;i++)coords.push(vertex.getX(i),vertex.getY(i));
   sheet.setAttribute('sheetCoord',new T.Float32BufferAttribute(coords,2));
   const img=tile(g,1.58,1.55,n===6?whiteCore:emulsion,0,.17,.020);
   img.userData.print=n;
   const footer=texture(768,144,ctx=>{
    handwriting(ctx,'0'+n,13,29,1.28,n);handwriting(ctx,n===6?'12.19':story.tracks[n-1].date,[3,4].includes(n)?133:556,40,[3,4].includes(n)?.88:1.06,n+8);
   });
   const stamp=tile(g,1.59,.30,footer,0,-.82,.022);stamp.material.transparent=true;stamp.material.depthWrite=false;
   return g;
 }
 function composition(n){
   const g=new T.Group(),photo=print(n);g.add(photo);
   if(n===1){photo.rotation.set(-.055,-.17,.075);return g}
   const prop=({2:speaker,3:carousel,4:wing,5:memoryBall})[n]();g.add(prop);
   // Keep each cluster on two distinct depth planes. The full wing sits over the lower paper margin.
   const layouts={
     2:{photo:[.14,-.11,.93,.215,1.52],prop:[-.88,1.64,-.70,.13,.23,-.10,.86]},
     3:{photo:[-.14,.065,.88,-.20,1.55],prop:[1.03,-1.03,2.13,.12,-.24,.06,.66]},
     4:{photo:[-.095,.12,.09,.17,1.50],prop:[.91,-.93,1.11,.21,-.18,-.16,.86]},
     5:{photo:[-.08,-.07,.92,-.20,1.55],prop:[1.20,1.12,1.94,.17,.19,.18,.77]}
   };
   const a=layouts[n].photo,b=layouts[n].prop;
   photo.position.set(...a.slice(0,3));photo.rotation.set(-.035,.085,a[3]);photo.scale.setScalar(a[4]);
   prop.position.set(...b.slice(0,3));prop.rotation.set(...b.slice(3,6));prop.scale.setScalar(b[6]);
   return g;
 }
 const pages=Array.from({length:5},(_,i)=>composition(i+1)),stack=new T.Group();
 const stacked=Array.from({length:6},(_,i)=>{const m=print(i+1);stack.add(m);return m});
 const blank=print(6);return {jewel,pages,stack,stacked,blank,createMemoryBall:memoryBall,setTime:seconds=>{fxClock.value=seconds},lights:scene=>studioLights(scene,environment.texture)};
}
