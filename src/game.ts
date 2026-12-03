// 导演：管理角色、道具、事件调度
import { C, Ctx, activityFactor, chance, pick, rand } from "./core";
import { Adult, Agent, Dog, GodOfWealth, Kid, Lion, Snowplow, Sweeper, Vendor } from "./agents";
import { Bubbles } from "./bubbles";
import { drawCoin, drawFireString, drawKumquat, drawSnowman } from "./sprites";
import { World } from "./world";

export type Show =
  | "firecracker"
  | "lion"
  | "sweeper"
  | "snowplow"
  | "vendor"
  | "fireworks"
  | "greet"
  | "snowman"
  | "caishen"
  | "games";

interface FireString {
  x: number;
  total: number;
  burned: number;
  lit: boolean;
  acc: number;
}

interface Snowball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  from: Agent;
  target: Agent;
}

interface Coin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export class Game {
  agents: Agent[] = [];
  fires: FireString[] = [];
  balls: Snowball[] = [];
  coins: Coin[] = [];
  snowman: { x: number; progress: number; done: boolean } | null = null;
  kumquats: number[] = [];
  private timers: Record<string, number> = {};

  constructor(
    public w: World,
    public bubbles: Bubbles,
  ) {
    this.resetTimers();
  }

  resetTimers() {
    this.timers = { kid: 1, adult: 6, vendor: 40, fire: 25, lion: 75, fw: 4, snowman: 30 };
  }

  get f() {
    return activityFactor(this.w.settings.activity);
  }

  /** 场景切换或启动时重新布置 */
  setup() {
    this.agents = [];
    this.fires = [];
    this.balls = [];
    this.coins = [];
    this.snowman = null;
    this.bubbles.clear();
    this.w.pile.reset(this.w.scene);
    this.w.parts = [];
    const W = this.w.W;
    this.kumquats = this.w.scene === "south" ? [Math.round(W * 0.18), Math.round(W * 0.82)] : [];
    const n = Math.round(5 * this.f);
    for (let i = 0; i < n; i++) {
      const k = new Kid(rand(60, W - 60));
      if (i === 0) k.hold = "lantern";
      if (i === 1) {
        k.hold = "hoop";
        k.state = "hoop";
        k.tx = rand(60, W - 60);
      }
      this.agents.push(k);
    }
    this.agents.push(new Dog(rand(60, W - 60)));
    this.resetTimers();
  }

  count(kind: string) {
    return this.agents.filter((a) => a.kind === kind && !a.dead).length;
  }

  // —— 事件 ——
  perform(show: Show) {
    const W = this.w.W;
    switch (show) {
      case "firecracker": {
        const x = rand(W * 0.2, W * 0.7);
        const fs: FireString = { x, total: 16, burned: 0, lit: false, acc: 0 };
        this.fires.push(fs);
        const a = new Adult(chance(0.5) ? -30 : W + 30, this.w.scene === "north", 1, W);
        a.hold = "none";
        a.state = "light";
        a.fire = fs;
        a.timer = 1.2;
        this.agents.push(a);
        break;
      }
      case "lion": {
        const dir = chance(0.5) ? 1 : -1;
        const lion = new Lion(dir > 0 ? -30 : W + 30, dir);
        const drummer = new Adult(lion.x - dir * 30, this.w.scene === "north", dir, W);
        drummer.look = { ...drummer.look, coat: C.yellow, trim: C.red, pants: C.red, hat: "scarf", hatColor: C.red, robe: false };
        drummer.hold = "drum";
        drummer.state = "drum";
        drummer.lion = lion;
        this.agents.push(lion, drummer);
        this.bubbles.say("舞狮来啦！", () => ({ x: lion.x, y: this.w.surface(lion.x) - 22 }), 2.5);
        setTimeout(() => {
          for (const k of this.agents)
            if (k instanceof Kid && chance(0.7)) {
              k.state = "follow";
              k.target = lion;
              k.timer = rand(15, 30);
            }
        }, 3000);
        break;
      }
      case "sweeper":
        if (!this.count("sweeper") && !this.count("snowplow")) this.agents.push(new Sweeper(-40, this.w.scene === "north"));
        break;
      case "snowplow":
        if (!this.count("snowplow") && !this.count("sweeper")) this.agents.push(new Snowplow(-60));
        break;
      case "vendor":
        if (!this.count("vendor")) {
          const dir = chance(0.5) ? 1 : -1;
          this.agents.push(new Vendor(dir > 0 ? -30 : W + 30, dir));
        }
        break;
      case "fireworks":
        for (let i = 0; i < 6; i++) setTimeout(() => this.randomFirework(), i * 380);
        break;
      case "greet": {
        const a = new Adult(-30, this.w.scene === "north", 1, W);
        const b = new Adult(W + 30, this.w.scene === "north", -1, W);
        this.agents.push(a, b);
        break;
      }
      case "snowman":
        if (this.w.scene === "north" && !this.snowman) this.startSnowman();
        break;
      case "caishen":
        if (!this.count("caishen")) {
          const dir = chance(0.5) ? 1 : -1;
          this.agents.push(new GodOfWealth(dir > 0 ? -40 : W + 40, dir));
        }
        break;
      case "games": {
        const kids = this.agents.filter((a) => a instanceof Kid && !a.dead) as Kid[];
        const modes = ["hoop", "sparklerRun", "top", "marbles", "shuttlecock", "lantern"] as const;
        modes.forEach((m, idx) => {
          const k = kids[idx] ?? (() => { const nk = new Kid(rand(80, W - 80)); this.agents.push(nk); return nk; })();
          k.timer = 9;
          k.holdT = 9;
          if (m === "lantern") {
            k.hold = "lantern";
            k.state = "wander";
            k.tx = rand(80, W - 80);
          } else if (m === "hoop") {
            k.hold = "hoop";
            k.state = "hoop";
            k.tx = k.x < W / 2 ? W - 80 : 80;
          } else if (m === "sparklerRun") {
            k.hold = "sparkler";
            k.state = "sparklerRun";
            k.tx = rand(80, W - 80);
          } else if (m === "top") {
            k.hold = "whip";
            k.state = "top";
          } else {
            k.hold = "none";
            k.state = m;
          }
        });
        break;
      }
    }
  }

  dropCoin(x: number, y: number) {
    this.coins.push({ x, y, vx: rand(-70, 70), vy: rand(-150, -70), life: 6 });
  }

  randomFirework() {
    const w = this.w;
    const span = w.ground - w.top;
    w.launch(rand(w.W * 0.1, w.W * 0.9), w.top + rand(span * 0.12, span * 0.4));
  }

  startSnowman() {
    const W = this.w.W;
    this.snowman = { x: Math.round(rand(W * 0.15, W * 0.85)), progress: 0, done: false };
    const kids = this.agents.filter((a) => a instanceof Kid) as Kid[];
    kids.slice(0, 2).forEach((k) => (k.state = "build"));
  }

  attractKids(v: Vendor) {
    for (const a of this.agents)
      if (a instanceof Kid && a.hold !== "haws" && Math.abs(a.x - v.x) < 160 && chance(0.6) && ["idle", "wander", "cheer"].includes(a.state)) {
        a.state = "vendor";
        a.target = v;
      }
  }

  /** 爆竹声：附近小孩捂耳朵/逃跑，小狗被吓跑 */
  noise(x: number, r: number, src?: Agent) {
    for (const a of this.agents) {
      if (a === src || Math.abs(a.x - x) > r) continue;
      if (a instanceof Kid && chance(0.5)) a.scare(x);
      if (a instanceof Dog && a.scared <= 0) a.scare(this, x);
    }
  }

  throwSnowball(from: Agent, target: Agent) {
    const fy = this.w.surface(from.x) - from.height + 2;
    const ty = this.w.surface(target.x) - target.height / 2;
    const T = 0.7;
    const vx = (target.x - from.x) / T;
    const g = 90;
    const vy = (ty - fy - 0.5 * g * T * T) / T;
    this.balls.push({ x: from.x + from.f * 3, y: fy, vx, vy, from, target });
  }

  update(dt: number) {
    const w = this.w;
    const W = w.W;
    const f = this.f;
    for (const k in this.timers) this.timers[k] -= dt;

    // 刷新人口
    if (this.timers.kid <= 0) {
      this.timers.kid = rand(6, 14) / f;
      if (this.count("kid") < Math.round(6 * f)) this.agents.push(new Kid(chance(0.5) ? -20 : W + 20));
    }
    if (this.timers.adult <= 0) {
      this.timers.adult = rand(14, 30) / f;
      if (this.count("adult") < Math.round(2 * f) + 1) {
        const dir = chance(0.5) ? 1 : -1;
        this.agents.push(new Adult(dir > 0 ? -25 : W + 25, w.scene === "north", dir, W));
      }
    }
    if (this.timers.vendor <= 0) {
      this.timers.vendor = rand(90, 160) / f;
      this.perform("vendor");
    }
    if (this.timers.fire <= 0) {
      this.timers.fire = rand(50, 110) / f;
      this.perform("firecracker");
    }
    if (this.timers.lion <= 0) {
      this.timers.lion = rand(420, 800) / f;
      this.perform("lion");
    }
    const fwOn = w.settings.fireworks === "always" || (w.settings.fireworks === "night" && w.night);
    if (fwOn && this.timers.fw <= 0) {
      this.timers.fw = rand(5, 14) / f;
      this.randomFirework();
    }
    if (w.scene === "north" && !this.snowman && this.timers.snowman <= 0) {
      this.timers.snowman = rand(120, 240);
      if (w.pile.avg() > 3) this.startSnowman();
    }
    // 雪/红屑太厚 → 扫街大爷 或 铲雪车出场
    if (!this.count("sweeper") && !this.count("snowplow")) {
      if (w.scene === "north" && w.pile.avg() > 18) this.perform("snowplow");
      else if (w.pile.avg() > 14 || (w.scene === "south" && w.pile.avg() > 8)) this.perform("sweeper");
    }

    // 大人相遇拜年 / 给小孩发红包
    const adults = this.agents.filter((a) => a instanceof Adult && a.state === "walk") as Adult[];
    for (let i = 0; i < adults.length; i++)
      for (let j = i + 1; j < adults.length; j++) {
        const a = adults[i];
        const b = adults[j];
        if (a.f !== b.f && Math.abs(a.x - b.x) < 14 && !a.greeted.has(b.id) && a.x > 0 && a.x < W) {
          a.greet(this, b);
          setTimeout(() => b.greet(this, a), 700);
          b.state = "greet";
          b.timer = 3;
          b.face(a.x);
        }
      }
    for (const a of adults) {
      if (a.state !== "walk" || a.x < 10 || a.x > W - 10) continue;
      const kid = this.agents.find(
        (k) => k instanceof Kid && k.hold !== "envelope" && Math.abs(k.x - a.x) < 30 && ["idle", "wander", "cheer"].includes(k.state),
      ) as Kid | undefined;
      if (kid && chance(0.004)) a.giveEnvelope(this, kid);
    }

    // 鞭炮燃烧
    for (const fs of this.fires) {
      if (!fs.lit) continue;
      fs.acc += dt;
      while (fs.acc > 0.085 && fs.burned < fs.total) {
        fs.acc -= 0.085;
        const px = fs.x + (fs.total - fs.burned) * 5;
        fs.burned++;
        w.pop(px, w.surface(px), 5, true);
        if (fs.burned % 4 === 0) this.noise(px, 140);
      }
    }
    this.fires = this.fires.filter((fs) => fs.burned < fs.total);

    // 雪球
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.vy += 90 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const t = b.target;
      const ty = w.surface(t.x);
      if (!t.dead && Math.abs(b.x - t.x) < 4 && b.y > ty - t.height && b.y < ty) {
        for (let k = 0; k < 5; k++) w.emit({ x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-30, 0), life: 0.4, max: 0.4, color: C.white, kind: "puff", g: 80 });
        if (t instanceof Kid) {
          t.hitBy(b.from);
          if (chance(0.25)) t.say(this, pick(["哎呀！", "好冰！", "看招！"]));
        }
        this.balls.splice(i, 1);
      } else if (b.y >= w.surface(b.x)) {
        w.pile.add(b.x, 0.3, "snow");
        this.balls.splice(i, 1);
      }
    }

    // 雪人
    if (this.snowman && !this.snowman.done && this.snowman.progress >= 3) {
      this.snowman.done = true;
      this.bubbles.say("雪人堆好啦！", () => ({ x: this.snowman!.x, y: w.surface(this.snowman!.x) - 20 }));
    }

    // 金币物理
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.life -= dt;
      c.vy += 360 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      const sy = w.surface(c.x) - 4;
      if (c.y >= sy) {
        c.y = sy;
        c.vy = -Math.abs(c.vy) * 0.45;
        c.vx *= 0.7;
      }
      if (c.life <= 0) this.coins.splice(i, 1);
    }

    for (const a of this.agents) a.update(this, dt);
    this.agents = this.agents.filter((a) => !a.dead);
  }

  draw(ctx: Ctx) {
    const w = this.w;
    for (const x of this.kumquats) drawKumquat(ctx, x, w.surface(x));
    if (this.snowman) drawSnowman(ctx, this.snowman.x, w.surface(this.snowman.x), Math.floor(this.snowman.progress) + (this.snowman.done ? 0 : 1) - 0);
    for (const fs of this.fires) drawFireString(ctx, fs.x, w.ground - Math.floor(w.pile.h(fs.x)), fs.total, fs.burned, w.t);
    // 大的先画（舞狮在后面）
    const order = [...this.agents].sort((a, b) => b.height - a.height);
    for (const a of order) a.draw(ctx, this);
    for (const c of this.coins) drawCoin(ctx, c.x, c.y, w.t);
    ctx.fillStyle = C.white;
    for (const b of this.balls) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
