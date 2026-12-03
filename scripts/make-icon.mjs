import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

// 生成 512x512 高清平滑矢量风「闹新春」红灯笼图标（零依赖纯 Node PNG，带抗锯齿与渐变光晕）
const SIZE = 512;
const buf = Buffer.alloc(SIZE * SIZE * 4);

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function sdRoundBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function over(dst, src, a) {
  const t = clamp01(a);
  return [mix(dst[0], src[0], t), mix(dst[1], src[1], t), mix(dst[2], src[2], t), clamp01(dst[3] + t * (1 - dst[3]))];
}

for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    // 归一化到 [-1, 1]
    const nx = (x + 0.5) / SIZE * 2 - 1;
    const ny = (y + 0.5) / SIZE * 2 - 1;

    // 1. 圆角方形底板
    const dBox = sdRoundBox(nx, ny, 0.9, 0.9, 0.24);
    const boxA = 1 - smooth(-0.008, 0.008, dBox);
    if (boxA <= 0) continue;

    // 红金渐变背景
    const bgR = Math.hypot(nx * 0.9, (ny + 0.1) * 0.9);
    const bgT = clamp01(bgR / 1.15);
    let col = [mix(198, 98, bgT), mix(24, 6, bgT), mix(28, 12, bgT), boxA];

    // 金色内边框
    const borderD = Math.abs(dBox + 0.055) - 0.016;
    const borderA = (1 - smooth(-0.006, 0.006, borderD)) * boxA;
    col = over(col, [255, 198, 45], borderA * 0.92);

    // 2. 灯笼暖黄光晕
    const ly = ny + 0.05;
    const glowR = Math.hypot(nx, ly);
    const glow = Math.exp(-glowR * glowR * 3.8) * 0.52;
    col = over(col, [255, 195, 70], glow * boxA);

    // 3. 顶部挂绳
    const ropeD = sdRoundBox(nx, ny + 0.72, 0.025, 0.12, 0.01);
    col = over(col, [255, 200, 50], (1 - smooth(-0.006, 0.006, ropeD)) * boxA);

    // 4. 底部流苏
    const tasD = sdRoundBox(nx, ny - 0.62, 0.045, 0.16, 0.02);
    const tasA = (1 - smooth(-0.006, 0.006, tasD)) * boxA;
    const tasCol = Math.abs(nx) < 0.018 ? [255, 200, 40] : [230, 40, 40];
    col = over(col, tasCol, tasA);

    const knotD = Math.hypot(nx, ny - 0.45) - 0.055;
    col = over(col, [255, 195, 35], (1 - smooth(-0.006, 0.006, knotD)) * boxA);

    // 5. 灯笼主体（椭圆）
    const ex = nx / 0.54;
    const ey = ly / 0.42;
    const eDist = (Math.hypot(ex, ey) - 1) * 0.46;
    const bodyA = (1 - smooth(-0.006, 0.006, eDist)) * boxA;
    if (bodyA > 0) {
      const hi = Math.hypot((nx + 0.14) / 0.5, (ly + 0.06) / 0.38);
      const t = clamp01(hi / 1.1);
      let lc = [mix(255, 185, t), mix(240, 18, t * 0.75), mix(165, 18, t * 0.7)];
      // 筋骨暗线
      const rib1 = Math.abs(Math.hypot(nx / 0.23, ey) - 1) * 0.25;
      const ribA = 1 - smooth(-0.005, 0.01, rib1);
      lc = [mix(lc[0], 130, ribA * 0.45), mix(lc[1], 10, ribA * 0.45), mix(lc[2], 10, ribA * 0.45)];
      col = over(col, lc, bodyA);
    }

    // 6. 上下金盖
    const topCap = sdRoundBox(nx, ly + 0.39, 0.23, 0.052, 0.025);
    const botCap = sdRoundBox(nx, ly - 0.39, 0.23, 0.052, 0.025);
    const capA = (1 - smooth(-0.006, 0.006, Math.min(topCap, botCap))) * boxA;
    col = over(col, [255, 196, 36], capA);

    const idx = (y * SIZE + x) * 4;
    buf[idx] = Math.round(col[0]);
    buf[idx + 1] = Math.round(col[1]);
    buf[idx + 2] = Math.round(col[2]);
    buf[idx + 3] = Math.round(col[3] * 255);
  }
}

function crc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c ^= data[i];
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8;
ihdr[9] = 6;

const raw = Buffer.alloc(SIZE * (1 + SIZE * 4));
for (let y = 0; y < SIZE; y++) {
  raw[y * (1 + SIZE * 4)] = 0;
  buf.copy(raw, y * (1 + SIZE * 4) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw)),
  chunk("IEND", Buffer.alloc(0)),
]);

writeFileSync("app-icon.png", png);
console.log("Generated smooth app-icon.png");
