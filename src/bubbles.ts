// 对话气泡（DOM 元素，保证中文清晰）
export interface Anchor {
  x: number;
  y: number;
}

interface B {
  el: HTMLDivElement;
  life: number;
  anchor: () => Anchor;
}

export class Bubbles {
  private list: B[] = [];
  constructor(
    private root: HTMLElement,
    private scale: () => number,
  ) {}

  say(text: string, anchor: () => Anchor, dur = 2.6) {
    if (this.list.length >= 5) return;
    const el = document.createElement("div");
    el.className = "bubble";
    el.textContent = text;
    this.root.appendChild(el);
    const b = { el, life: dur, anchor };
    this.list.push(b);
    this.place(b);
  }

  private place(b: B) {
    const a = b.anchor();
    const s = this.scale();
    b.el.style.left = `${a.x * s}px`;
    b.el.style.top = `${a.y * s - 6}px`;
  }

  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.life -= dt;
      this.place(b);
      if (b.life < 0.4 && !b.el.classList.contains("fade")) b.el.classList.add("fade");
      if (b.life <= 0) {
        b.el.remove();
        this.list.splice(i, 1);
      }
    }
  }

  clear() {
    this.list.forEach((b) => b.el.remove());
    this.list = [];
  }
}
