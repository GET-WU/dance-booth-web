import {neutral} from './pose-settings.js?v=9.9';

const titles=['封面','打開唱片盒','日期倒數','01 入群第一首歌','02 百德新街估歌仔','03 旋轉木馬','04 18 蚊雞翼','05 濕趴家人','其實我知','猿糞真係好神奇','06 炫彩記憶球','相機取景','拍立得顯影','結尾'];
const axes=['X','Y','Z'];
const options=items=>items.map(([id,label])=>new Option(label,id));
export function mountPoseEditor(settings,renderer,visit){
 const panel=document.createElement('section');
 panel.className='pose-panel';panel.setAttribute('aria-label','正位調整');
 panel.innerHTML=`<div class="pose-bar"><b>正位調整</b><button type="button" class="pose-fold" aria-expanded="true">收起</button></div>
 <div class="pose-body"><div class="pose-selects"><label>頁面<select class="pose-page"></select></label><label>物件<select class="pose-object"></select></label></div>
 <div class="pose-axes"></div><div class="pose-actions"><button class="pose-export">複製全部擺位</button><button class="pose-reset">完全復位</button><button class="pose-save">確認</button></div><output class="pose-message" aria-live="polite"></output></div>`;
 document.body.append(panel);
 const find=selector=>panel.querySelector(selector);
 const pages=find('.pose-page'),objects=find('.pose-object'),fields=find('.pose-axes'),message=find('.pose-message');
 pages.append(...options(titles.map((name,i)=>[i,name])));
 let page,dirty=false;
 function renderValues(){
  const values=settings.values(page)[objects.value]||neutral;
  fields.querySelectorAll('input').forEach((input,i)=>{
   input.value=values[i];input.parentNode.querySelector('output').textContent=values[i]+(i>=3&&i<6?'°':'%');
  });
 }
 for(const [group,title] of ['位置','旋轉','大小'].entries()){
  const box=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent=title;box.append(legend);
  const size=group===2;
  (size?['等比']:axes).forEach((axis,j)=>{
   const label=document.createElement('label'),index=group*3+j;
   label.innerHTML='<span>'+axis+'</span><input type="range"><output></output>';
   const input=label.querySelector('input'),limit=group?180:100;
   Object.assign(input,{min:size?10:-limit,max:size?300:limit,step:group?1:.5});
   input.setAttribute('aria-label',title+' '+axis);
   input.oninput=()=>{
    const next=[...(settings.values(page)[objects.value]||neutral)];
    next[index]=Number(input.value);settings.change(objects.value,next);
    dirty=true;message.textContent='';renderValues();
   };box.append(label);
  });fields.append(box);
 }
 function openPage(n){
  page=n;pages.value=String(n);settings.begin(n);visit(n);dirty=false;
  const entries=renderer?.layoutItems(n)||[];
  objects.replaceChildren(...options(entries));
  const empty=!entries.length;
  objects.disabled=empty;fields.hidden=empty;find('.pose-reset').disabled=empty;find('.pose-save').disabled=empty;
  message.textContent=renderer?(empty?'呢頁冇 3D 物件。':''):'呢部瀏覽器未能開啟 3D 預覽。';
  renderValues();
 }
 pages.onchange=()=>{const next=Number(pages.value);
  if(dirty&&!window.confirm('未確認呢頁嘅擺位。放棄改動，轉去另一頁？')){pages.value=String(page);return}
  openPage(next);
 };
 objects.onchange=renderValues;
 find('.pose-reset').onclick=()=>{settings.reset();renderValues();dirty=true;message.textContent='成頁已復位，撳確認儲存。'};
 find('.pose-save').onclick=()=>{try{settings.confirm();dirty=false;message.textContent='已儲存呢頁擺位。'}catch{message.textContent='未能儲存。請檢查瀏覽器儲存空間。'}};
 find('.pose-fold').onclick=e=>{
  const body=find('.pose-body');body.hidden=!body.hidden;e.currentTarget.textContent=body.hidden?'展開':'收起';
  e.currentTarget.setAttribute('aria-expanded',String(!body.hidden));
 };
 find('.pose-export').onclick=async()=>{
  const data=settings.export();
  try{await navigator.clipboard.writeText(data);message.textContent='已複製所有已確認嘅擺位。'}
  catch{window.prompt('複製已確認嘅擺位',data)}
 };
 openPage(0);
}
