// 世界状态：全分辨率矢量画布（scale = 1，配合 DPR 抗锯齿）、平滑积雪/红屑、粒子
import { C, Ctx, Scene, Settings, clamp, hash, rand, pick } from "./core";

/** 底部堆积物（雪 + 红色炮仗屑）一维高度图 */
export class Pile {
  snow: Float32Array;
  red: Float32Array;
  readonly maxH = 52;
  private settleTick = 0;

  constructor(public W: number) {
    this.snow = new Float32Array(W);
    this.red = new Float32Array(W);
  }

  resize(W: number) {
    const s = new Float32Array(W);
    const r = new Float32Array(W);
    s.set(this.snow.subarray(0, Math.min(W, this.W)));
    r.set(this.red.subarray(0, Math.min(W, this.W)));
    this.snow = s;
    this.red = r;
    this.W = W;
  }

  h(x: number) {
    const i = clamp(Math.round(x), 0, this.W - 1);
    return this.snow[i] + this.red[i];
  }

  add(x: number, amt: number, kind: "snow" | "red") {
    const arr = kind === "snow" ? this.snow : this.red;
    const cx = Math.round(x);
    for (let dx = -3; dx <= 3; dx++) {
      const j = cx + dx;
      if (j < 0 || j >= this.W) continue;
      if (this.snow[j] + this.red[j] < this.maxH) {
        const w = (4 - Math.abs(dx)) / 16;
        arr[j] += amt * w;
      }
    }
  }

  clear(x: number, keepSnow: number): number {
    const i = Math.round(x);
    if (i < 0 || i >= this.W) return 0;
    const before = this.snow[i] + this.red[i];
    this.snow[i] = Math.min(this.snow[i], keepSnow);
    this.red[i] = 0;
    return before - this.snow[i];
  }

  avg() {
    let s = 0;
    for (let i = 0; i < this.W; i++) s += this.snow[i] + this.red[i];
    return s / this.W;
  }

  reset(scene: Scene) {
    this.snow.fill(scene === "north" ? 3 : 0);
    this.red.fill(0);
  }

  settle() {
    if (++this.settleTick % 2) return;
    const W = this.W;
    for (let i = 0; i < W - 1; i++) {
      const a = this.snow[i] + this.red[i];
      const b = this.snow[i + 1] + this.red[i + 1];
      const d = a - b;
      if (Math.abs(d) > 1.2) {
        const m = d * 0.25;
        const [from, to] = m > 0 ? [i, i + 1] : [i + 1, i];
        const tot = this.snow[from] + this.red[from] || 1;
        const am = Math.abs(m);
        const ds = (this.snow[from] / tot) * am;
        const dr = (this.red[from] / tot) * am;
        this.snow[from] -= ds;
        this.red[from] -= dr;
        this.snow[to] += ds;
        this.red[to] += dr;
      }
    }
  }

  draw(ctx: Ctx, scene: Scene, ground: number) {
    const W = this.W;
    if (W <= 1) return;

    // 1. 先画平滑的雪丘（北方）
    if (scene === "north") {
      ctx.beginPath();
      ctx.moveTo(0, ground);
      for (let x = 0; x < W; x += 2) {
        const hh = this.snow[x] + this.red[x];
        ctx.lineTo(x, ground - hh);
      }
      ctx.lineTo(W, ground - (this.snow[W - 1] + this.red[W - 1]));
      ctx.lineTo(W, ground);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, ground - this.maxH, 0, ground);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.65, "#eef5ff");
      grad.addColorStop(1, "#cbd9ee");
      ctx.fillStyle = grad;
      ctx.fill();

      // 顶部柔和高光线
      ctx.beginPath();
      for (let x = 0; x < W; x += 2) {
        const hh = this.snow[x] + this.red[x];
        if (x === 0) ctx.moveTo(0, ground - hh);
        else ctx.lineTo(x, ground - hh);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      // 南方：纯红色炮仗屑小丘
      ctx.beginPath();
      ctx.moveTo(0, ground);
      for (let x = 0; x < W; x += 2) ctx.lineTo(x, ground - this.red[x]);
      ctx.lineTo(W, ground);
      ctx.closePath();
      ctx.fillStyle = "#c1121f";
      ctx.fill();
    }

    // 2. 撒在表面与雪里的红色/金色炮仗纸屑
    for (let x = 0; x < W; x += 4) {
      const tot = this.snow[x] + this.red[x];
      if (tot < 1 || this.red[x] < 0.15) continue;
      const count = Math.min(6, Math.ceil(this.red[x] * 0.7));
      for (let k = 0; k < count; k++) {
        const rx = x + (hash(x, k * 3) - 0.5) * 4;
        const ry = ground - hash(k * 7, x) * tot;
        const v = hash(x + k, k + 11);
        ctx.fillStyle = v < 0.12 ? C.gold : v < 0.5 ? C.redL : C.red;
        ctx.fillRect(rx, ry, 2.5, 1.8);
      }
    }
  }
}

// —— 粒子 ——
export type PKind = "debris" | "spark" | "smoke" | "puff" | "fw" | "trail";
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  kind: PKind;
  g: number;
}

export interface Flake {
  x: number;
  y: number;
  vy: number;
  ph: number;
  r: number;
}

export class World {
  W = 0;
  H = 0;
  ground = 0;
  top = 0;
  t = 0;
  scale = 1; // 全分辨率矢量渲染（无锯齿）
  pile: Pile;
  parts: Particle[] = [];
  flakes: Flake[] = [];
  win: { x: number; y: number; w: number; h: number } | null = null;

  constructor(public settings: Settings) {
    this.pile = new Pile(1);
  }

  get scene() {
    return this.settings.scene;
  }
  get night() {
    const h = new Date().getHours();
    return h >= 18 || h < 6;
  }

  surface(x: number) {
    return this.ground - this.pile.h(x);
  }

  emit(p: Partial<Particle> & { x: number; y: number }) {
    if (this.parts.length > 1000) return;
    this.parts.push({
      vx: 0,
      vy: 0,
      life: 1,
      max: 1,
      color: C.white,
      size: 2,
      kind: "spark",
      g: 0,
      ...p,
    });
  }

  pop(x: number, y: number, debris = 5, big = false) {
    for (let i = 0; i < (big ? 10 : 5); i++)
      this.emit({ x, y: y - 3, vx: rand(-65, 65), vy: rand(-80, 12), life: 0.16, max: 0.16, color: pick([C.white, C.yellow, C.gold]), size: 2.5, kind: "spark" });
    for (let i = 0; i < debris; i++)
      this.emit({
        x,
        y: y - 4,
        vx: rand(-75, 75),
        vy: rand(-190, -70),
        life: 6,
        max: 6,
        color: pick([C.red, C.redL, C.red, C.gold]),
        size: 2.8,
        kind: "debris",
        g: 380,
      });
    this.emit({ x: x + rand(-3, 3), y: y - 6, vx: rand(-8, 8), vy: rand(-26, -12), life: 1.5, max: 1.5, color: "#e5e5e5", size: 5, kind: "smoke" });
  }

  firework(x: number, y: number) {
    const col = pick([
      [C.red, C.gold],
      [C.gold, C.white],
      [C.pink, C.white],
      [C.greenL, C.yellow],
      ["#9d4edd", C.pink],
    ]);
    const n = 48;
    const sp = rand(75, 120);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
      const s = sp * rand(0.7, 1);
      this.emit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(1.1, 1.7), max: 1.7, color: col[i % 2], size: 2.8, kind: "fw", g: 38 });
    }
  }

  launch(x: number, y: number) {
    const startY = Math.min(this.ground - 30, y + 140);
    this.emit({ x, y: startY, vx: rand(-8, 8), vy: -(startY - y) / 0.7, life: 0.7, max: 0.7, color: C.gold, size: 3, kind: "trail", g: 0 });
  }

  update(dt: number) {
    this.t += dt;
    const ps = this.parts;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      p.vy += p.g * dt;
      if (p.kind === "fw" || p.kind === "smoke") {
        p.vx *= 1 - 1.6 * dt;
        p.vy *= p.kind === "fw" ? 1 - 1.2 * dt : 1;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "trail" && Math.random() < 0.7)
        this.emit({ x: p.x, y: p.y + 2, life: 0.3, max: 0.3, color: C.goldD, size: 2, kind: "spark" });
      if (p.kind === "debris" && p.vy > 0 && p.y >= this.surface(p.x)) {
        this.pile.add(p.x, 1.4, "red");
        p.life = 0;
      }
      if (p.life <= 0) {
        if (p.kind === "trail") this.firework(p.x, p.y);
        ps.splice(i, 1);
      }
    }

    // 雪花（支持大雪）
    if (this.scene === "north") {
      for (const f of this.flakes) {
        f.y += f.vy * dt;
        f.x += Math.sin(this.t * 1.3 + f.ph) * 16 * dt;
        if (f.y >= this.surface(f.x)) {
          this.pile.add(f.x, f.r * 0.55, "snow");
          this.respawnFlake(f, false);
        }
      }
    }
    this.pile.settle();
  }

  respawnFlake(f: Flake, anywhere: boolean) {
    f.x = rand(0, this.W);
    f.y = anywhere ? rand(this.top, this.ground) : this.top - rand(0, 40);
    f.r = rand(1.4, 3.6);
    f.vy = rand(28, 62) * (0.8 + f.r * 0.12);
    f.ph = rand(0, 6.28);
  }

  setFlakeCount(n: number) {
    while (this.flakes.length < n) {
      const f: Flake = { x: 0, y: 0, vy: 0, ph: 0, r: 2 };
      this.respawnFlake(f, true);
      this.flakes.push(f);
    }
    this.flakes.length = n;
  }

  drawBack(ctx: Ctx) {
    if (this.scene === "north") {
      for (const f of this.flakes) {
        ctx.fillStyle = f.r > 2.6 ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.75)";
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.scene === "south") {
      ctx.fillStyle = C.stone;
      ctx.fillRect(0, this.ground - 5, this.W, 5);
      ctx.fillStyle = "#a2aab8";
      ctx.fillRect(0, this.ground - 5, this.W, 1.5);
      ctx.fillStyle = C.stoneD;
      for (let x = 0; x < this.W; x += 28) ctx.fillRect(x, this.ground - 5, 1.5, 5);
    }
  }

  drawPile(ctx: Ctx) {
    this.pile.draw(ctx, this.scene, this.ground);
  }

  drawParts(ctx: Ctx) {
    for (const p of this.parts) {
      const a =
        p.kind === "fw"
          ? Math.min(1, p.life / 0.5) * (p.life < 0.4 && Math.random() < 0.3 ? 0 : 1)
          : p.kind === "smoke"
            ? (p.life / p.max) * 0.45
            : 1;
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const r = p.kind === "smoke" ? p.size + (1 - p.life / p.max) * 8 : p.size;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
