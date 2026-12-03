// 顶部灯笼串 + 活动窗口上的小灯笼（平滑矢量版）
import { C, Ctx } from "./core";
import { drawLantern } from "./sprites";
import { World } from "./world";

function rope(ctx: Ctx, x0: number, x1: number, y: number, sag: number) {
  ctx.strokeStyle = C.rope;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y);
  ctx.stroke();
}

/** 一串波浪形绳子，每段最低点挂灯笼 */
function lanternString(ctx: Ctx, w: World, x0: number, x1: number, y: number, span: number, sag: number, small: boolean, phase: number) {
  const n = Math.max(1, Math.round((x1 - x0) / span));
  const seg = (x1 - x0) / n;
  const lit = w.night;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * seg;
    rope(ctx, a, a + seg, y, sag);
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.arc(a, y, 2, 0, Math.PI * 2);
    ctx.fill();

    const mx = a + seg / 2;
    const swing = Math.sin(w.t * 1.4 + i * 0.9 + phase) * (small ? 1.2 : 2.4);
    const ly = y + sag;
    ctx.strokeStyle = C.rope;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(mx, ly);
    ctx.lineTo(mx + swing, ly + (small ? 3 : 5));
    ctx.stroke();
    drawLantern(ctx, mx + swing, ly + (small ? 3 : 5), lit, small);
  }
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(x1, y, 2, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTopLanterns(ctx: Ctx, w: World) {
  lanternString(ctx, w, -4, w.W + 4, w.top + 2, 128, 12, false, 0);
}

/** 平滑跟随活动窗口 */
export class WinLanterns {
  cur: { x: number; y: number; w: number } | null = null;
  alpha = 0;

  update(w: World, dt: number) {
    const tgt = w.win;
    const visible = !!tgt && tgt.w > 220 && tgt.y > w.top + 36;
    if (visible) {
      if (!this.cur || this.alpha <= 0.05) this.cur = { x: tgt.x, y: tgt.y, w: tgt.w };
      const k = Math.min(1, dt * 18);
      this.cur.x += (tgt.x - this.cur.x) * k;
      this.cur.y += (tgt.y - this.cur.y) * k;
      this.cur.w += (tgt.w - this.cur.w) * k;
      this.alpha = Math.min(1, this.alpha + dt * 3);
    } else {
      this.alpha = Math.max(0, this.alpha - dt * 4);
    }
  }

  draw(ctx: Ctx, w: World) {
    if (!this.cur || this.alpha <= 0) return;
    ctx.globalAlpha = this.alpha;
    const { x, y, w: ww } = this.cur;
    lanternString(ctx, w, x + 10, x + ww - 10, Math.round(y), 84, 7, true, 2);
    ctx.globalAlpha = 1;
  }
}
