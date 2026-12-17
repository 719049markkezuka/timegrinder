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

// ごく弱い縦のグラデーション（細い横の帯を少しずつ色を変えて重ねる）
export function drawVerticalGradient(g, w, h, top, bottom, steps = 48) {
  const mix = (a, b, t) => Math.round(a + (b - a) * t);
  g.clear();
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const color = (mix(top >> 16, bottom >> 16, t) << 16) | (mix((top >> 8) & 255, (bottom >> 8) & 255, t) << 8) | mix(top & 255, bottom & 255, t);
    g.rect(0, (h * i) / steps, w, h / steps + 1).fill(color);
  }
}

// ブロックと同じ質感の、角の丸い横長のボタン
// 上が明るく下が暗い面、太い縁取り、下に厚みの影。マウスを乗せると少し大きくなり、押すと少し沈む
// 大きさと沈み方は update(dtMs) で、ticker の経過時間に合わせて目標に近づける
export class BlockButton extends PIXI.Container {
  // kind：theme.js の button.back。onClick：押して離したときに呼ぶ
  constructor(label, kind, onClick) {
    super();
    const t = THEME.button;
    this.kind = kind;
    this.onClick = onClick;
    this.depthG = new PIXI.Graphics(); // 下の厚みの影（動かない）
    this.top = new PIXI.Container(); // 面と文字（押すと沈む）
    this.faceG = new PIXI.Graphics();
    this.text = makeText(label, kind.textSize, {
      color: 0xffffff,
      weight: THEME.font.heavy,
      stroke: { color: t.textOutline, width: t.textOutlineWidth },
      anchorX: 0.5,
      anchorY: 0.5,
    });
    this.top.addChild(this.faceG, this.text);
    this.addChild(this.depthG, this.top);
    this.draw();

    this.hovered = false;
    this.pressed = false;
    this.scaleNow = 1;
    this.sinkNow = 0;
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.hitArea = new PIXI.Rectangle(0, 0, kind.width, kind.height + t.depthPx);
    this.on('pointerover', () => { this.hovered = true; });
    this.on('pointerout', () => { this.hovered = false; this.pressed = false; });
    this.on('pointerdown', () => { this.pressed = true; });
    this.on('pointerupoutside', () => { this.pressed = false; });
    this.on('pointerup', () => {
      if (!this.pressed) return;
      this.pressed = false;
      if (this.onClick) this.onClick();
    });
  }

  draw() {
    const t = THEME.button;
    const { width: w, height: h } = this.kind;
    const k = this.kind;
    const colors = THEME.blocks[k.color];
    const r = t.radius;
    const ow = t.outlineWidth;
    this.depthG.clear().roundRect(0, t.depthPx, w, h, r).fill(t.depth);
    const g = this.faceG.clear();
    g.roundRect(0, 0, w, h, r).fill(colors.dark);
    g.roundRect(0, 0, w, h * (1 - t.shade), r).fill(colors.face);
    g.roundRect(ow, ow, w - ow * 2, h * t.gloss, r * 0.7).fill(colors.light);
    g.roundRect(0, 0, w, h, r).stroke({ width: ow, color: t.outline, alignment: 1 });
    this.text.position.set(w / 2, h / 2);
    // 拡大は真ん中を中心にする
    this.pivot.set(w / 2, (h + t.depthPx) / 2);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    const t = THEME.button;
    const k = 1 - Math.exp(-dtMs / t.easeMs);
    const scaleTarget = this.hovered ? t.hoverScale : 1;
    const sinkTarget = this.pressed ? t.pressPx : 0;
    this.scaleNow += (scaleTarget - this.scaleNow) * k;
    this.sinkNow += (sinkTarget - this.sinkNow) * k;
    this.scale.set(this.scaleNow);
    this.top.y = this.sinkNow;
  }
}

// 画像のボタン（START と NEXT）の表示の大きさ。幅は config.js の値、縦は画像の比率を保つ
export function imageButtonSize(kind) {
  const tex = PIXI.Assets.get(kind.image);
  return { width: kind.width, height: (kind.width * tex.height) / tex.width };
}

// 画像のボタン（文字も画像に入っている）。マウスを乗せたら少し大きく明るく、押したら少し沈む
// kind：config.js の buttons.start か buttons.next。onClick：押して離したときに呼ぶ
export class ImageButton extends PIXI.Container {
  constructor(kind, onClick) {
    super();
    this.kind = kind;
    this.onClick = onClick;
    const { width, height } = imageButtonSize(kind);
    this.top = new PIXI.Container(); // 画像（押すと沈む）
    const tex = PIXI.Assets.get(kind.image);
    this.image = new PIXI.Sprite(tex);
    this.image.setSize(width, height);
    // 明るくする：同じ画像を加算合成で重ね、マウスを乗せたときだけ濃くする
    this.shine = new PIXI.Sprite(tex);
    this.shine.setSize(width, height);
    this.shine.blendMode = 'add';
    this.shine.alpha = 0;
    this.top.addChild(this.image, this.shine);
    this.addChild(this.top);
    // 拡大は真ん中を中心にする
    this.pivot.set(width / 2, height / 2);

    this.hovered = false;
    this.pressed = false;
    this.scaleNow = 1;
    this.sinkNow = 0;
    this.brightNow = 0;
    this.eventMode = 'static';
    this.cursor = 'pointer';
    // クリックできる範囲：板の部分の長方形（まわりの透明な部分と両端の飾りは除く）
    const a = kind.hitArea;
    this.hitArea = new PIXI.Rectangle(width * a.x, height * a.y, width * a.w, height * a.h);
    this.on('pointerover', () => { this.hovered = true; });
    this.on('pointerout', () => { this.hovered = false; this.pressed = false; });
    this.on('pointerdown', () => { this.pressed = true; });
    this.on('pointerupoutside', () => { this.pressed = false; });
    this.on('pointerup', () => {
      if (!this.pressed) return;
      this.pressed = false;
      if (this.onClick) this.onClick();
    });
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    const t = THEME.button;
    const k = 1 - Math.exp(-dtMs / t.easeMs);
    const scaleTarget = this.hovered ? t.hoverScale : 1;
    const sinkTarget = this.pressed ? t.pressPx : 0;
    const brightTarget = this.hovered ? t.hoverBright : 0;
    this.scaleNow += (scaleTarget - this.scaleNow) * k;
    this.sinkNow += (sinkTarget - this.sinkNow) * k;
    this.brightNow += (brightTarget - this.brightNow) * k;
    this.scale.set(this.scaleNow);
    this.top.y = this.sinkNow;
    this.shine.alpha = this.brightNow;
  }
}
