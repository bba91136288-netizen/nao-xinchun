// 角色：小孩、大人、货郎、扫街大爷、小狗、舞狮
import { C, Ctx, chance, clamp, pick, rand } from "./core";
import {
  Hold,
  Look,
  Pose,
  drawDog,
  drawGodOfWealth,
  drawLion,
  drawMarbles,
  drawPerson,
  drawShuttlecock,
  drawSnowplow,
  drawTop,
  personHeight,
} from "./sprites";
import type { Game } from "./game";

let nextId = 1;

export abstract class Agent {
  id = nextId++;
  f = 1;
  pose: Pose = "idle";
  frame = 0;
  animT = 0;
  dead = false;
  state = "idle";
  timer = 0;
  hold: Hold = "none";
  holdT = 0;
  age = 0;
  abstract kind: string;
  abstract height: number;
  constructor(public x: number) {}

  y(g: Game) {
    return g.w.surface(this.x);
  }
  head(g: Game) {
    return { x: this.x, y: this.y(g) - this.height - 2 };
  }
  anim(dt: number, rate: number) {
    this.animT += dt * rate;
    if (this.animT >= 1) {
      this.animT -= 1;
      this.frame++;
    }
  }
  /** 走向 tx，返回是否到达 */
  walk(tx: number, speed: number, dt: number, run = false) {
    const d = tx - this.x;
    if (Math.abs(d) < 2) {
      this.pose = "idle";
      return true;
    }
    this.f = d > 0 ? 1 : -1;
    this.x += Math.sign(d) * Math.min(Math.abs(d), speed * 2.2 * dt);
    this.pose = run ? "run" : "walk";
    this.anim(dt, run ? 9 : 5);
    return false;
  }
  face(x: number) {
    if (Math.abs(x - this.x) > 0.5) this.f = x > this.x ? 1 : -1;
  }
  offscreen(g: Game) {
    return this.x < -40 || this.x > g.w.W + 40;
  }
  say(g: Game, text: string, dur?: number) {
    g.bubbles.say(text, () => this.head(g), dur);
  }
  tickHold(dt: number) {
    if (this.holdT > 0) {
      this.holdT -= dt;
      if (this.holdT <= 0) this.hold = "none";
    }
  }
  abstract update(g: Game, dt: number): void;
  abstract draw(ctx: Ctx, g: Game): void;
}

// —— 外观随机 ——
export function kidLook(): Look {
  const girl = chance(0.45);
  return {
    size: "kid",
    skin: C.skin,
    hair: C.hair,
    hat: girl ? pick(["pigtails", "pigtails", "beanie"] as const) : pick(["tiger", "beanie", "none", "tiger"] as const),
    hatColor: pick([C.red, C.pink, C.green, C.blue]),
    coat: girl ? pick([C.red, C.pink, "#e85d75", C.orange]) : pick([C.red, C.blue, C.green, "#e76f51", C.yellow]),
    trim: pick([C.gold, C.white, C.redD]),
    pants: pick([C.navy, C.blue, C.brown, C.redD]),
    female: girl,
  };
}

export function adultLook(north: boolean): Look {
  const female = chance(0.45);
  if (female)
    return {
      size: "adult",
      skin: C.skin,
      hair: C.hair,
      hat: pick(["bun", "bun", "scarf"] as const),
      hatColor: pick([C.red, C.gold, C.pink]),
      coat: pick([C.red, "#c1121f", C.purple, "#e85d75", C.green]),
      trim: pick([C.gold, C.white]),
      pants: pick([C.navy, "#3d2b1f"]),
      robe: chance(0.4),
      female,
    };
  return {
    size: "adult",
    skin: C.skin,
    hair: C.hair,
    hat: north ? pick(["none", "leifeng", "melon"] as const) : pick(["none", "none", "melon"] as const),
    hatColor: pick([C.navy, C.brown, "#3a3a3a"]),
    coat: pick([C.navy, C.brown, "#4a5759", C.green, C.redD]),
    trim: pick([C.gold, "#2b2b2b"]),
    pants: pick([C.navy, "#2b2b2b", C.brown]),
    robe: chance(0.45),
    female,
  };
}

abstract class Person extends Agent {
  height: number;
  constructor(
    x: number,
    public look: Look,
  ) {
    super(x);
    this.height = personHeight(look.size) + (look.hat === "none" ? 0 : 2);
  }
  draw(ctx: Ctx, g: Game) {
    drawPerson(ctx, this.x, this.y(g), this.f, this.look, this.pose, this.frame, this.hold, g.w.t);
  }
}

// ———————————————— 小孩 ————————————————
export class Kid extends Person {
  kind = "kid";
  tx = 0;
  target: Agent | null = null;
  action = "";
  released = false;
  life = rand(70, 160);
  cool = rand(1, 3);

  constructor(x: number) {
    super(x, kidLook());
    this.tx = x;
    this.state = "wander";
    this.tx = clamp(x + rand(-80, 80), 10, 99999);
  }

  update(g: Game, dt: number) {
    this.age += dt;
    this.timer -= dt;
    this.tickHold(dt);
    const W = g.w.W;
    switch (this.state) {
      case "wander":
        if (this.walk(this.tx, 16, dt)) this.idle(rand(0.6, 2.2));
        break;
      case "run":
        if (this.target && !this.target.dead) this.tx = this.target.x - this.f * 4;
        if (this.walk(this.tx, 30, dt, true) || this.timer <= 0) {
          this.idle(rand(0.5, 1.5));
          if (chance(0.3)) this.say(g, pick(["抓到你啦！", "别跑！", "哈哈哈"]));
        }
        break;
      case "idle":
        this.pose = this.hold === "sparkler" ? "give" : "idle";
        if (this.timer <= 0) this.decide(g);
        break;
      case "throw": {
        if (this.target) this.face(this.target.x);
        this.pose = this.timer > 0.18 ? "throw" : "throwEnd";
        if (!this.released && this.timer <= 0.18) {
          this.released = true;
          if (this.action === "pop") {
            const px = this.x + this.f * rand(6, 14);
            g.w.pop(px, g.w.surface(px), 2);
            g.noise(px, 22, this);
            if (chance(0.3)) this.say(g, pick(["啪！", "看我的摔炮！", "嘿嘿"]));
          } else if (this.target) {
            g.throwSnowball(this, this.target);
          }
        }
        if (this.timer <= 0) this.idle(rand(0.4, 1.2));
        break;
      }
      case "hit":
        this.pose = "ears";
        if (this.timer <= 0) {
          const t = this.target;
          if (t && !t.dead && chance(0.75) && g.w.scene === "north") this.startThrow(t, "snowball");
          else this.idle(0.5);
        }
        break;
      case "flee":
        if (this.timer > 0.9) this.walk(this.tx, 34, dt, true);
        else this.pose = "ears";
        if (this.timer <= 0) this.idle(0.4);
        break;
      case "vendor": {
        const v = this.target;
        if (!v || v.dead) {
          this.idle(0.5);
          break;
        }
        if (this.walk(v.x + v.f * 9 + rand(-1, 1), 22, dt, true)) {
          this.state = "buy";
          this.timer = rand(1.2, 2.2);
          this.face(v.x);
        }
        break;
      }
      case "buy":
        this.pose = "idle";
        if (this.timer <= 0) {
          this.hold = "haws";
          this.holdT = rand(18, 30);
          if (chance(0.5)) this.say(g, pick(["好甜～", "谢谢爷爷！", "酸酸甜甜！"]));
          this.wanderSoon();
        }
        break;
      case "getEnv": {
        const a = this.target;
        if (!a || a.dead) {
          this.idle(0.5);
          break;
        }
        if (this.walk(a.x + a.f * 7, 24, dt, true)) {
          this.face(a.x);
          this.pose = "idle";
          if (a.state !== "give") {
            this.hold = "envelope";
            this.holdT = 14;
            this.state = "cheer";
            this.timer = 1.6;
            this.say(g, (a as Adult).look.female ? "谢谢阿姨！" : "谢谢叔叔！");
          }
        }
        break;
      }
      case "cheer":
        this.pose = "cheer";
        this.anim(dt, 6);
        if (this.timer <= 0) this.wanderSoon();
        break;
      case "build": {
        const sm = g.snowman;
        if (!sm || sm.done) {
          this.state = "cheer";
          this.timer = 1.2;
          break;
        }
        const side = this.id % 2 ? -7 : 7;
        if (this.walk(sm.x + side, 18, dt)) {
          this.face(sm.x);
          this.pose = "build";
          this.anim(dt, 3);
          sm.progress += dt * 0.32;
        }
        break;
      }
      case "follow": {
        const l = this.target;
        if (!l || l.dead || l.offscreen(g) || this.timer <= 0) {
          this.idle(0.5);
          break;
        }
        const tx = l.x - l.f * (24 + (this.id % 3) * 8);
        if (this.walk(tx, 24, dt, true)) {
          this.face(l.x);
          this.pose = "cheer";
          this.anim(dt, 4);
        }
        break;
      }
      case "hoop":
        if (this.walk(this.tx, 28, dt, true)) {
          this.hold = "none";
          this.idle(rand(0.6, 1.5));
        }
        break;
      case "sparklerRun":
        this.walk(this.tx, 26, dt, true);
        if (Math.abs(this.tx - this.x) < 6) this.tx = clamp(this.x + rand(-140, 140), 20, W - 20);
        if (Math.random() < 0.6) {
          g.w.emit({
            x: this.x + this.f * 18,
            y: this.y(g) - 34,
            vx: rand(-15, 15),
            vy: rand(-20, 20),
            life: 0.35,
            max: 0.35,
            color: pick([C.gold, C.yellow, C.white]),
            size: 2.2,
            kind: "spark",
            g: 60,
          });
        }
        if (this.timer <= 0) {
          this.hold = "none";
          this.idle(0.8);
        }
        break;
      case "top":
        this.pose = "whip";
        this.anim(dt, 4);
        if (this.timer <= 0) {
          this.hold = "none";
          this.idle(0.8);
        }
        break;
      case "marbles":
        this.pose = "squat";
        if (this.timer <= 0) this.idle(0.8);
        break;
      case "shuttlecock":
        this.pose = "kick";
        this.anim(dt, 4);
        if (this.timer <= 0) this.idle(0.8);
        break;
      case "leave":
        if (this.walk(this.tx, 18, dt) || this.offscreen(g)) this.dead = true;
        break;
    }
    if (this.state !== "leave" && (this.x < -30 || this.x > W + 30)) this.dead = true;
  }

  override draw(ctx: Ctx, g: Game) {
    super.draw(ctx, g);
    const sy = this.y(g);
    if (this.state === "top") drawTop(ctx, this.x + this.f * 24, sy, g.w.t);
    else if (this.state === "marbles") drawMarbles(ctx, this.x + this.f * 18, sy);
    else if (this.state === "shuttlecock") {
      const bounce = Math.abs(Math.sin(g.w.t * 5.5)) * 28;
      drawShuttlecock(ctx, this.x + this.f * 12, sy - 8 - bounce);
    }
  }

  idle(t: number) {
    this.state = "idle";
    this.timer = t;
    this.pose = "idle";
  }

  wanderSoon() {
    this.state = "wander";
    this.tx = this.x + rand(-60, 60);
  }

  startThrow(target: Agent | null, action: "pop" | "snowball") {
    this.state = "throw";
    this.action = action;
    this.target = target;
    this.timer = 0.5;
    this.released = false;
  }

  decide(g: Game) {
    const W = g.w.W;
    if (this.age > this.life) {
      this.state = "leave";
      this.tx = this.x < W / 2 ? -35 : W + 35;
      return;
    }
    const kids = g.agents.filter((a) => a instanceof Kid && a !== this && !a.dead) as Kid[];
    const north = g.w.scene === "north";
    const r = Math.random();
    if (north && g.w.pile.avg() > 4 && r < 0.22) {
      const t = kids.find((k) => Math.abs(k.x - this.x) > 40 && Math.abs(k.x - this.x) < 220);
      if (t) return this.startThrow(t, "snowball");
    }
    if (r < 0.34 && this.cool <= this.age) {
      this.cool = this.age + rand(4, 10);
      return this.startThrow(null, "pop");
    }
    if (r < 0.44 && this.hold === "none") {
      // 提灯笼逛小巷
      this.hold = "lantern";
      this.holdT = rand(10, 18);
      this.state = "wander";
      this.tx = clamp(this.x + rand(-180, 180), 20, W - 20);
      if (chance(0.4)) this.say(g, pick(["灯笼亮喽～", "小灯笼好看吧！"]));
      return;
    }
    if (r < 0.54) {
      // 推铁圈
      this.hold = "hoop";
      this.holdT = 10;
      this.state = "hoop";
      this.tx = clamp(this.x + (chance(0.5) ? 1 : -1) * rand(140, 260), 20, W - 20);
      if (chance(0.4)) this.say(g, "滚铁圈咯～");
      return;
    }
    if (r < 0.64) {
      // 拿仙女棒跑着玩
      this.hold = "sparkler";
      this.holdT = 8;
      this.state = "sparklerRun";
      this.timer = 8;
      this.tx = clamp(this.x + rand(-160, 160), 20, W - 20);
      if (chance(0.4)) this.say(g, "仙女棒好漂亮！");
      return;
    }
    if (r < 0.72) {
      // 抽陀螺 / 玩弹珠 / 踢毽子
      const sub = pick(["top", "marbles", "shuttlecock"] as const);
      this.state = sub;
      this.timer = rand(4, 7);
      if (sub === "top") {
        this.hold = "whip";
        this.holdT = this.timer;
        if (chance(0.5)) this.say(g, "抽陀螺！转起来！");
      } else if (sub === "marbles") {
        if (chance(0.5)) this.say(g, pick(["打弹珠！中了！", "看我的玻璃球！"]));
      } else {
        if (chance(0.5)) this.say(g, pick(["踢毽子！一二三…", "接住！"]));
      }
      return;
    }
    if (r < 0.8 && kids.length) {
      this.state = "run";
      this.target = pick(kids);
      this.timer = rand(2, 4);
      return;
    }
    if (r < 0.86) {
      this.state = "cheer";
      this.timer = 1.2;
      if (chance(0.4)) this.say(g, pick(["过年啦！", "放鞭炮咯！", "新年好！", "穿新衣喽～"]));
      return;
    }
    this.state = "wander";
    this.tx = clamp(this.x + rand(-180, 180), 12, W - 12);
  }

  hitBy(from: Agent) {
    this.state = "hit";
    this.timer = rand(0.6, 1);
    this.target = from;
  }

  scare(x: number) {
    if (["vendor", "buy", "getEnv", "build"].includes(this.state)) {
      this.pose = "ears";
      return;
    }
    this.state = "flee";
    this.timer = 1.7;
    this.tx = this.x + (this.x < x ? -1 : 1) * rand(25, 45);
  }
}

// ———————————————— 大人 ————————————————
export class Adult extends Person {
  kind = "adult";
  tx: number;
  greeted = new Set<number>();
  kid: Kid | null = null;
  fire: { x: number; lit: boolean } | null = null;
  lion: Agent | null = null;
  drumT = 0;

  constructor(x: number, north: boolean, dir: number, W: number) {
    super(x, adultLook(north));
    this.tx = dir > 0 ? W + 35 : -35;
    this.state = "walk";
    if (chance(0.55)) this.hold = "gift";
  }

  update(g: Game, dt: number) {
    this.age += dt;
    this.timer -= dt;
    switch (this.state) {
      case "walk":
        if (this.walk(this.tx, 10, dt) || this.offscreen(g)) this.dead = true;
        break;
      case "greet":
        this.pose = "bow";
        if (this.timer <= 0) this.state = "walk";
        break;
      case "give":
        this.pose = "give";
        if (this.kid) this.face(this.kid.x);
        if (this.timer <= 0) {
          this.state = "walk";
          this.kid = null;
        }
        break;
      case "light": {
        const fs = this.fire!;
        if (this.walk(fs.x - 4, 12, dt)) {
          this.face(fs.x);
          this.pose = "give";
          if (this.timer <= 0) {
            fs.lit = true;
            this.state = "back";
            this.timer = 2.5;
            this.say(g, pick(["放鞭炮咯！", "捂好耳朵！", "噼里啪啦～"]));
          }
        } else this.timer = 1.2;
        break;
      }
      case "back":
        if (this.timer > 1.1) this.walk(this.fire!.x - 40, 26, dt, true);
        else {
          this.pose = "ears";
          this.face(this.fire!.x);
        }
        if (this.timer <= 0) this.state = "walk";
        break;
      case "drum": {
        const l = this.lion;
        if (!l || l.dead) {
          this.state = "walk";
          break;
        }
        if (this.walk(l.x - l.f * 26, 16, dt)) {
          this.face(l.x);
        }
        this.pose = "drum";
        this.anim(dt, 6);
        this.drumT -= dt;
        if (this.drumT <= 0) {
          this.drumT = rand(2.4, 3.6);
          this.say(g, pick(["咚咚锵！", "咚咚锵 咚咚锵！", "锵锵锵！"]), 1.6);
        }
        if (l.offscreen(g) && this.offscreen(g)) this.dead = true;
        break;
      }
    }
  }

  greet(g: Game, other: Adult) {
    this.state = "greet";
    this.timer = 2.4;
    this.face(other.x);
    this.greeted.add(other.id);
    this.say(g, pick(["过年好！", "新年快乐！", "恭喜发财！", "万事如意！", "身体健康！", "新春大吉！"]));
  }

  giveEnvelope(g: Game, kid: Kid) {
    this.state = "give";
    this.timer = 2.2;
    this.kid = kid;
    kid.state = "getEnv";
    kid.target = this;
    this.say(g, pick(["来，压岁钱～", "红包拿好！", "长高了啊！"]));
  }
}

// ———————————————— 货郎（卖糖葫芦）————————————————
export class Vendor extends Person {
  kind = "vendor";
  stops: number;
  tx: number;
  dir: number;
  constructor(x: number, dir: number) {
    super(x, { size: "elder", skin: C.skin, hair: C.grey, hat: "melon", hatColor: "#222", coat: "#6b4f3a", trim: C.white, pants: C.navy, robe: true });
    this.dir = dir;
    this.hold = "pole";
    this.stops = 3;
    this.tx = x + dir * rand(80, 140);
    this.state = "walk";
    this.height += 10;
  }
  update(g: Game, dt: number) {
    this.timer -= dt;
    if (this.state === "walk") {
      if (this.walk(this.tx, 6, dt)) {
        if (this.stops-- > 0 && !this.offscreen(g)) {
          this.state = "call";
          this.timer = rand(4, 6);
          this.say(g, pick(["冰糖葫芦嘞～", "糖葫芦——又酸又甜！", "冰糖葫芦，两块一串～"]), 3);
          g.attractKids(this);
        } else this.tx = this.dir > 0 ? g.w.W + 40 : -40;
      }
      if (this.offscreen(g) && this.stops < 0) this.dead = true;
    } else {
      this.pose = "idle";
      if (this.timer <= 0) {
        this.state = "walk";
        this.tx = this.stops > 0 ? this.x + this.dir * rand(90, 150) : this.dir > 0 ? g.w.W + 40 : -40;
      }
    }
  }
}

// ———————————————— 扫街大爷 ————————————————
export class Sweeper extends Person {
  kind = "sweeper";
  carried = 0;
  lastX: number;
  talked = false;
  constructor(x: number, north: boolean) {
    super(x, { size: "elder", skin: C.skin, hair: C.grey, hat: north ? "leifeng" : "none", hatColor: C.navy, coat: "#f77f00", trim: C.yellow, pants: C.navy });
    this.hold = "broom";
    this.state = "sweep";
    this.lastX = x;
  }
  update(g: Game, dt: number) {
    this.f = 1;
    this.x += 26 * dt;
    this.pose = "sweep";
    this.anim(dt, 4);
    const broom = this.x + 32;
    const keep = g.w.scene === "north" ? 3 : 0;
    for (let cx = Math.floor(this.lastX); cx <= broom; cx++) this.carried += g.w.pile.clear(cx, keep);
    this.lastX = broom;
    if (!this.talked && this.x > 80) {
      this.talked = true;
      this.say(g, pick(["碎碎平安，岁岁平安～", "又放了这么多！", "扫一扫，迎新春～"]), 3);
    }
    if (this.x > g.w.W + 70) this.dead = true;
  }
  draw(ctx: Ctx, g: Game) {
    const mound = Math.min(22, Math.round(Math.sqrt(this.carried) * 1.1));
    if (mound > 0) {
      const mx = Math.round(this.x + 38);
      const gy = g.w.ground;
      ctx.fillStyle = g.w.scene === "north" ? C.snow : C.red;
      ctx.beginPath();
      ctx.moveTo(mx - mound, gy);
      ctx.quadraticCurveTo(mx, gy - mound * 1.3, mx + mound, gy);
      ctx.closePath();
      ctx.fill();
    }
    super.draw(ctx, g);
  }
}

// ———————————————— 铲雪车（北方大雪出场）————————————————
export class Snowplow extends Agent {
  kind = "snowplow";
  height = 46;
  carried = 0;
  lastX: number;
  talked = false;
  constructor(x: number) {
    super(x);
    this.lastX = x;
  }
  update(g: Game, dt: number) {
    this.f = 1;
    this.x += 62 * dt;
    const blade = this.x + 36;
    for (let cx = Math.floor(this.lastX); cx <= blade; cx++) {
      this.carried += g.w.pile.clear(cx, 1);
    }
    this.lastX = blade;
    if (Math.random() < 0.5) {
      g.w.emit({
        x: blade + rand(0, 6),
        y: g.w.ground - rand(4, 14),
        vx: rand(20, 65),
        vy: rand(-75, -25),
        life: 0.45,
        max: 0.45,
        color: C.white,
        size: 3,
        kind: "puff",
        g: 220,
      });
    }
    if (!this.talked && this.x > 100) {
      this.talked = true;
      this.say(g, "滴滴！除雪车来清雪啦～", 2.8);
    }
    if (this.x > g.w.W + 90) this.dead = true;
  }
  draw(ctx: Ctx, g: Game) {
    const mound = Math.min(24, Math.sqrt(this.carried) * 0.9);
    drawSnowplow(ctx, this.x, g.w.ground, g.w.t, mound);
  }
}

// ———————————————— 小狗 ————————————————
export class Dog extends Agent {
  kind = "dog";
  height = 8;
  tx: number;
  scared = 0;
  constructor(x: number) {
    super(x);
    this.tx = x;
  }
  update(g: Game, dt: number) {
    this.timer -= dt;
    this.scared -= dt;
    if (this.state === "flee") {
      if (this.walk(this.tx, 40, dt, true) || this.timer <= 0) this.state = "idle";
    } else if (this.state === "walk") {
      if (this.walk(this.tx, 14, dt)) {
        this.state = "idle";
        this.timer = rand(1, 4);
      }
    } else {
      this.pose = "idle";
      this.anim(dt, 3);
      if (this.timer <= 0) {
        // 跟着小孩跑
        const kids = g.agents.filter((a) => a.kind === "kid");
        const k = kids.length && chance(0.6) ? pick(kids) : null;
        this.tx = clamp(k ? k.x + rand(-15, 15) : this.x + rand(-80, 80), 6, g.w.W - 6);
        this.state = "walk";
        if (chance(0.15)) this.say(g, "汪！", 1.2);
      }
    }
  }
  scare(g: Game, x: number) {
    this.state = "flee";
    this.timer = 2;
    this.scared = 2;
    this.tx = clamp(this.x + (this.x < x ? -1 : 1) * 70, 6, g.w.W - 6);
    if (chance(0.5)) this.say(g, "汪汪！", 1);
  }
  draw(ctx: Ctx, g: Game) {
    drawDog(ctx, this.x, this.y(g), this.f, this.frame, this.pose !== "idle", this.scared > 0);
  }
}

// ———————————————— 舞狮 ————————————————
export class Lion extends Agent {
  kind = "lion";
  height = 20;
  dir: number;
  shakeT = 0;
  nextShake = rand(3, 6);
  constructor(x: number, dir: number) {
    super(x);
    this.dir = dir;
    this.f = dir;
  }
  update(g: Game, dt: number) {
    this.nextShake -= dt;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      this.anim(dt, 8);
    } else {
      this.x += this.dir * 13 * dt;
      this.anim(dt, 4);
      if (this.nextShake <= 0) {
        this.shakeT = rand(1.5, 2.5);
        this.nextShake = rand(4, 8);
        if (chance(0.5)) g.w.pop(this.x + this.dir * 16, g.w.surface(this.x + this.dir * 16), 2);
      }
    }
    if ((this.dir > 0 && this.x > g.w.W + 60) || (this.dir < 0 && this.x < -60)) this.dead = true;
  }
  draw(ctx: Ctx, g: Game) {
    drawLion(ctx, this.x, this.y(g), this.f, this.frame, this.shakeT > 0);
  }
}

// ———————————————— 财神爷巡街撒金币 ————————————————
export class GodOfWealth extends Agent {
  kind = "caishen";
  height = 64;
  dir: number;
  dropT = 0.3;
  sayT = 0.8;

  constructor(x: number, dir: number) {
    super(x);
    this.dir = dir;
    this.f = dir;
  }

  update(g: Game, dt: number) {
    this.x += this.dir * 32 * dt;
    this.anim(dt, 4);
    this.dropT -= dt;
    this.sayT -= dt;
    if (this.dropT <= 0 && this.x > 20 && this.x < g.w.W - 20) {
      this.dropT = rand(0.18, 0.35);
      g.dropCoin(this.x + this.dir * 8, this.y(g) - 34);
    }
    if (this.sayT <= 0 && this.x > 40 && this.x < g.w.W - 40) {
      this.sayT = rand(3.5, 5.5);
      this.say(g, pick(["恭喜发财，红包拿来！", "财源广进，大吉大利！", "接住金币喽～"]), 2.4);
    }
    if ((this.dir > 0 && this.x > g.w.W + 70) || (this.dir < 0 && this.x < -70)) this.dead = true;
  }

  draw(ctx: Ctx, g: Game) {
    drawGodOfWealth(ctx, this.x, this.y(g), this.f, this.frame);
  }
}
