import {FilesetResolver, ImageSegmenter} from './vendor/vision/vision_bundle.mjs';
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
  if (!selected) throw Error('未睇清你個樣，望住鏡頭再影一次。');
  return selected;
}

async function createSegmenter() {
  const files = await FilesetResolver.forVisionTasks(new URL('./vendor/vision/wasm',import.meta.url).href);
  return ImageSegmenter.createFromOptions(files, {
    baseOptions: {modelAssetPath: new URL('./vendor/vision/head.tflite',import.meta.url).href}, runningMode: 'IMAGE',
    outputCategoryMask: true, outputConfidenceMasks: false
  });
}

let ready;
export function warmHead(){
  return ready ||= createSegmenter().catch(error=>{ready=null;throw error});
}

export async function cutHead(photo){
  const model=await warmHead();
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
  } finally { ready=null; model.close(); }
}
