// Cache only the fast-start MP4 header and the opening seconds of each song.
// The rest stays a native, seekable HTTP stream. No full-track decode on mobile.
const bytesToWarm=192*1024;
const directory=new URL('music/',self.registration.scope);
const cacheName='paterson-music-starts-10.1';
const pending=new Map();
function isSong(url){
 if(!url.startsWith(directory.href))return false;
 const parsed=new URL(url);
 return parsed.origin===directory.origin&&parsed.pathname.startsWith(directory.pathname)
  &&/^(opening|0[1-5]|ending)\.m4a$/.test(parsed.pathname.slice(directory.pathname.length))
  &&parsed.search==='?v=10.1';
}
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));

async function prefetch(url){
 const cache=await caches.open(cacheName);
 if(await cache.match(url))return;
 const res=await fetch(url,{headers:{Range:'bytes=0-'+(bytesToWarm-1)},priority:'low'});
 const range=/^bytes 0-(\d+)\/(\d+)$/.exec(res.headers.get('Content-Range')||'');
 if(res.status!==206||!range||Number(range[1])+1!==Math.min(bytesToWarm,Number(range[2]))){
  await res.body?.cancel();return;
 }
 const bytes=await res.arrayBuffer();
 if(bytes.byteLength!==Number(range[1])+1)return;
 await cache.put(url,new Response(bytes,{headers:{'X-Track-Size':range[2]}}));
}
self.addEventListener('message',event=>{
 const url=event.data?.warm;
 if(typeof url!=='string'||!isSong(url)||pending.has(url))return;
 const task=prefetch(url).catch(()=>{}).finally(()=>pending.delete(url));
 pending.set(url,task);event.waitUntil(task);
});

async function fromStart(request){
 const value=request.headers.get('Range');
 const range=value===null?null:/^bytes=(\d+)-(\d*)$/.exec(value);
 if((value&&!range)||Number(range?.[1]||0)>=bytesToWarm)return fetch(request);
 // Never hold an audible cue waiting for a speculative download.
 const entry=await caches.match(request.url,{cacheName}).catch(()=>null);
 if(!entry)return fetch(request);
 const total=Number(entry.headers.get('X-Track-Size'));
 const start=Number(range?.[1]||0),end=range?.[2]?Math.min(Number(range[2]),total-1):total-1;
 if(end<start||start>=total)return fetch(request);
 const prefix=new Uint8Array(await entry.arrayBuffer());
 if(start>=prefix.length)return fetch(request);
 const headers={'Content-Type':'audio/mp4','Content-Length':String(end-start+1),'Accept-Ranges':'bytes'};
 if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+total;
 const init={status:range?206:200,headers};
 if(end<prefix.length)return new Response(prefix.subarray(start,end+1),init);
 // Deliver the cached bytes before opening the continuation request.
 const abort=new AbortController();
 let reader,skip=0,remaining=end-prefix.length+1;
 const body=new ReadableStream({
  start(controller){controller.enqueue(prefix.subarray(start))},
  async pull(controller){
   if(!reader){
    const rest=await fetch(request.url,{headers:{Range:'bytes='+prefix.length+'-'+end},signal:abort.signal});
    const expected='bytes '+prefix.length+'-'+end+'/'+total;
    if(rest.status===200)skip=prefix.length;
    else if(rest.status!==206||rest.headers.get('Content-Range')!==expected){
     await rest.body?.cancel();throw Error('Unexpected audio range');
    }
    reader=rest.body.getReader();
   }
   while(remaining){
    const {done,value}=await reader.read();
    if(done)throw Error('Incomplete audio range');
    const offset=Math.min(skip,value.length);skip-=offset;
    const chunk=value.subarray(offset,offset+remaining);
    if(!chunk.length)continue;
    controller.enqueue(chunk);remaining-=chunk.length;break;
   }
   if(!remaining){controller.close();await reader.cancel()}
  },
  cancel(){abort.abort();return reader?.cancel().catch(()=>{})}
 });
 return new Response(body,init);
}
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET'&&isSong(event.request.url))event.respondWith(fromStart(event.request));
});
