// Keep the already-painted lettering on screen while the next layout is measured.
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let outgoing=null;
const entering=new Set();
function animated(node,frames,timing){
 const animation=node.animate(frames,timing);entering.add(animation);
 animation.finished.catch(()=>{}).finally(()=>entering.delete(animation));
}
export function holdCopy(element){
 if(element?.classList.contains('event-poster'))return null;
 if(!element||element.hidden||reduced.matches||getComputedStyle(element).visibility==='hidden')return null;
 const rect=element.getBoundingClientRect();if(rect.height<1||rect.width<1)return null;
 const old=element.cloneNode(true),original=[element,...element.querySelectorAll('*')],copies=[old,...old.querySelectorAll('*')];
 for(let i=0;i<original.length;i++){
  const source=original[i],target=copies[i],style=getComputedStyle(source);
  target.removeAttribute('id');target.removeAttribute('autofocus');
  for(const prop of ['font','font-weight','line-height','letter-spacing','text-align','text-shadow','font-style','color','margin','padding','display','max-width','text-wrap','opacity','background-color','border-radius']){
   target.style.setProperty(prop,style.getPropertyValue(prop));
  }
  if(target.tagName==='CANVAS'&&source.width){target.getContext('2d').drawImage(source,0,0);target.style.width=style.width;target.style.height=style.height}
  if(target.tagName==='VIDEO'){target.removeAttribute('src');target.hidden=true}
 }
 old.classList.add('scene-echo');old.inert=true;old.setAttribute('aria-hidden','true');
 Object.assign(old.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',maxWidth:'none',margin:0,boxSizing:'border-box',pointerEvents:'none',zIndex:3});
 outgoing?.remove();outgoing=old;document.body.append(old);
 return old;
}
export function revealCopy(old,element,from,to){
 for(const a of entering)a.cancel();entering.clear();
 if(reduced.matches){old?.remove();return}
 if(old){
  const bridge=from===8&&to===9;
  const replay=from===13&&to===0;
  const animation=old.animate([{opacity:1,transform:'none'},{opacity:.78,offset:.28},{opacity:0,transform:replay?'none':bridge?'translate(-7%,-10%) scale(.92)':'translateY(-22px) scale(.98)'}],{duration:replay?820:bridge?730:510,easing:'cubic-bezier(.3,0,.3,1)',fill:'forwards'});
  animation.finished.finally(()=>{old.remove();if(outgoing===old)outgoing=null});
 }
 if(!element||element.hidden||element.id==='mixCanvas')return;
 const children=element.id==='copy'?[...element.querySelectorAll(':scope > .meta,:scope > h1,.lines p,:scope > .music,:scope > button')]:[element];
 for(const [i,n] of children.entries()){
  if(!n.textContent.trim()&&!n.querySelector('canvas,video,img'))continue;
  const delay=(old?(from===8&&to===9?265:170):0)+i*52;
  animated(n,[{opacity:0},{opacity:1}],{duration:540,delay,easing:'cubic-bezier(.18,.65,.18,1)',fill:'backwards'});
 }
}

export function moveSurface(element,origin){
 if(reduced.matches||!origin?.width||!origin.height)return;
 const end=element.getBoundingClientRect();
 if(!end.width||!end.height)return;
 const x=origin.left+origin.width/2-end.left-end.width/2,y=origin.top+origin.height/2-end.top-end.height/2;
 const scale=Math.min(origin.width/end.width,origin.height/end.height);
 element.animate([{transform:'translate('+x+'px,'+y+'px) scale('+scale+')'},{transform:'none'}],{duration:640,easing:'cubic-bezier(.22,.68,.2,1)'});
}

// Carry the dedication's final character into the blank sixth print.
export function dedicationPoint(title){
 const node=title.lastChild;
 if(!node||node.nodeType!==Node.TEXT_NODE)return null;
 const index=node.data.lastIndexOf('你');if(index<0)return null;
 const range=document.createRange();range.setStart(node,index);range.setEnd(node,index+1);
 const box=range.getBoundingClientRect();return {x:box.x+box.width/2,y:box.y+box.height/2};
}
