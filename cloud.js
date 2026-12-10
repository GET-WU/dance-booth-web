import {supabase} from './vendor/supabase.js';
import {cloudConfig} from './cloud-config.js';

const client = supabase.createClient(cloudConfig.url, cloudConfig.key, {
  auth: {storageKey: 'dance-booth-' + new URL(cloudConfig.url).hostname, detectSessionInUrl:false}
});
const bucket = client.storage.from('dance-booth');
function check(result) {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
async function session(invite) {
  let {session} = check(await client.auth.getSession());
  if (!session) {
    if (!invite) throw Error('请扫描现场二维码进入');
    session = check(await client.auth.signInAnonymously()).session;
    if (!session) throw Error('访客登录未完成，请重新扫码。');
  }
  return check(await client.rpc('booth_session', {invite_token:invite}));
}
async function publish(id, file) {
  const {session} = check(await client.auth.getSession());
  if (!session) throw Error('请重新扫码进入。');
  const path = session.user.id + '/' + id + '.mp4';
  const upload = await bucket.upload(path, file, {contentType:'video/mp4',upsert:false});
  // A retry may find that the first upload already completed. The DB verifies ownership.
  const finished = await client.rpc('booth_finish', {work_id:id});
  if (finished.error && upload.error) throw Error(upload.error.message);
  return check(finished);
}
async function catalog() {
  const rows = check(await client.rpc('booth_works'));
  if (!rows.length) return [];
  const signed = check(await bucket.createSignedUrls(rows.map(r=>r.path),3600));
  const urls = new Map(signed.map(row=>[row.path,row.signedUrl]));
  return rows.map(({path,time})=>{
    const url = urls.get(path);
    if (!url) throw Error('作品链接已失效，请刷新列表。');
    const name = path.split('/').pop();
    const download = new URL(url);
    download.searchParams.set('download', name);
    return {id:name.slice(0,-4),time:Number(time),url,download:download.href};
  });
}
export async function cloudRequest(url, options) {
  if (url === '/api/join') return session(options.body);
  if (url === '/api/session') return session(null);
  if (url === '/api/start') return check(await client.rpc('booth_start'));
  if (url === '/api/works') return catalog();
  if (url.startsWith('/api/works/') && options.method === 'PUT')
    return publish(url.slice('/api/works/'.length), options.body);
  throw Error('无法识别的作品库请求');
}
