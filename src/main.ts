import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { Activity, FireworkMode, Scene, loadSettings, saveSettings } from "./core";
import { Bubbles } from "./bubbles";
import { WinLanterns, drawTopLanterns } from "./decor";
import { Game, Show } from "./game";
import { World } from "./world";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface OverlayState {
  workArea: Rect;
  activeWin: Rect | null;
  hidden: boolean;
}

const isTauri = "__TAURI_INTERNALS__" in window;
const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const bubblesEl = document.getElementById("bubbles")!;

const settings = loadSettings();
const world = new World(settings);
const bubbles = new Bubbles(bubblesEl, () => world.scale);
const game = new Game(world, bubbles);
const winLanterns = new WinLanterns();

let hiddenByFullscreen = false;
let workArea: Rect | null = null;
let restElapsed = 0;
const restModal = document.getElementById("rest-modal")!;
const aboutModal = document.getElementById("about-modal")!;

function updateClickThrough() {
  const anyOpen = !restModal.hidden || !aboutModal.hidden;
  if (isTauri) invoke("set_click_through", { ignore: !anyOpen }).catch(() => {});
}

function setModalVisible(show: boolean) {
  restModal.hidden = !show;
  updateClickThrough();
}

function setAboutVisible(show: boolean) {
  aboutModal.hidden = !show;
  updateClickThrough();
}

document.getElementById("rest-ok")!.addEventListener("click", () => {
  restElapsed = 0;
  setModalVisible(false);
});
document.getElementById("rest-snooze")!.addEventListener("click", () => {
  restElapsed = 50 * 60;
  setModalVisible(false);
});
document.getElementById("rest-disable")!.addEventListener("click", () => {
  settings.restReminder = false;
  saveSettings(settings);
  restElapsed = 0;
  setModalVisible(false);
});

const aboutCopy = document.getElementById("about-copy")!;
aboutCopy.addEventListener("click", () => {
  navigator.clipboard?.writeText("福禄观澜").catch(() => {});
  aboutCopy.textContent = "已复制「福禄观澜」✓";
  setTimeout(() => (aboutCopy.textContent = "复制账号名「福禄观澜」"), 1800);
});
document.getElementById("about-close")!.addEventListener("click", () => setAboutVisible(false));

function layout() {
  const dpr = window.devicePixelRatio || 1;
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  const W = Math.max(240, Math.floor(cw));
  const H = Math.max(160, Math.floor(ch));

  const pw = Math.round(W * dpr);
  const ph = Math.round(H * dpr);
  if (W !== world.W || H !== world.H || canvas.width !== pw) {
    world.W = W;
    world.H = H;
    canvas.width = pw;
    canvas.height = ph;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    world.pile.resize(W);
    world.setFlakeCount(Math.round(W * 0.14));
  }

  if (workArea) {
    world.top = Math.max(0, Math.floor(workArea.y));
    world.ground = Math.min(H, Math.floor(workArea.y + workArea.h));
  } else {
    world.top = 0;
    world.ground = Math.max(80, Math.floor(ch - 48));
  }
}

layout();
game.setup();
window.addEventListener("resize", () => {
  layout();
});

function handleAction(action: string) {
  const [kind, val] = action.split(":");
  switch (kind) {
    case "scene":
      settings.scene = val as Scene;
      saveSettings(settings);
      game.setup();
      break;
    case "toggle":
      if (val === "top") settings.topLanterns = !settings.topLanterns;
      if (val === "win") settings.winLanterns = !settings.winLanterns;
      if (val === "pause") settings.paused = !settings.paused;
      if (val === "rest") {
        settings.restReminder = !settings.restReminder;
        restElapsed = 0;
        if (!settings.restReminder) setModalVisible(false);
      }
      saveSettings(settings);
      break;
    case "activity":
      settings.activity = val as Activity;
      saveSettings(settings);
      break;
    case "fireworks":
      settings.fireworks = val as FireworkMode;
      saveSettings(settings);
      break;
    case "show":
      if (val === "rest") setModalVisible(true);
      else if (val === "about") setAboutVisible(true);
      else game.perform(val as Show);
      break;
    case "reset":
      game.setup();
      break;
  }
}

if (isTauri) {
  listen<OverlayState>("overlay-state", (e) => {
    const st = e.payload;
    hiddenByFullscreen = st.hidden;
    workArea = st.workArea;
    layout();
    const s = world.scale;
    world.win = st.activeWin
      ? {
          x: st.activeWin.x / s,
          y: st.activeWin.y / s,
          w: st.activeWin.w / s,
          h: st.activeWin.h / s,
        }
      : null;
  });

  listen<string>("tray-action", (e) => handleAction(e.payload));
  invoke("sync_settings", { settings }).catch(() => {});
} else {
  setupDemoMode();
}

function setupDemoMode() {
  const desktop = document.getElementById("demo-desktop")!;
  const help = document.getElementById("demo-help")!;
  desktop.hidden = false;
  help.hidden = false;

  const winEl = document.createElement("div");
  winEl.className = "fake-window";
  winEl.style.left = "140px";
  winEl.style.top = "90px";
  winEl.style.width = "640px";
  winEl.style.height = "420px";
  const tb = document.createElement("div");
  tb.className = "fake-taskbar";
  desktop.append(winEl, tb);

  const syncWin = () => {
    const r = winEl.getBoundingClientRect();
    const s = world.scale;
    world.win = { x: r.left / s, y: r.top / s, w: r.width / s, h: r.height / s };
  };
  syncWin();

  let drag: { dx: number; dy: number } | null = null;
  winEl.addEventListener("mousedown", (e) => {
    const r = winEl.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
  });
  window.addEventListener("mousemove", (e) => {
    if (!drag) return;
    winEl.style.left = `${e.clientX - drag.dx}px`;
    winEl.style.top = `${e.clientY - drag.dy}px`;
    syncWin();
  });
  window.addEventListener("mouseup", () => (drag = null));

  const btns: [string, string][] = [
    ["🎮 童年游戏", "show:games"],
    ["🧧 财神撒金币", "show:caishen"],
    ["🦁 舞狮", "show:lion"],
    ["🧨 放鞭炮", "show:firecracker"],
    ["🍡 糖葫芦", "show:vendor"],
    ["🚜 铲雪车", "show:snowplow"],
    ["🧹 扫街大爷", "show:sweeper"],
    ["🎆 烟花秀", "show:fireworks"],
    ["⛄ 堆雪人", "show:snowman"],
    ["❄️/🌿 南北方", "toggle:scene"],
    ["⏰ 久坐提醒", "show:rest"],
    ["👤 关于作者", "show:about"],
  ];
  for (const [label, act] of btns) {
    const b = document.createElement("button");
    b.textContent = label;
    b.addEventListener("click", () => {
      if (act === "toggle:scene") handleAction(`scene:${settings.scene === "north" ? "south" : "north"}`);
      else handleAction(act);
    });
    help.appendChild(b);
  }

  const keyMap: Record<string, string> = {
    "1": "show:firecracker",
    "2": "show:lion",
    "3": "show:sweeper",
    "4": "show:vendor",
    "5": "show:fireworks",
    "6": "show:greet",
    "7": "show:snowman",
    "8": "show:snowplow",
    "9": "show:caishen",
    "0": "show:games",
    t: "toggle:top",
    w: "toggle:win",
    " ": "toggle:pause",
  };
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === "s") {
      handleAction(`scene:${settings.scene === "north" ? "south" : "north"}`);
      return;
    }
    if (keyMap[k]) {
      e.preventDefault();
      handleAction(keyMap[k]);
    }
  });
}

let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (hiddenByFullscreen) {
    ctx.clearRect(0, 0, world.W, world.H);
    bubblesEl.style.display = "none";
    requestAnimationFrame(loop);
    return;
  }
  bubblesEl.style.display = "";

  if (!settings.paused) {
    world.update(dt);
    game.update(dt);
    winLanterns.update(world, dt);
    bubbles.update(dt);
    if (settings.restReminder && restModal.hidden) {
      restElapsed += dt;
      if (restElapsed >= 3600) setModalVisible(true);
    }
  }

  ctx.clearRect(0, 0, world.W, world.H);
  world.drawBack(ctx);
  world.drawPile(ctx);
  game.draw(ctx);
  world.drawParts(ctx);
  if (settings.winLanterns) winLanterns.draw(ctx, world);
  if (settings.topLanterns) drawTopLanterns(ctx, world);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
