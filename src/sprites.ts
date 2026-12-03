// 高清矢量 Q 版插画风精灵（抗锯齿、渐变光影、圆润造型）
import { C, Ctx, hash } from "./core";

export type Size = "kid" | "adult" | "elder";
export type Hat = "none" | "tiger" | "beanie" | "pigtails" | "bun" | "leifeng" | "melon" | "scarf";
export type Pose = "idle" | "walk" | "run" | "cheer" | "ears" | "bow" | "give" | "throw" | "throwEnd" | "sweep" | "build" | "drum" | "kick" | "squat" | "whip";
export type Hold = "none" | "haws" | "envelope" | "gift" | "broom" | "pole" | "sparkler" | "drum" | "snowball" | "lantern" | "hoop" | "whip";

export interface Look {
  size: Size;
  skin: string;
  hair: string;
  hat: Hat;
  hatColor: string;
  coat: string;
  trim: string;
  pants: string;
  robe?: boolean;
  female?: boolean;
}

const OL = "#3a1e16";

export function personHeight(size: Size) {
  return size === "kid" ? 44 : 56;
}

function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function circle(ctx: Ctx, x: number, y: number, r: number, fill: string, stroke?: string) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

export function drawPerson(
  ctx: Ctx,
  x: number,
  y: number,
  f: number,
  look: Look,
  pose: Pose,
  frame: number,
  hold: Hold = "none",
  t = 0,
) {
  const s = look.size === "kid" ? 0.78 : 1.0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f * s, s);
  if (pose === "cheer" && frame % 2 === 1) ctx.translate(0, -4);
  if (pose === "squat") ctx.translate(0, 8);

  // 脚底柔和投影
  ctx.fillStyle = "rgba(25, 15, 10, 0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  const moving = pose === "walk" || pose === "run";
  const step = moving ? (frame % 2 === 0 ? 1 : -1) : 0;
  const stride = pose === "run" ? 5 : 3;

  // —— 腿与棉鞋 ——
  const drawLeg = (lx: number, lift: number, dark: boolean) => {
    rrect(ctx, lx - 3, -15 - lift, 6, 12, 3, dark ? shade(look.pants, 0.8) : look.pants, OL);
    rrect(ctx, lx - 3.5, -5 - lift, 8, 5, 2.5, C.shoe, OL);
  };
  if (pose === "kick") {
    drawLeg(-4, 0, true);
    drawLeg(7, frame % 2 === 1 ? 8 : 2, false);
  } else {
    drawLeg(-4 - step * stride, step > 0 ? 2 : 0, true);
    drawLeg(4 + step * stride, step < 0 ? 2 : 0, false);
  }

  // —— 身体（圆润唐装棉袄）——
  const bodyTop = -36;
  const bodyH = look.robe ? 25 : 22;
  rrect(ctx, -10, bodyTop, 20, bodyH, 7, look.coat, OL);

  // 高光
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.roundRect(-8, bodyTop + 2, 6, bodyH - 6, 3);
  ctx.fill();

  // 下摆与领口毛边
  rrect(ctx, -10, bodyTop + bodyH - 4, 20, 4, 2, look.trim, OL);
  rrect(ctx, -7, bodyTop - 1, 14, 4, 2, look.trim, OL);

  // 金色盘扣
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = C.gold;
    ctx.fillRect(0, bodyTop + 6 + i * 4, 4, 1.8);
  }

  // —— 头部（Q版圆脸）——
  const headY = pose === "bow" ? -44 : -46;
  const headX = pose === "bow" ? 3 : 0;
  ctx.save();
  ctx.translate(headX, headY);

  // 头部阴影渐变
  const sg = ctx.createRadialGradient(-3, -3, 2, 0, 0, 14);
  sg.addColorStop(0, "#ffe0c2");
  sg.addColorStop(1, look.skin);
  circle(ctx, 0, 0, 11.5, look.skin, OL);
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();

  // 眼睛（偏向右，表示面向方向）
  const drawEye = (ex: number, ey: number) => {
    ctx.fillStyle = C.eye;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 1.6, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(ex - 0.5, ey - 0.7, 0.7, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(0.5, 0.5);
  drawEye(6.5, 0.5);

  // 腮红
  ctx.fillStyle = "rgba(242, 120, 115, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-2, 4, 2.4, 1.4, 0, 0, Math.PI * 2);
  ctx.ellipse(8, 4, 2.4, 1.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 小嘴
  ctx.strokeStyle = pose === "cheer" || pose === "ears" ? C.redD : "#b56550";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  if (pose === "cheer" || pose === "ears") {
    ctx.arc(3.5, 4.5, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = C.redD;
    ctx.fill();
  } else {
    ctx.arc(3.5, 4, 2.5, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // 老人白胡须
  if (look.size === "elder") {
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.moveTo(-1, 6);
    ctx.quadraticCurveTo(3.5, 14, 8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ccc";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 头发与帽子
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.arc(0, -1, 11.5, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
  drawHat(ctx, look);

  ctx.restore();

  // —— 手臂 ——
  const coatD = shade(look.coat, 0.82);
  const drawArm = (ax: number, ay: number, ang: number) => {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    rrect(ctx, -2.5, 0, 5, 13, 2.5, coatD, OL);
    circle(ctx, 0, 14, 2.8, look.skin, OL);
    ctx.restore();
  };

  if (pose === "cheer") {
    drawArm(-9, -32, -2.4);
    drawArm(9, -32, 2.4);
  } else if (pose === "ears") {
    drawArm(-9, -33, -2.6);
    drawArm(9, -33, 2.6);
  } else if (pose === "bow") {
    drawArm(8, -31, -0.9);
  } else if (pose === "give" || pose === "build") {
    drawArm(-8, -32, 0.15);
    drawArm(8, -31, -1.2 + (pose === "build" ? (frame % 2) * 0.3 : 0));
  } else if (pose === "throw") {
    drawArm(-8, -33, -2.5);
    drawArm(8, -32, 0.2);
  } else if (pose === "throwEnd") {
    drawArm(-8, -32, 0.3);
    drawArm(8, -32, -1.3);
  } else if (pose === "sweep" || pose === "drum") {
    drawArm(-7, -31, -0.7 + (frame % 2) * 0.25);
    drawArm(8, -31, -1.0 + (frame % 2) * 0.25);
  } else if (pose === "whip") {
    drawArm(-8, -32, 0.2);
    drawArm(8, -31, frame % 2 === 0 ? -2.1 : -0.7);
  } else {
    drawArm(-9, -32, 0.15);
    const frontAng =
      hold === "pole" || hold === "haws" || hold === "sparkler" || hold === "envelope" || hold === "lantern" || hold === "hoop"
        ? -1.1
        : -0.15;
    drawArm(9, -32, frontAng);
  }

  // —— 手持物 ——
  drawHold(ctx, hold, frame, t);

  ctx.restore();
}

function drawHat(ctx: Ctx, look: Look) {
  const c = look.hatColor;
  switch (look.hat) {
    case "tiger": // 虎头帽
      circle(ctx, -8, -10, 4, C.orange, OL);
      circle(ctx, 8, -10, 4, C.orange, OL);
      ctx.fillStyle = C.orange;
      ctx.beginPath();
      ctx.arc(0, -3, 12, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = OL;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      rrect(ctx, -11, -5, 22, 3.5, 1.5, C.white, OL);
      // 王字
      ctx.fillStyle = C.shoe;
      ctx.fillRect(-1, -11, 5, 1.5);
      ctx.fillRect(1, -11, 1.5, 4);
      ctx.fillRect(-1, -8, 5, 1.5);
      break;
    case "beanie":
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(0, -3, 11.8, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = OL;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      rrect(ctx, -12, -5, 24, 4, 2, C.white, OL);
      circle(ctx, 0, -16, 3.5, C.white, OL);
      break;
    case "pigtails":
      circle(ctx, -11, -3, 4.5, look.hair, OL);
      circle(ctx, 11, -3, 4.5, look.hair, OL);
      circle(ctx, -10, -7, 2.2, c, OL);
      circle(ctx, 10, -7, 2.2, c, OL);
      break;
    case "bun":
      circle(ctx, -6, -11, 5, look.hair, OL);
      circle(ctx, -4, -12, 2.2, c, OL);
      break;
    case "leifeng":
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(0, -3, 12, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = OL;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      rrect(ctx, -12, -5, 24, 5, 2, C.fur, OL);
      rrect(ctx, -13, -3, 4, 9, 2, C.fur, OL);
      circle(ctx, 2, -8, 2.2, C.red);
      break;
    case "melon":
      ctx.fillStyle = "#2b2b2b";
      ctx.beginPath();
      ctx.arc(0, -3, 11.8, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = OL;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      circle(ctx, 0, -14, 2.5, C.red, OL);
      break;
    case "scarf":
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(0, -2, 12.2, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      rrect(ctx, -12, -4, 4, 10, 2, c, OL);
      break;
  }
}

function drawHold(ctx: Ctx, hold: Hold, frame: number, t: number) {
  switch (hold) {
    case "haws": {
      ctx.strokeStyle = C.brownL;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(20, -24);
      ctx.lineTo(22, -44);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const y = -42 + i * 4.5;
        circle(ctx, 21.5, y, 2.8, i % 2 ? C.redL : C.red, OL);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(20.6, y - 0.8, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "envelope":
      rrect(ctx, 18, -32, 7, 9, 1.5, C.red, OL);
      ctx.fillStyle = C.gold;
      ctx.fillRect(18.5, -28, 6, 1.5);
      break;
    case "gift":
      rrect(ctx, 8, -22, 10, 10, 2, C.red, OL);
      ctx.fillStyle = C.gold;
      ctx.fillRect(12, -22, 2, 10);
      ctx.fillRect(8, -18, 10, 2);
      break;
    case "sparkler": {
      ctx.strokeStyle = C.grey;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(19, -24);
      ctx.lineTo(23, -38);
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const a = t * 12 + i * 1.25;
        ctx.fillStyle = i % 2 ? C.yellow : C.white;
        ctx.beginPath();
        ctx.arc(23 + Math.cos(a) * 4, -39 + Math.sin(a) * 4, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "pole": {
      ctx.strokeStyle = C.brown;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-6, -24);
      ctx.lineTo(-6, -68);
      ctx.stroke();
      rrect(ctx, -14, -74, 16, 14, 6, C.yellow, OL);
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI * 0.85 + (i / 7) * Math.PI * 0.7;
        const sx = -6 + Math.cos(a) * 14;
        const sy = -68 + Math.sin(a) * 14;
        ctx.strokeStyle = C.brownL;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-6, -68);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        circle(ctx, sx, sy, 2.2, i % 2 ? C.red : C.redL, OL);
      }
      break;
    }
    case "broom": {
      const sw = (frame % 2) * 4;
      ctx.strokeStyle = C.brownL;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(6, -30);
      ctx.lineTo(26 + sw, -5);
      ctx.stroke();
      ctx.fillStyle = C.goldD;
      ctx.beginPath();
      ctx.moveTo(22 + sw, -9);
      ctx.lineTo(35 + sw, -2);
      ctx.lineTo(28 + sw, 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = OL;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }
    case "drum": {
      rrect(ctx, 13, -28, 12, 12, 3, C.red, OL);
      ctx.fillStyle = C.gold;
      ctx.fillRect(14, -27, 10, 2);
      ctx.fillRect(14, -19, 10, 2);
      const b = (frame % 2) * 3;
      ctx.strokeStyle = C.brown;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, -32 + b);
      ctx.lineTo(18, -26 + b);
      ctx.stroke();
      circle(ctx, 18, -33 + b, 2.2, C.white, OL);
      break;
    }
    case "snowball":
      circle(ctx, -10, -42, 4, C.white, "#b8cbe6");
      break;
    case "lantern": {
      // 手提红灯笼
      ctx.strokeStyle = C.brown;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, -26);
      ctx.lineTo(28, -31);
      ctx.stroke();
      const sw = Math.sin(t * 4) * 1.5;
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(28, -31);
      ctx.lineTo(28 + sw, -25);
      ctx.stroke();
      const g = ctx.createRadialGradient(28 + sw, -20, 1, 28 + sw, -20, 14);
      g.addColorStop(0, "rgba(255, 200, 70, 0.5)");
      g.addColorStop(1, "rgba(255, 140, 20, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(28 + sw, -20, 14, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, 28 + sw, -20, 5.5, C.redL, OL);
      rrect(ctx, 25 + sw, -26, 6, 2, 1, C.gold, OL);
      rrect(ctx, 25 + sw, -15, 6, 2, 1, C.gold, OL);
      break;
    }
    case "hoop": {
      // 推铁圈（铁钩 + 滚动铁圈）
      ctx.strokeStyle = "#495057";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, -24);
      ctx.lineTo(31, -8);
      ctx.stroke();
      ctx.strokeStyle = "#2b2d42";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(34, -12, 11.5, 0, Math.PI * 2);
      ctx.stroke();
      // 滚动辐条反光
      const a = t * 8;
      ctx.strokeStyle = "#adb5bd";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(34, -12, 11.5, a, a + 1.1);
      ctx.stroke();
      break;
    }
    case "whip": {
      // 抽陀螺小鞭子
      const down = frame % 2 === 1;
      ctx.strokeStyle = C.brown;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, -25);
      ctx.lineTo(26, down ? -18 : -38);
      ctx.stroke();
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(26, down ? -18 : -38);
      ctx.quadraticCurveTo(32, down ? -8 : -28, 34, down ? -3 : -24);
      ctx.stroke();
      break;
    }
  }
}

function shade(hex: string, factor: number) {
  const n = parseInt(hex.slice(1), 16);
  const c255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${c255(((n >> 16) & 255) * factor)},${c255(((n >> 8) & 255) * factor)},${c255((n & 255) * factor)})`;
}

// —— 小狗（Q版柴犬）——
export function drawDog(ctx: Ctx, x: number, y: number, f: number, frame: number, moving: boolean, scared = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, 1);
  const c = "#d99b56";
  const d = "#a3682e";

  const s = moving ? (frame % 2) * 2 - 1 : 0;
  rrect(ctx, -9 + s, -7, 4, 7, 2, d, OL);
  rrect(ctx, 3 - s, -7, 4, 7, 2, d, OL);

  // 身体
  rrect(ctx, -11, -15, 19, 10, 5, c, OL);
  ctx.fillStyle = "#f7dfc2";
  ctx.beginPath();
  ctx.ellipse(-1, -8, 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // 尾巴
  ctx.strokeStyle = c;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-10, -12);
  ctx.quadraticCurveTo(-15, scared ? -8 : -18 - (frame % 2) * 3, -12, scared ? -6 : -20);
  ctx.stroke();

  // 头
  const hy = scared ? -16 : -19;
  circle(ctx, 8, hy, 7.5, c, OL);
  circle(ctx, 4, hy - 5, 3, d, OL); // 耳朵
  circle(ctx, 11, hy - 1, 1.5, C.eye); // 眼
  circle(ctx, 15, hy + 1, 1.6, C.eye); // 鼻
  rrect(ctx, 2, -15, 7, 2.5, 1, C.red, OL); // 项圈
  circle(ctx, 7, -12, 1.8, C.gold, OL); // 铃铛
  ctx.restore();
}

// —— 醒狮 ——
export function drawLion(ctx: Ctx, x: number, y: number, f: number, frame: number, shake: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, 1);
  const hop = (frame % 2) * 3;
  const b = shake ? (frame % 2) * -5 : -hop;

  // 腿
  [-24, -14, 8, 18].forEach((lx, i) => {
    const lift = (i + frame) % 2 === 0 ? 3 : 0;
    rrect(ctx, lx - 3, -14 - lift, 6, 12, 2, C.yellow, OL);
    rrect(ctx, lx - 3.5, -4 - lift, 7, 4, 2, "#222", OL);
  });

  // 狮身披布
  rrect(ctx, -32, -32 - hop, 46, 18, 8, C.red, OL);
  ctx.fillStyle = C.gold;
  for (let i = -26; i < 10; i += 8) {
    ctx.beginPath();
    ctx.arc(i, -23 - hop, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  rrect(ctx, -32, -17 - hop, 46, 4, 2, C.white, OL);

  // 狮头
  ctx.save();
  ctx.translate(20, -32 + b);
  circle(ctx, 0, 0, 14, C.red, OL);
  circle(ctx, 0, -15, 3.5, C.gold, OL); // 独角
  rrect(ctx, -10, -8, 18, 4, 2, C.green, OL); // 绒眉
  circle(ctx, 4, -2, 4, C.white, OL); // 眼白
  circle(ctx, 5.5, -2, 2, C.eye); // 眼珠
  circle(ctx, 13, 1, 3.5, C.gold, OL); // 鼻子
  const open = (frame % 2) * 3;
  rrect(ctx, -4, 6, 16, 4 + open, 2, C.white, OL); // 嘴
  rrect(ctx, -6, 10 + open, 18, 4, 2, C.gold, OL); // 下巴
  circle(ctx, -10, 2, 4, C.greenL, OL); // 耳绒
  ctx.restore();

  ctx.restore();
}

// —— 红灯笼（柔和光晕 + 椭圆灯身 + 筋骨 + 流苏）——
export function drawLantern(ctx: Ctx, x: number, y: number, lit: boolean, small = false) {
  ctx.save();
  ctx.translate(x, y);
  const w = small ? 8 : 13;
  const h = small ? 7 : 11;

  if (lit) {
    const glow = ctx.createRadialGradient(0, h, 2, 0, h, small ? 22 : 36);
    glow.addColorStop(0, "rgba(255, 190, 60, 0.42)");
    glow.addColorStop(1, "rgba(255, 140, 20, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, h, small ? 22 : 36, 0, Math.PI * 2);
    ctx.fill();
  }

  // 灯身渐变
  const lg = ctx.createRadialGradient(-w * 0.25, h * 0.8, 1, 0, h, w * 1.1);
  lg.addColorStop(0, lit ? "#fff1a8" : "#ff7b6b");
  lg.addColorStop(0.45, lit ? "#ff4028" : C.red);
  lg.addColorStop(1, C.redD);

  ctx.beginPath();
  ctx.ellipse(0, h, w, h * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 灯笼筋骨
  ctx.strokeStyle = "rgba(130, 10, 10, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, h, w * 0.45, h * 0.82, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 金盖与金底
  rrect(ctx, -w * 0.5, 0, w, small ? 2.5 : 3.5, 1.5, C.gold, OL);
  rrect(ctx, -w * 0.5, h * 1.75, w, small ? 2.5 : 3.5, 1.5, C.gold, OL);

  // 流苏
  ctx.strokeStyle = C.red;
  ctx.lineWidth = small ? 1.8 : 2.6;
  ctx.beginPath();
  ctx.moveTo(0, h * 1.9);
  ctx.lineTo(0, h * 1.9 + (small ? 6 : 11));
  ctx.stroke();
  circle(ctx, 0, h * 1.9 + 1.5, small ? 1.5 : 2.2, C.gold);

  ctx.restore();
}

// —— 雪人（三层渐变雪球 + 围巾 + 胡萝卜鼻 + 毛线帽）——
export function drawSnowman(ctx: Ctx, x: number, y: number, stage: number) {
  ctx.save();
  ctx.translate(x, y);
  const ball = (cy: number, r: number) => {
    const g = ctx.createRadialGradient(-r * 0.3, cy - r * 0.3, 1, 0, cy, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.75, "#eef4ff");
    g.addColorStop(1, "#c2d3ec");
    circle(ctx, 0, cy, r, "#fff", "#adc0de");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, cy, r - 0.5, 0, Math.PI * 2);
    ctx.fill();
  };

  if (stage >= 1) ball(-10, 12);
  if (stage >= 2) ball(-24, 9);
  if (stage >= 3) {
    ball(-36, 7);
    // 树枝手
    ctx.strokeStyle = C.brown;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -25);
    ctx.lineTo(-17, -30);
    ctx.moveTo(8, -25);
    ctx.lineTo(17, -30);
    ctx.stroke();
    // 纽扣与五官
    circle(ctx, 0, -26, 1.3, C.eye);
    circle(ctx, 0, -21, 1.3, C.eye);
    circle(ctx, -2.5, -37, 1.2, C.eye);
    circle(ctx, 2.5, -37, 1.2, C.eye);
    ctx.fillStyle = C.orange;
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.lineTo(7, -34);
    ctx.lineTo(0, -33);
    ctx.closePath();
    ctx.fill();
    // 红围巾与红帽
    rrect(ctx, -7, -30, 14, 3.5, 1.5, C.red, OL);
    rrect(ctx, 3, -29, 3.5, 8, 1.5, C.red, OL);
    ctx.fillStyle = C.red;
    ctx.beginPath();
    ctx.arc(0, -40, 7, Math.PI, 0);
    ctx.fill();
    rrect(ctx, -8, -42, 16, 3, 1.5, C.white, OL);
    circle(ctx, 0, -48, 2.5, C.white, OL);
  }
  ctx.restore();
}

// —— 年桔盆栽（南方）——
export function drawKumquat(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  rrect(ctx, -11, -12, 22, 12, 3, C.redD, OL);
  rrect(ctx, -13, -13, 26, 3.5, 1.5, C.gold, OL);
  ctx.strokeStyle = C.brown;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(0, -22);
  ctx.stroke();

  circle(ctx, 0, -30, 13, C.green, OL);
  circle(ctx, -7, -27, 9, C.green);
  circle(ctx, 7, -27, 9, C.green);
  circle(ctx, -3, -34, 8, C.greenL);

  for (let i = 0; i < 14; i++) {
    const ox = (hash(i, 3) - 0.5) * 20;
    const oy = -39 + hash(i, 7) * 16;
    circle(ctx, ox, oy, 2.3, i % 3 ? C.orange : C.gold, "#a85a00");
  }
  rrect(ctx, 7, -29, 4, 6, 1, C.red, OL);
  ctx.restore();
}

// —— 地上的一挂鞭炮 ——
export function drawFireString(ctx: Ctx, x: number, y: number, total: number, burned: number, t: number) {
  for (let i = burned; i < total; i++) {
    const px = x + i * 5;
    rrect(ctx, px, y - 6, 4, 6, 1, i % 2 ? C.red : C.redL, OL);
    ctx.fillStyle = C.gold;
    ctx.fillRect(px + 0.5, y - 5.5, 3, 1.5);
  }
  ctx.fillStyle = C.redD;
  ctx.fillRect(x + total * 5, y - 3, 6, 3);
  if (burned < total) {
    const fx = x + burned * 5 - 1;
    circle(ctx, fx, y - 7, 2.5, Math.floor(t * 20) % 2 ? C.yellow : C.white);
  }
}

// —— 铲雪车（北方大雪出场）——
export function drawSnowplow(ctx: Ctx, x: number, y: number, t: number, mound: number) {
  ctx.save();
  ctx.translate(x, y);

  // 车前堆起的积雪波浪
  if (mound > 2) {
    const mh = Math.min(26, mound * 1.4);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.quadraticCurveTo(46, -mh, 58, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#c5d3ea";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // 车身底盘
  rrect(ctx, -38, -22, 58, 15, 4, "#f77f00", OL);
  // 驾驶室
  rrect(ctx, -12, -40, 28, 22, 5, "#fcbf49", OL);
  // 车窗玻璃
  rrect(ctx, -4, -37, 17, 11, 2.5, "#8ecae6", OL);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.fillRect(-2, -35, 5, 7);

  // 车顶闪烁警示灯
  const blink = Math.floor(t * 6) % 2 === 0;
  if (blink) {
    const g = ctx.createRadialGradient(2, -44, 1, 2, -44, 14);
    g.addColorStop(0, "rgba(255, 190, 11, 0.8)");
    g.addColorStop(1, "rgba(255, 190, 11, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(2, -44, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  rrect(ctx, -1, -45, 6, 5, 2, blink ? "#ffe066" : "#d48806", OL);

  // 车尾“除雪”字样装饰条
  rrect(ctx, -36, -20, 22, 11, 2, C.red, OL);
  ctx.fillStyle = C.gold;
  ctx.fillRect(-33, -16, 16, 2.5);

  // 大铲雪斗（车头前方弧形钢铲）
  ctx.fillStyle = "#5c677d";
  ctx.beginPath();
  ctx.moveTo(20, -22);
  ctx.quadraticCurveTo(34, -14, 36, 0);
  ctx.lineTo(24, 0);
  ctx.quadraticCurveTo(22, -12, 16, -20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // 铲斗警示斜纹
  ctx.fillStyle = C.yellow;
  ctx.fillRect(23, -10, 7, 3);

  // 两个大车轮
  for (const wx of [-24, 6]) {
    circle(ctx, wx, -6, 7.5, "#2b2d42", OL);
    circle(ctx, wx, -6, 3.2, "#adb5bd", OL);
  }

  ctx.restore();
}

// —— 地上旋转的陀螺 ——
export function drawTop(ctx: Ctx, x: number, y: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  const wobble = Math.sin(t * 18) * 0.14;
  ctx.rotate(wobble);
  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.moveTo(-6, -10);
  ctx.lineTo(6, -10);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  rrect(ctx, -6, -13, 12, 4, 2, C.gold, OL);
  ctx.restore();
}

// —— 鸡毛毽子 ——
export function drawShuttlecock(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  const cols = [C.redL, C.gold, C.greenL];
  for (let i = -1; i <= 1; i++) {
    ctx.strokeStyle = cols[i + 1];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(i * 4, -9);
    ctx.stroke();
  }
  rrect(ctx, -3, -3, 6, 3, 1, C.brown, OL);
  ctx.restore();
}

// —— 玻璃弹珠 ——
export function drawMarbles(ctx: Ctx, x: number, y: number) {
  const cols = ["#4cc9f0", "#f72585", "#80ed99", "#ffd166"];
  for (let i = 0; i < 4; i++) {
    const mx = x + (i - 1.5) * 6;
    const my = y - 2.5 - (i % 2) * 1.5;
    circle(ctx, mx, my, 2.6, cols[i], OL);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(mx - 0.8, my - 0.8, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

// —— 财神爷（官帽、红袍、大金元宝）——
export function drawGodOfWealth(ctx: Ctx, x: number, y: number, f: number, frame: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, 1);
  const bob = (frame % 2) * -2;

  ctx.fillStyle = "rgba(25, 15, 10, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 红金官袍
  rrect(ctx, -13, -38 + bob, 26, 35, 8, C.red, OL);
  rrect(ctx, -13, -10 + bob, 26, 7, 2, C.gold, OL);
  rrect(ctx, -5, -36 + bob, 10, 26, 2, C.gold, OL); // 玉带垂饰
  rrect(ctx, -13, -24 + bob, 26, 4, 1.5, C.gold, OL); // 玉带

  // 圆脸 + 长胡须
  circle(ctx, 0, -48 + bob, 11.5, C.skin, OL);
  circle(ctx, -3, -49 + bob, 1.5, C.eye);
  circle(ctx, 4, -49 + bob, 1.5, C.eye);
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.moveTo(-5, -42 + bob);
  ctx.quadraticCurveTo(0, -30 + bob, 6, -42 + bob);
  ctx.closePath();
  ctx.fill();

  // 财神官帽（双翅）
  rrect(ctx, -11, -63 + bob, 22, 9, 4, C.redD, OL);
  rrect(ctx, -12, -57 + bob, 24, 3.5, 1.5, C.gold, OL);
  rrect(ctx, -22, -62 + bob, 11, 4, 2, C.gold, OL);
  rrect(ctx, 11, -62 + bob, 11, 4, 2, C.gold, OL);

  // 手捧大金元宝
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.moveTo(-2, -26 + bob);
  ctx.quadraticCurveTo(8, -20 + bob, 18, -26 + bob);
  ctx.lineTo(15, -31 + bob);
  ctx.lineTo(1, -31 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  circle(ctx, 8, -31 + bob, 4, C.yellow, OL);

  ctx.restore();
}

// —— 闪烁金币 ——
export function drawCoin(ctx: Ctx, x: number, y: number, t: number) {
  const spin = Math.abs(Math.cos(t * 6 + x)) * 0.7 + 0.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(spin, 1);
  circle(ctx, 0, 0, 4, C.gold, "#a86a00");
  ctx.fillStyle = "#fff3b0";
  ctx.fillRect(-1, -1.5, 2, 3);
  ctx.restore();
}
