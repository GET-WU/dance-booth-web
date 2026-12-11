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
 Object.assign(frame.style,{position:'fixed',left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px',pointerEvents:'none',zIndex:3});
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

// Carry the dedication's final character into the blank sixth print.
export function dedicationPoint(title){
 const node=title.lastChild;
 if(!node||node.nodeType!==Node.TEXT_NODE)return null;
 const index=node.data.lastIndexOf('你');if(index<0)return null;
 const range=document.createRange();range.setStart(node,index);range.setEnd(node,index+1);
 const box=range.getBoundingClientRect();return {x:box.x+box.width/2,y:box.y+box.height/2};
}
