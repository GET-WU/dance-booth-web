import {cloudConfig} from './cloud-config.js';
const $ = (selector) => document.querySelector(selector);
const camera = $("#camera"),
  player = $("#player"),
  nav = $("nav"),
  still = $("#still");
let generation = 0,
  stream,
  item,
  mediaURL,
  unlocked = false,
  started = false;
async function api(url, options = {}) {
  if (cloudConfig) return (await import("./cloud.js")).cloudRequest(url, options);
  const response = await fetch(url, {
    ...options,
    headers: { "X-Booth": "1", ...options.headers },
  });
  if (!response.ok)
    throw Error(
      (await response.json().catch(() => ({}))).error ||
        "网络连接失败，请重试。",
    );
  return response.json();
}
function status(message = "", retry = false) {
  $("#message").textContent = message;
  $("#status").hidden = !message;
  $("#retry").hidden = !retry;
}
function stopCamera() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  camera.srcObject = null;
}
function show(panel) {
  for (const id of ["studio", "watch", "library"])
    $("#" + id).hidden = id !== panel;
  nav.hidden = !unlocked;
  $("#shoot").setAttribute(
    "aria-current",
    panel === "studio" ? "page" : "false",
  );
  $("#browse").setAttribute(
    "aria-current",
    panel === "library" ? "page" : "false",
  );
}
function reset() {
  generation++;
  stopCamera();
  player.onended = null;
  player.pause();
  player.removeAttribute("src");
  player.load();
  if (mediaURL) URL.revokeObjectURL(mediaURL);
  mediaURL = null;
  item = null;
  $("#shutter").hidden = true;
  $("#review").hidden = true;
  still.hidden = true;
  still.width = 1;
  still.height = 1;
  $("#choices").hidden = true;
  $("#retry-upload").hidden = true;
  $("#save-status").textContent = "";
  $(".lens").hidden = false;
  $("#cards").replaceChildren();
  status();
}
function frameReady(video) {
  return new Promise((resolve, reject) => {
    let frameId;
    const timeout = setTimeout(() => {
      if (frameId != null) video.cancelVideoFrameCallback(frameId);
      clearInterval(poll);
      reject(Error("相机还没有返回画面，请重新拍摄。"));
    }, 8000);
    function ready() {
      clearTimeout(timeout);
      clearInterval(poll);
      resolve();
    }
    const poll = setInterval(() => {
      if (
        !video.requestVideoFrameCallback &&
        video.readyState >= 2 &&
        video.videoWidth
      )
        ready();
    }, 50);
    if (video.requestVideoFrameCallback)
      frameId = video.requestVideoFrameCallback(ready);
  });
}
async function shoot(auto = false) {
  reset();
  show("studio");
  const run = generation;
  try {
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error("请用手机浏览器打开 HTTPS 地址。");
    const facingMode = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
      ? { exact: "user" }
      : { ideal: "user" };
    const acquired = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode, width: { ideal: 720 }, height: { ideal: 960 } },
    });
    if (run !== generation) {
      acquired.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = acquired;
    camera.srcObject = stream;
    await camera.play();
    await frameReady(camera);
    if (run !== generation) return;
    if (auto) {
      const claim = await api("/api/start", { method: "POST" });
      if (run !== generation) return;
      started = true;
      if (claim.first) {
        capture();
        await render(true);
        return;
      }
    }
    $("#shutter").hidden = false;
  } catch (e) {
    if (run !== generation) return;
    stopCamera();
    const messages = {
      NotAllowedError: "请在浏览器设置中允许使用相机。",
      NotFoundError: "没有找到前置相机。",
      OverconstrainedError: "没有找到前置相机。",
      NotReadableError: "相机正在被占用。",
    };
    status(messages[e.name] || e.message, true);
  }
}
function capture() {
  const ratio = Math.min(
    1,
    800 / Math.max(camera.videoWidth, camera.videoHeight),
  );
  still.width = Math.round(camera.videoWidth * ratio);
  still.height = Math.round(camera.videoHeight * ratio);
  const ctx = still.getContext("2d");
  ctx.translate(still.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(camera, 0, 0, still.width, still.height);
  stopCamera();
  $("#shutter").hidden = true;
  $(".lens").hidden = true;
}
async function render(auto) {
  const run = generation;
  $("#review").hidden = true;
  still.hidden = true;
  status("正在抠出大头…");
  try {
    const { cutHead, compose } = await import("./render.js");
    if (run !== generation) return;
    const head = await cutHead(still);
    if (run !== generation) return;
    still.width = 1;
    const blob = await compose(head, (percent) => {
      if (run !== generation) throw Error("本次拍摄已结束");
      status("正在合成 · " + percent + "%");
    });
    if (run !== generation) return;
    const file = new File([blob], "大头舞厅.mp4", { type: "video/mp4" });
    item = {
      id: crypto.randomUUID(),
      file,
      auto,
      ended: false,
      saved: false,
      busy: false,
    };
    show("watch");
    mediaURL = URL.createObjectURL(blob);
    player.src = mediaURL;
    $("#download").href = mediaURL;
    $("#choices").hidden = auto;
    $("#publish").disabled = false;
    $("#publish").textContent = "发布到作品库";
    $("#share").hidden = !navigator.canShare?.({ files: [file] });
    player.onended = () => {
      if (item?.auto) {
        item.ended = true;
        if (item.saved) libraryAfterFirst();
      }
    };
    if (auto) publish();
    player.muted = false;
    try {
      await player.play();
    } catch {
      if (run === generation) {
        player.muted = true;
        await player.play().catch(() => {});
      }
    }
  } catch (e) {
    if (run === generation) status(e.message, true);
  }
}
async function publish() {
  const current = item;
  if (!current || current.busy || current.saved) return;
  current.busy = true;
  $("#retry-upload").hidden = true;
  $("#publish").disabled = true;
  $("#save-status").textContent = "正在上传…";
  try {
    await api("/api/works/" + current.id, {
      method: "PUT",
      headers: { "Content-Type": "video/mp4" },
      body: current.file,
    });
    if (current !== item) return;
    current.saved = true;
    $("#publish").textContent = "已发布";
    $("#save-status").textContent = "已存入作品库";
    if (current.auto) {
      if (current.ended) await libraryAfterFirst();
    } else {
      unlocked = true;
      show("watch");
    }
  } catch (e) {
    if (current === item) {
      $("#save-status").textContent = "上传失败 · " + e.message;
      $("#retry-upload").hidden = !current.auto;
      $("#publish").disabled = false;
    }
  } finally {
    current.busy = false;
  }
}
async function libraryAfterFirst() {
  unlocked = true;
  await library();
}
function addCard({ url, time, filename, download }) {
  const article = document.createElement("article"),
    video = document.createElement("video");
  video.controls = true;
  video.playsInline = true;
  video.preload = "metadata";
  video.src = url;
  const footer = document.createElement("footer"),
    date = document.createElement("time"),
    link = document.createElement("a");
  date.dateTime = new Date(time).toISOString();
  date.textContent = new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(time);
  link.textContent = "下载";
  link.href = download || url;
  link.download = filename;
  footer.append(date, link);
  article.append(video, footer);
  $("#cards").append(article);
}
async function library() {
  if (!unlocked) return;
  reset();
  const run = generation;
  show("library");
  $("#total").textContent = "读取中…";
  try {
    const works = await api("/api/works");
    if (run !== generation) return;
    for (const work of works)
      addCard({
        url: work.url || "/api/media/" + work.id,
        download: work.download,
        time: work.time,
        filename: work.id + ".mp4",
      });
    $("#total").textContent = works.length + " 部";
  } catch (e) {
    if (run === generation) $("#total").textContent = e.message;
  }
}
async function boot() {
  const token = new URLSearchParams(location.hash.slice(1)).get("invite");
  async function join() {
    return token
      ? api("/api/join", { method: "POST", body: token })
      : api("/api/session");
  }
  try {
    const session = navigator.locks
      ? await navigator.locks.request("booth-join", join)
      : await join();
    if (token) history.replaceState(null, "", location.pathname);
    unlocked = session.finished;
    started = session.started;
    if (unlocked) await library();
    else await shoot(!started);
  } catch (e) {
    show("studio");
    status(e.message);
  }
}
$("#shutter").onclick = () => {
  if (!stream) return;
  capture();
  still.hidden = false;
  $("#review").hidden = false;
};
$("#confirm").onclick = () => render(false);
$("#retake").onclick = () => shoot(false);
$("#shoot").onclick = () => shoot(false);
$("#retry").onclick = () => shoot(!started);
$("#browse").onclick = library;
$("#publish").onclick = publish;
$("#retry-upload").onclick = publish;
$("#share").onclick = async () => {
  try {
    await navigator.share({ files: [item.file] });
  } catch (e) {
    if (e.name !== "AbortError")
      $("#save-status").textContent = "分享未完成，可以保存到手机。";
  }
};
window.addEventListener("pagehide", reset);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) boot();
});
await boot();
