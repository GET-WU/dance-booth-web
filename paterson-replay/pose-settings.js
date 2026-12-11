// Positions use viewport width, rotations use degrees, and uniform size uses percent.
const key='paterson-replay:pose:v2:9.8';
export const neutral=[0,0,0,0,0,0,100];
const released={
 0:{sleeve:[0,0,0,1,-2,0,100]},
 1:{sleeve:[4.5,0,0,0,0,0,100]},
 3:{sleeve:[0,0,0,1,22,0,100]},
 4:{print:[-11.5,-6,-22.5,-7,7,-1,100],prop:[20,-2,43.5,-20,-33,-17,100]},
 5:{print:[0,0,0,-4,9,6,100],prop:[0.5,-5,0,30,32,-26,110]},
 6:{print:[15.5,4.5,0,-9,-20,-12,100],prop:[-27.5,-8,73.5,-16,52,-34,112]},
 7:{print:[0,5.5,0,0,7,19,100],prop:[6,-5,0,0,0,0,95]},
 9:{track1:[2.5,-3.5,48,0,0,0,100]},
 10:{print:[0,0,0,4,-13,1,100]},
 13:{orb:[0.5,-12.5,3,0,0,0,72],print:[6,-7,0,22,-12,12,100]}
};
function normalize(pages){
 const result={};
 for(const [page,items] of Object.entries(pages||{})){
  if(!/^([0-9]|1[0-3])$/.test(page)||!items||typeof items!=='object')continue;
  result[page]={};
  for(const [id,v] of Object.entries(items)){
   if(!Array.isArray(v)||![6,7].includes(v.length)||!v.every(Number.isFinite))continue;
   result[page][id]=[...v.slice(0,6),Math.max(10,Math.min(300,v[6]??100))];
  }
 }
 return result;
}
const defaults=normalize(released);
export function poseSettings(){
 let saved={};
 if(!window.PATERSON_SHARED){
  try{saved=normalize(JSON.parse(localStorage.getItem(key)))}catch{}
 }
 const effective={...defaults};
 for(const [page,items] of Object.entries(saved))effective[page]={...defaults[page],...items};
 let current=-1,draft=null;
 const copy=value=>JSON.parse(JSON.stringify(value));
 function confirmed(page){return effective[page]??(page===12?effective[11]:null)??{}}
 return {
  values(page){return page===current?draft:confirmed(page)},
  begin(page){current=page;draft=copy(confirmed(page))},
  change(id,values){draft[id]=values},
  reset(){draft=copy(defaults[current]||{})},
  confirm(){const next={...saved,[current]:copy(draft)};localStorage.setItem(key,JSON.stringify(next));saved=next;effective[current]=next[current]},
  export(){return JSON.stringify({version:2,unit:'viewport-width-percent/degrees/size-percent',pages:effective})}
 };
}
