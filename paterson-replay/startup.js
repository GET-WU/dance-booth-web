// Media are kept encoded. Both audio decks and the video decoder can seek in the
// downloaded blobs without another HTTP Range request (including on Safari).
export async function downloadMedia(url, type, progress) {
  const response = await fetch(url, {cache: 'force-cache'});
  if (!response.ok || response.status === 206) throw Error('媒體未下載完整。');
  const total = Number(response.headers.get('Content-Length'));
  const reader = response.body?.getReader();
  let blob;
  if (reader) {
    const chunks = [];
    let received = 0;
    try {
      for (;;) {
        const {done, value} = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        if (total) progress(Math.min(.99, received / total));
      }
    } finally { reader.releaseLock(); }
    blob = new Blob(chunks, {type});
  } else {
    const data = await response.blob();
    blob = data.slice(0, data.size, type);
  }
  if (!blob.size) throw Error('媒體檔案係空嘅。');
  return URL.createObjectURL(blob);
}

// The percentage measures readiness across tasks, including model initialisation.
// Successful tasks survive a retry, so an interrupted song never restarts the album download.
export async function loadAlbum(tasks) {
  const status = document.getElementById('loadStatus');
  const retry = document.getElementById('loadRetry');
  const meter = document.getElementById('loadMeter');
  const label = document.getElementById('loadPercent');
  const fractions = tasks.map(() => 0);
  const finished = new Set();
  function update(i, fraction) {
    fractions[i] = fraction;
    const average = fractions.reduce((a, b) => a + b, 0) / tasks.length;
    const percent = finished.size === tasks.length ? 100 : Math.min(99, Math.floor(100 * average));
    meter.value = percent;
    label.textContent = percent + '%';
  }
  while (finished.size < tasks.length) {
    const results = await Promise.allSettled(tasks.map(async (task, i) => {
      if (finished.has(i)) return;
      update(i, 0);
      await task(value => update(i, Math.min(1, Math.max(0, value))));
      finished.add(i);
      update(i, 1);
    }));
    if (finished.size === tasks.length) return;
    console.warn('專輯未載入完整', results.filter(r => r.status === 'rejected').map(r => r.reason));
    status.textContent = '載入中斷咗';
    retry.hidden = false;
    await new Promise(resolve => retry.addEventListener('click', resolve, {once:true}));
    retry.hidden = true;
    status.textContent = '撈緊隻碟…';
  }
}
