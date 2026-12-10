import {FilesetResolver, ImageSegmenter} from './vendor/vision_bundle.mjs';
import {Input, BlobSource, MP4, CanvasSink, Output, BufferTarget, Mp4OutputFormat, CanvasSource,
  EncodedPacketSink, EncodedAudioPacketSource, getFirstEncodableVideoCodec} from './vendor/mediabunny.mjs';

function surface(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Isolate one connected head so that hair or skin from a bystander stays out.
function selectHead(labels, w, h) {
  const visited = new Uint8Array(labels.length);
  const queue = new Int32Array(labels.length);
  let selected, score = 0;
  function enqueue(i, tail) {
    if (visited[i] || (labels[i] !== 1 && labels[i] !== 3)) return tail;
    visited[i] = 1; queue[tail] = i;
    return tail + 1;
  }
  for (let i = 0; i < labels.length; i++) {
    let end = enqueue(i, 0);
    if (!end) continue;
    let faces = 0, left = w, right = 0, top = h, bottom = 0;
    for (let start = 0; start < end; start++) {
      const pos = queue[start], x = pos % w, y = Math.floor(pos / w);
      if (labels[pos] === 3) faces++;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      if (x > 0) end = enqueue(pos - 1, end);
      if (x + 1 < w) end = enqueue(pos + 1, end);
      if (y > 0) end = enqueue(pos - w, end);
      if (y + 1 < h) end = enqueue(pos + w, end);
    }
    const centerDistance = Math.abs((left + right) / w - 1);
    const rank = faces / (1 + centerDistance);
    if (faces > w * h * 0.002 && rank > score) {
      score = rank; selected = {indices: queue.slice(0, end), left, right, top, bottom};
    }
  }
  if (!selected) throw Error('没有识别到清晰的正脸，请面向镜头再拍一次。');
  return selected;
}

export async function cutHead(photo) {
  const files = await FilesetResolver.forVisionTasks(new URL('./vendor/wasm',import.meta.url).href);
  const model = await ImageSegmenter.createFromOptions(files, {
    baseOptions: {modelAssetPath: new URL('./vendor/head.tflite',import.meta.url).href}, runningMode: 'IMAGE',
    outputCategoryMask: true, outputConfidenceMasks: false
  });
  try {
    let head;
    model.segment(photo, result => {
      const mask = result.categoryMask, w = mask.width, h = mask.height;
      const {indices, left, right, top, bottom} = selectHead(mask.getAsUint8Array(), w, h);
      const alpha = surface(w, h), ctx = alpha.getContext('2d');
      const pixels = ctx.createImageData(w, h);
      for (const i of indices) pixels.data[i * 4 + 3] = 255;
      ctx.putImageData(pixels, 0, 0);
      const sx = photo.width / w, sy = photo.height / h;
      head = surface(Math.ceil((right - left + 1) * sx), Math.ceil((bottom - top + 1) * sy));
      const out = head.getContext('2d');
      out.drawImage(photo, -left * sx, -top * sy);
      out.globalCompositeOperation = 'destination-in';
      out.drawImage(alpha, -left * sx, -top * sy, photo.width, photo.height);
    });
    return head;
  } finally { model.close(); }
}

function poseAt(keys, time, cursor) {
  while (cursor.i + 1 < keys.length && keys[cursor.i + 1][0] <= time) cursor.i++;
  const a = keys[cursor.i], b = keys[cursor.i + 1] || a;
  const mix = b === a ? 0 : Math.max(0, (time - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((v, i) => v + (b[i + 1] - v) * mix);
}

async function asset(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error('模板读取失败，请重试。');
  return response;
}

export async function compose(head, progress) {
  const manifest = await (await asset('./template/track.json')).json();
  const input = new Input({formats: [MP4], source: new BlobSource(await (await asset('./template/' + manifest.video)).blob())});
  let output;
  try {
    const track = await input.getPrimaryVideoTrack(), audio = await input.getPrimaryAudioTrack();
    const duration = await input.computeDuration();
    const canvas = surface(track.displayWidth, track.displayHeight), ctx = canvas.getContext('2d');
    const bitrate = 2400000;
    const codec = await getFirstEncodableVideoCodec(['avc', 'vp9'], {width: canvas.width, height: canvas.height, bitrate});
    if (!codec || !await track.canDecode()) throw Error('当前浏览器无法合成视频，请用新版 Safari 或 Chrome 打开。');
    output = new Output({format: new Mp4OutputFormat(), target: new BufferTarget()});
    const source = new CanvasSource(canvas, {codec, bitrate});
    output.addVideoTrack(source);
    const sound = audio && new EncodedAudioPacketSource(await audio.getCodec());
    if (sound) output.addAudioTrack(sound);
    await output.start();
    const cursor = {i: 0};
    async function drawFrames() {
      for await (const frame of new CanvasSink(track, {poolSize: 1}).canvases()) {
        ctx.drawImage(frame.canvas, 0, 0);
        const [x, y, height, degrees] = poseAt(manifest.keyframes, frame.timestamp, cursor);
        const width = height * head.width / head.height;
        ctx.save(); ctx.translate(x, y); ctx.rotate(degrees * Math.PI / 180);
        ctx.drawImage(head, -width / 2, -height, width, height); ctx.restore();
        await source.add(frame.timestamp, frame.duration);
        progress(Math.min(99, Math.round((frame.timestamp + frame.duration) * 100 / duration)));
      }
      source.close();
    }
    async function copyAudio() {
      if (!sound) return;
      const decoderConfig = await audio.getDecoderConfig();
      for await (const packet of new EncodedPacketSink(audio).packets()) await sound.add(packet, {decoderConfig});
      sound.close();
    }
    await Promise.all([drawFrames(), copyAudio()]);
    await output.finalize();
    return new Blob([output.target.buffer], {type: 'video/mp4'});
  } finally {
    if (output?.state === 'started') await output.cancel();
    input.dispose();
  }
}
