import { THEME } from './theme.js';

// ドット絵を描くための道具
// すべての図形を、THEME.pixel の大きさの四角いドットの組み合わせで描く
// ドットは画面全体で共通の格子にそろえるので、動くものもドット単位でカクッと動く
export const P = THEME.pixel;
export const INK = THEME.colors.ink;
export const PAPER = THEME.colors.paper;

// 位置を格子にそろえる
export function snap(v) {
  return Math.round(v / P) * P;
}

// ドット1つを置く（あとでまとめて fill する）
function dot(g, ix, iy) {
  g.rect(ix * P, iy * P, P, P);
}

// 格子の範囲（ドットの番号）
function cellRange(min, max) {
  return [Math.floor(min / P), Math.ceil(max / P)];
}

// 円：fill = 'solid'（中までぬる）、'ring'（ふちだけ）
// pattern(ix, iy) を渡すと、中のドットをその模様にする（true のドットだけぬる）
export function dotCircle(g, cx, cy, r, color, { mode = 'solid', thickness = 1, pattern = null } = {}) {
  const [x0, x1] = cellRange(cx - r, cx + r);
  const [y0, y1] = cellRange(cy - r, cy + r);
  const inner = r - thickness * P;
  let any = false;
  for (let iy = y0; iy < y1; iy++) {
    for (let ix = x0; ix < x1; ix++) {
      const d = Math.hypot((ix + 0.5) * P - cx, (iy + 0.5) * P - cy);
      if (d > r) continue;
      const onEdge = d > inner;
      if (mode === 'ring' && !onEdge) {
        if (!pattern || !pattern(ix, iy)) continue;
      } else if (!onEdge && pattern && !pattern(ix, iy)) {
        continue;
      }
      dot(g, ix, iy);
      any = true;
    }
  }
  if (any) g.fill(color);
}

// 円のふちを点線にする（角度で区切る）。phase をずらすと点線が動いて見える
export function dotDashedRing(g, cx, cy, r, color, dashDots, phase = 0) {
  const [x0, x1] = cellRange(cx - r, cx + r);
  const [y0, y1] = cellRange(cy - r, cy + r);
  const inner = r - P * 1.5;
  const segments = Math.max(6, Math.round((2 * Math.PI * r) / (dashDots * P * 2)));
  let any = false;
  for (let iy = y0; iy < y1; iy++) {
    for (let ix = x0; ix < x1; ix++) {
      const dx = (ix + 0.5) * P - cx;
      const dy = (iy + 0.5) * P - cy;
      const d = Math.hypot(dx, dy);
      if (d > r || d <= inner) continue;
      const a = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
      if ((Math.floor(a * segments * 2) + phase) % 2 !== 0) continue;
      dot(g, ix, iy);
      any = true;
    }
  }
  if (any) g.fill(color);
}

// 回転した長方形（壁）：中心 x, y、幅 w、高さ h、角度 angle（ラジアン）
// pattern(ix, iy) が false のドットはぬらない（ねじの穴などに使う）
export function dotRotRect(g, o, color, { mode = 'solid', pattern = null } = {}) {
  const cos = Math.cos(o.angle);
  const sin = Math.sin(o.angle);
  const hw = o.w / 2;
  const hh = o.h / 2;
  const ext = Math.abs(hw * cos) + Math.abs(hh * sin);
  const eyt = Math.abs(hw * sin) + Math.abs(hh * cos);
  const [x0, x1] = cellRange(o.x - ext, o.x + ext);
  const [y0, y1] = cellRange(o.y - eyt, o.y + eyt);
  let any = false;
  for (let iy = y0; iy < y1; iy++) {
    for (let ix = x0; ix < x1; ix++) {
      const dx = (ix + 0.5) * P - o.x;
      const dy = (iy + 0.5) * P - o.y;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      if (Math.abs(lx) > hw || Math.abs(ly) > hh) continue;
      const onEdge = Math.abs(lx) > hw - P || Math.abs(ly) > hh - P;
      if (mode === 'ring' && !onEdge) {
        if (!pattern || !pattern(ix, iy, lx, ly)) continue;
      } else if (!onEdge && pattern && !pattern(ix, iy, lx, ly)) {
        continue;
      }
      dot(g, ix, iy);
      any = true;
    }
  }
  if (any) g.fill(color);
}

// 直線（格子の上をたどる）。dash = [ぬる数, あける数] で点線
export function dotLine(g, x1, y1, x2, y2, color, dash = null) {
  let ix = Math.floor(x1 / P);
  let iy = Math.floor(y1 / P);
  const ex = Math.floor(x2 / P);
  const ey = Math.floor(y2 / P);
  const dx = Math.abs(ex - ix);
  const dy = -Math.abs(ey - iy);
  const sx = ix < ex ? 1 : -1;
  const sy = iy < ey ? 1 : -1;
  let err = dx + dy;
  let n = 0;
  let any = false;
  for (;;) {
    if (!dash || n % (dash[0] + dash[1]) < dash[0]) {
      dot(g, ix, iy);
      any = true;
    }
    n++;
    if (ix === ex && iy === ey) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; ix += sx; }
    if (e2 <= dx) { err += dx; iy += sy; }
  }
  if (any) g.fill(color);
}

// 三角形（矢じりや旗）
export function dotTriangle(g, ax, ay, bx, by, cx, cy, color) {
  const [x0, x1] = cellRange(Math.min(ax, bx, cx), Math.max(ax, bx, cx));
  const [y0, y1] = cellRange(Math.min(ay, by, cy), Math.max(ay, by, cy));
  const side = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  let any = false;
  for (let iy = y0; iy < y1; iy++) {
    for (let ix = x0; ix < x1; ix++) {
      const px = (ix + 0.5) * P;
      const py = (iy + 0.5) * P;
      const d1 = side(ax, ay, bx, by, px, py);
      const d2 = side(bx, by, cx, cy, px, py);
      const d3 = side(cx, cy, ax, ay, px, py);
      const neg = d1 < 0 || d2 < 0 || d3 < 0;
      const pos = d1 > 0 || d2 > 0 || d3 > 0;
      if (neg && pos) continue;
      dot(g, ix, iy);
      any = true;
    }
  }
  if (any) g.fill(color);
}

// 格子にそろった長方形（x, y, w, h はドットの数ではなく px。格子にそろえて描く）
export function dotBox(g, x, y, w, h, color) {
  g.rect(snap(x), snap(y), Math.max(P, snap(w)), Math.max(P, snap(h))).fill(color);
}

// 格子にそろった四角い枠（太さはドットの数）
export function dotFrame(g, x, y, w, h, color, thick = 1) {
  const t = thick * P;
  const X = snap(x);
  const Y = snap(y);
  const W = snap(w);
  const H = snap(h);
  g.rect(X, Y, W, t).rect(X, Y + H - t, W, t).rect(X, Y, t, H).rect(X + W - t, Y, t, H).fill(color);
}
