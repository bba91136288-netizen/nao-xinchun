// 基础工具：调色板、随机数、像素画笔、设置
export type Ctx = CanvasRenderingContext2D;

export const C = {
  skin: "#f6c9a0",
  skinD: "#e0a37a",
  blush: "#f28b82",
  eye: "#2b1a12",
  hair: "#2b1d16",
  grey: "#b8b8b8",
  red: "#d62828",
  redL: "#ff4d3d",
  redD: "#9d0208",
  gold: "#ffba08",
  goldD: "#d48806",
  yellow: "#ffd60a",
  orange: "#f4a261",
  blue: "#2a5d9f",
  navy: "#1d3557",
  green: "#2d6a4f",
  greenL: "#52b788",
  pink: "#ff8fab",
  purple: "#7b2cbf",
  white: "#fbfbf8",
  shoe: "#33231a",
  brown: "#7f5539",
  brownL: "#b08968",
  fur: "#8d6e53",
  snow: "#eef4ff",
  snowD: "#c5d3ea",
  stone: "#7d8597",
  stoneD: "#5c6370",
  rope: "#7a1010",
};

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const randi = (a: number, b: number) => Math.floor(rand(a, b + 1));
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p: number) => Math.random() < p;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** 确定性哈希，用于让堆积物的像素花纹稳定不闪烁 */
export function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 像素画笔：以 (ox, oy) 为原点，facing = -1 时水平镜像 */
export class Painter {
  constructor(
    public ctx: Ctx,
    public ox: number,
    public oy: number,
    public f: number = 1,
  ) {}
  p(dx: number, dy: number, w: number, h: number, color: string) {
    const x = this.f >= 0 ? this.ox + dx : this.ox - dx - w + 1;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, this.oy + dy, w, h);
  }
}

export function px(ctx: Ctx, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

// —— 设置 ——
export type Scene = "north" | "south";
export type Activity = "quiet" | "normal" | "lively";
export type FireworkMode = "night" | "always" | "off";

export interface Settings {
  scene: Scene;
  topLanterns: boolean;
  winLanterns: boolean;
  activity: Activity;
  fireworks: FireworkMode;
  paused: boolean;
  restReminder: boolean;
}

const KEY = "nao-xinchun-settings";

export function loadSettings(): Settings {
  const def: Settings = {
    scene: "north",
    topLanterns: true,
    winLanterns: true,
    activity: "normal",
    fireworks: "night",
    paused: false,
    restReminder: true,
  };
  try {
    return { ...def, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return def;
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export const activityFactor = (a: Activity) => (a === "quiet" ? 0.55 : a === "lively" ? 1.8 : 1);
