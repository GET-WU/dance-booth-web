// Values are offsets from the authored pose: percent of screen width, then degrees.
const key='paterson-replay:pose:v1';
export const neutral=[0,0,0,0,0,0];
export function poseSettings(){
 let saved={};
 if(!window.PATERSON_SHARED){
  try{const value=JSON.parse(localStorage.getItem(key));if(value&&typeof value==='object'&&!Array.isArray(value))saved=value}catch{}
 }
 let current=-1,draft=null;
 const copy=value=>JSON.parse(JSON.stringify(value));
 function confirmed(page){return saved[page]??(page===12?saved[11]:null)??{}}
 return {
  values(page){return page===current?draft:confirmed(page)},
  begin(page){current=page;draft=copy(confirmed(page))},
  change(id,values){draft[id]=values},
  reset(){draft={}},
  confirm(){const next={...saved,[current]:copy(draft)};localStorage.setItem(key,JSON.stringify(next));saved=next},
  export(){return JSON.stringify({version:1,unit:'viewport-width-percent/degrees',pages:saved})}
 };
}
