// Package the same player and illustrations that the author sees, with only the latest
// capture and the five selected tracks. The resulting file has no origin or server state.
const appRoot = new URL('.', import.meta.url);
const fallbackFrames = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11];
const authorModules = new Set(['share-replay.js', 'memories.js']);
const scriptReference = /((?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*))(['"])(\.\.?\/[^'"\n]+\.js(?:\?[^'"\n]*)?)\2/g;
const stillExpression = /(['"])(?:\.\/)?art\/still-\1\s*\+\s*([\w$]+)\s*\+\s*(['"])\.webp\3/g;
const artworkReference = /(['"])((?:\.\/)?art\/[\w.\-/]+\.(?:jpe?g|webp|png|svg|json|avif|ktx2|hdr))\1/g;

function assetPath(reference, parent = 'index.html') {
  const url = new URL(reference, new URL(parent, appRoot));
  if (url.origin !== appRoot.origin || !url.pathname.startsWith(appRoot.pathname)) {
    throw new Error('分享素材需要放喺專輯資料夾入面。');
  }
  return url.pathname.slice(appRoot.pathname.length);
}

// Limit complete response bodies in flight, including fonts and model stills.
function replayReader(signal){
 let active=0;
 const waiting=[];
 return async path=>{
  if(active>=4)await new Promise(resolve=>waiting.push(resolve));else active++;
  try{
   for(let attempt=0;attempt<2;attempt++){
    try{
     if(signal?.aborted)throw signal.reason;
     const response=await fetch(new URL(path,appRoot),{cache:'no-cache',signal});
     if(response.ok)return await response.blob();
     if(response.status!==408&&response.status!==429&&response.status<500)break;
    }catch(error){if(signal?.aborted)throw error;if(attempt)throw new Error('未能讀取 '+path,{cause:error})}
    if(!attempt)await new Promise(resolve=>setTimeout(resolve,250));
   }
   throw new Error('未能讀取專輯素材：'+path);
  }finally{
   if(waiting.length)waiting.shift()();else active--;
  }
 };
}

function asData(blob,signal) {
  return new Promise((resolve, reject) => {
    if(signal?.aborted)return reject(signal.reason);
    const reader = new FileReader();
    const abort=()=>reader.abort();
    signal?.addEventListener('abort',abort,{once:true});
    reader.onloadend=()=>signal?.removeEventListener('abort',abort);
    reader.onabort=()=>reject(signal.reason);
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function embeddedMedia(url,signal) {
  if (typeof url === 'string' && url.startsWith('data:')) return url;
  const response = await fetch(url,{signal});
  if (!response.ok) throw new Error('未能讀取本次重溫嘅素材。');
  let blob=await response.blob();
  // Some static hosts label M4A as raw LATM. Offline data URLs need the MP4
  // container type explicitly, unlike streamed media which browsers can sniff.
  if(blob.type==='audio/mp4a-latm'&&await blob.slice(4,8).text()==='ftyp'){
    blob=blob.slice(0,blob.size,'audio/mp4');
  }
  return asData(blob,signal);
}

async function selectedTracks(values, ids,signal) {
  const tracks = Object.entries(values || {}).filter(([id, url]) => ids.test(id) && url);
  const entries = await Promise.all(tracks.map(async ([id, url]) => [id, await embeddedMedia(url,signal)]));
  return Object.fromEntries(entries);
}

// Keep the full soundtrack out of the HTML DOM and its UTF-16 serialization.
// Encode one track at a time into the offline file, yielding between reads.
async function songPacket(songs,signal) {
  const chunks=[];
  for(const [id,url] of Object.entries(songs||{})){
    if(!/^[0-6]$/.test(id)||!url)continue;
    const audio=await embeddedMedia(url,signal);
    chunks.push(new Blob([chunks.length?',':'',JSON.stringify(id),':',jsonForScript(audio)]));
  }
  return new Blob(['{',...chunks,'}']);
}

async function replaceAsync(source, pattern, replace) {
  const matches = [...source.matchAll(pattern)];
  const values = await Promise.all(matches.map(match => replace(...match)));
  let i = 0;
  return source.replace(pattern, () => values[i++]);
}

function jsonForScript(value) {
  // Imported photos, album text and module strings must stay inside the JSON script element.
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function openOfflineAlbum() {
  const packet = JSON.parse(document.querySelector('#replay-package').textContent);
  window.PATERSON_SHARED = packet.memory;
  window.PATERSON_ASSET = path => packet.assets[path.replace(/^\.\//, '')];
  const urls = new Map();

  // Install all module names together so dynamic imports and shared Three.js classes
  // continue to resolve to one instance even for a file:// document.
  const imports = {};
  for (const [name, source] of Object.entries(packet.modules)) {
    const blob = new Blob([source], {type:'text/javascript'});
    const url = URL.createObjectURL(blob);
    urls.set(name, url);
    imports['paterson/' + name] = url;
  }
  const importMap = document.createElement('script');
  importMap.type = 'importmap';
  importMap.textContent = JSON.stringify({imports});
  document.head.append(importMap);

  const entry = document.createElement('script');
  entry.type = 'module';
  entry.src = urls.get(packet.entry);
  document.body.append(entry);
}

// Prepare one reusable offline player before the share gesture. Split it at
// the photo so retakes replace only a small data URL, never the whole album.
export async function prepareReplay({photos,songs,signal}) {
  const read=replayReader(signal);
  const resources = new Map();
  function asset(path) {
    if (!resources.has(path)) resources.set(path, read(path).then(blob=>asData(blob,signal)));
    return resources.get(path);
  }

  async function stylesheet(path) {
    const original = await (await read(path)).text();
    const embedded = await replaceAsync(original, /@import\s+(?:url\(\s*)?['"]([^'"]+)['"]\s*\)?\s*;/gi,
      async (_, ref) => stylesheet(assetPath(ref, path)));
    return replaceAsync(embedded, /url\(\s*(['"]?)([^'")\n]*)\1\s*\)/gi, async (full, quote, ref) => {
      if (/^(?:data:|#)/.test(ref)) return full;
      return 'url("' + await asset(assetPath(ref, path)) + '")';
    });
  }

  const runtimeAssets = new Set();
  const modules = {};
  const visited = new Set();
  async function collect(path) {
    if (visited.has(path)) return;
    visited.add(path);
    // Preserve module linkage for the player, without bundling author-only workflows.
    if (authorModules.has(path)) {
      const source = await (await read(path)).text();
      const names = [...source.matchAll(/\bexport\s+(?:async\s+)?(?:function|class|const|let|var)\s+([\w$]+)/g)]
        .map(match => match[1]);
      modules[path] = 'function unavailable(){throw new Error("重溫版只供播放")}\n' +
        'export default unavailable;\n' +
        names.map(name => 'export const ' + name + '=unavailable;').join('\n');
      return;
    }
    const original = await (await read(path)).text();
    const pending = [];
    let code = original.replace(scriptReference, (_, prefix, quote, ref) => {
      const dependency = assetPath(ref, path);
      pending.push(collect(dependency));
      return prefix + JSON.stringify('paterson/' + dependency);
    });
    code = code.replace(stillExpression, (_, quote, value) => {
      for (const frame of fallbackFrames) {
        const path = 'art/still-' + frame + '.webp';
        runtimeAssets.add(path);
        pending.push(asset(path));
      }
      return "globalThis.PATERSON_ASSET('art/still-'+" + value + "+'.webp')";
    });
    code = code.replace(artworkReference, (_, quote, ref) => {
      const key = assetPath(ref, path);
      runtimeAssets.add(key);
      pending.push(asset(key));
      return 'globalThis.PATERSON_ASSET(' + JSON.stringify(key) + ')';
    });
    modules[path] = code;
    await Promise.all(pending);
  }

  const source = await (await read('index.html')).text();
  const doc = new DOMParser().parseFromString(source, 'text/html');
  doc.querySelector('link[rel=manifest]')?.remove();
  const entryNode = doc.querySelector('script[type="module"][src]');
  if (!entryNode) throw new Error('未能識別專輯播放器。');
  const entry = assetPath(entryNode.getAttribute('src'));
  entryNode.remove();
  const styleLinks = [...doc.querySelectorAll('link[rel="stylesheet"]')];
  const [trackPhotos, trackSongs] = await Promise.all([
    selectedTracks(photos,/^[1-5]$/,signal), songPacket(songs,signal),
    collect(entry),
    ...styleLinks.map(async link => {
      const style = doc.createElement('style');
      const path=assetPath(link.getAttribute('href'));
      style.textContent=await stylesheet(path);
      if(path==='album.css'){
        for(const file of ['B-OFL.txt','06-OFL.txt'])style.textContent+='\n/*\n'+await (await read('type-sampler/fonts/'+file)).text()+'\n*/';
      }
      link.replaceWith(style);
    })
  ]);

  const assets = {};
  await Promise.all([...runtimeAssets].map(async path => {assets[path] = await asset(path)}));
  // External media URLs and browser-local galleries are never needed for playback.
  const policy = doc.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = "default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data: blob:; connect-src data: blob:; base-uri 'none'; form-action 'none'";
  doc.head.prepend(policy);
  doc.title = '百德新街二周目 · 重溫';
  const data = doc.createElement('script');
  data.id = 'replay-package';
  data.type = 'application/json';
  data.textContent = jsonForScript({
    entry, modules, assets, memory:{photo:'@PATERSON_SHOT@', photos:trackPhotos, songs:'@PATERSON_MUSIC@'}
  });
  const bootstrap = doc.createElement('script');
  bootstrap.textContent = '(' + openOfflineAlbum.toString() + ')();';
  doc.body.append(data, bootstrap);
  const parts=doc.documentElement.outerHTML.split(/"@PATERSON_(?:SHOT|MUSIC)@"/);
  if(parts.length!==3)throw Error('未能識別重溫素材位置。');
  return replayBuilder(new Blob(['<!doctype html>\n',parts[0]]),new Blob([parts[1],trackSongs,parts[2]]));
}

function replayBuilder(before,after){
  return photo=>{
    if(!photo?.startsWith('data:image/'))throw Error('影咗相先可以分享重溫版。');
    return new File([before,jsonForScript(photo),after],
      '百德新街二周目-炫彩記憶球.html',{type:'text/html'});
  };
}

export async function shareReplay({photo,photos,songs}){
  if(!photo)throw Error('影咗相先可以分享重溫版。');
  const [build,picture]=await Promise.all([prepareReplay({photos,songs}),embeddedMedia(photo)]);
  return build(picture);
}
