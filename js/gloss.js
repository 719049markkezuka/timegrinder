import { THEME } from './theme.js';

// つやのある立体の見た目を描くための道具（色、角の丸さ、つやの強さは theme.js）

// 文字：太く丸みのある書体。italic と縁取り（stroke）は帯の文字に使う
export function makeText(value, size, { color = 0xffffff, weight = THEME.font.weight, italic = false, stroke = null, anchorX = 0, anchorY = 0 } = {}) {
  const style = {
    fontFamily: THEME.font.family,
    fontSize: size,
    fontWeight: weight,
    fill: color,
    fontStyle: italic ? 'italic' : 'normal',
    padding: 6,
  };
  if (stroke) style.stroke = { color: stroke.color, width: stroke.width, join: 'round' };
  const t = new PIXI.Text({ text: value, style });
  t.anchor.set(anchorX, anchorY);
  return t;
}

// 帯の文字：太い斜体の白い文字に、青い縁取り
export function bandText(value, size, color = THEME.band.textColor, anchorX = 0.5, anchorY = 0.5) {
  return makeText(value, size, {
    color,
    weight: THEME.font.heavy,
    italic: true,
    stroke: { color: THEME.band.outline, width: THEME.band.outlineWidth },
    anchorX,
    anchorY,
  });
}

// ブロック：上と左を明るく、下と右を暗くして、面の上半分につやを乗せる
export function drawBlock(g, x, y, w, h, colors) {
  const t = THEME.block;
  const gap = t.gap;
  x += gap / 2;
  y += gap / 2;
  w -= gap;
  h -= gap;
  const b = Math.max(2, Math.min(w, h) * t.bevel);
  const r = t.radius;
  g.roundRect(x, y, w, h, r).fill(colors.dark);
  g.roundRect(x, y, w - b, h - b, r).fill(colors.light);
  g.roundRect(x + b, y + b, w - b * 2, h - b * 2, Math.max(1, r - 2)).fill(colors.face);
  g.roundRect(x + b, y + b, w - b * 2, (h - b * 2) * 0.45, Math.max(1, r - 2)).fill({ color: 0xffffff, alpha: t.gloss });
}

// 盤面：下の影、濃い紺の面、明るいふち
export function drawBoard(g, x, y, w, h) {
  const t = THEME.board;
  g.roundRect(x, y + t.shadowOffset, w, h, t.radius).fill(t.shadow);
  g.roundRect(x, y, w, h, t.radius).fill(t.fill);
  g.roundRect(x, y, w, h, t.radius).stroke({ width: t.rimWidth, color: t.rim, alignment: 1 });
}

// 盤面のマス目：細い線でうっすらと
export function drawGrid(g, x, y, w, h, cell) {
  const t = THEME.board;
  for (let gx = x + cell; gx < x + w - 0.5; gx += cell) g.moveTo(gx, y).lineTo(gx, y + h);
  for (let gy = y + cell; gy < y + h - 0.5; gy += cell) g.moveTo(x, gy).lineTo(x + w, gy);
  g.stroke({ width: t.gridWidth, color: t.grid });
}

// ボール：つやのある白い丸。下側に影、上に小さな光の点
export function drawBall(g, r) {
  const t = THEME.ball;
  g.circle(0, 0, r).fill(t.shade);
  g.circle(-r * 0.08, -r * 0.1, r * 0.86).fill(t.face);
  g.circle(-r * 0.34, -r * 0.4, r * 0.2).fill({ color: t.highlight, alpha: 0.95 });
  g.circle(0, 0, r).stroke({ width: Math.max(1.5, r * 0.08), color: t.outline });
}

// 角の丸いバー（ブロックと同じ質感）
export function drawBar(g, x, y, w, h, colors) {
  const r = Math.min(THEME.bars.radius, h / 2, w / 2);
  const b = Math.max(2, h * 0.16);
  g.roundRect(x, y, w, h, r).fill(colors.dark);
  g.roundRect(x, y, w, h - b, r).fill(colors.light);
  if (w > b * 2) {
    g.roundRect(x + b * 0.6, y + b * 0.6, w - b * 1.2, h - b * 1.8, Math.max(1, r - b)).fill(colors.face);
    g.roundRect(x + b * 0.6, y + b * 0.6, w - b * 1.2, (h - b * 1.8) * 0.45, Math.max(1, r - b)).fill({ color: 0xffffff, alpha: THEME.block.gloss });
  }
}

// 半透明の横長の帯
export function drawBand(g, x, y, w, h) {
  const t = THEME.band;
  g.roundRect(x, y, w, h, t.radius).fill({ color: t.fill, alpha: t.alpha });
  g.roundRect(x, y, w, h, t.radius).stroke({ width: 2, color: t.rim, alpha: t.rimAlpha });
}
