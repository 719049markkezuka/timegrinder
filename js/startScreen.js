import { THEME } from './theme.js';
import { BlockButton, drawVerticalGradient } from './gloss.js';

// スタート画面：ロゴ「TIME GUESSER」と、その下の START ボタンだけ
// ロゴの文字は1文字ずつ上から落ちてきて、着地で少しはずみ、そのあとロゴ全体がゆっくりふわふわ動く
// 動きはすべて ticker の経過時間（deltaMS）で計算する

// ロゴの文字の描き方。本体、つや、影、厚みの影は、色以外（書体、大きさ、太さ、縁取りの太さ、余白）をまったく同じにする
// （点数の表示と同じ方法。縁取りの太さがちがうと、PixiJS は文字をずらして描くので、重ねたときにずれる）
function letterStyle(fill, stroke) {
  const t = THEME.title;
  return {
    fontFamily: THEME.font.family,
    fontSize: t.size,
    fontWeight: THEME.font.heavy,
    fill,
    stroke: { color: stroke, width: t.outlineWidth, join: 'round' },
    padding: t.outlineWidth,
  };
}

// 縁取りつきの文字を一度描いて、実際に色のついている範囲を、文字の位置（0, 0）からの px で測る
export function measureLetter(renderer, ch) {
  const t = THEME.title;
  const m = t.outlineWidth * 2 + t.depthOffset;
  const c = new PIXI.Container();
  const text = new PIXI.Text({ text: ch, style: letterStyle(0xffffff, 0xffffff) });
  text.position.set(m, m);
  c.addChild(text);
  const w = Math.ceil(text.width + m * 2);
  const h = Math.ceil(text.height + m * 2);
  const texture = renderer.generateTexture({ target: c, frame: new PIXI.Rectangle(0, 0, w, h), resolution: 1 });
  const { pixels, width, height } = renderer.extract.pixels(texture);
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  texture.destroy(true);
  c.destroy({ children: true });
  return { left: minX - m, top: minY - m, bottom: maxY - m, width: maxX - minX + 1 };
}

// ロゴの1文字：厚みの影、本体、下側の影、上側のつやを1つの Container にまとめる
// つやと影は、本体と同じ文字をマスクで上と下だけ見せる。傾き、落下、はずみはこの Container にかける
export class LogoLetter extends PIXI.Container {
  constructor(ch, colors, ref, size) {
    super();
    const t = THEME.title;
    const depth = new PIXI.Text({ text: ch, style: letterStyle(t.depth, t.depth) });
    depth.y = t.depthOffset;
    const body = new PIXI.Text({ text: ch, style: letterStyle(colors.face, t.outline) });
    const shade = new PIXI.Text({ text: ch, style: letterStyle(colors.dark, t.outline) });
    const gloss = new PIXI.Text({ text: ch, style: letterStyle(colors.light, t.outline) });
    const glyphH = ref.bottom - ref.top;
    const wide = t.size * 4;
    const glossMask = new PIXI.Graphics().rect(-wide, ref.top - wide, wide * 3, wide + glyphH * t.glossPart).fill(0xffffff);
    const shadeMask = new PIXI.Graphics().rect(-wide, ref.bottom - glyphH * t.shadePart, wide * 3, wide).fill(0xffffff);
    gloss.mask = glossMask;
    shade.mask = shadeMask;
    this.addChild(depth, body, shade, gloss, glossMask, shadeMask);
    // 回転と拡大は、文字の見える部分の真ん中を中心にする
    this.pivot.set(size.left + size.width / 2, (ref.top + ref.bottom) / 2);
    this.letterWidth = size.width;
  }
}

export class StartScreen {
  // onStart：START を押したとき（クリック、Enter、スペース）に呼ぶ
  constructor(renderer, onStart) {
    const t = THEME.title;
    this.view = new PIXI.Container();
    this.background = new PIXI.Graphics();
    this.logo = new PIXI.Container();
    this.button = new BlockButton('START', THEME.button.start, onStart);
    this.view.addChild(this.background, this.logo, this.button);

    // 文字の上と下は「E」で測り、どの文字も同じ高さにそろえる
    const ref = measureLetter(renderer, 'E');
    const lineH = ref.bottom - ref.top + t.depthOffset;
    this.letters = [];
    let colorIndex = 0;
    let order = 0;
    this.logoW = 0;
    const lines = t.lines.map((word, row) => {
      const items = [];
      let x = 0;
      for (const ch of word) {
        const size = measureLetter(renderer, ch);
        const colors = THEME.blocks[t.colors[colorIndex % t.colors.length]];
        colorIndex++;
        const letter = new LogoLetter(ch, colors, ref, size);
        // 1文字ずつ、ほんの少し傾きと高さをばらつかせる（毎回同じになるよう、順番から決める）
        const wobble = Math.sin(order * 12.9898 + 4.1) * 43758.5453;
        const r1 = (wobble - Math.floor(wobble)) * 2 - 1;
        const wobble2 = Math.sin(order * 78.233 + 1.7) * 12345.678;
        const r2 = (wobble2 - Math.floor(wobble2)) * 2 - 1;
        letter.rotation = r1 * t.tiltMax;
        items.push({ letter, x: x + size.width / 2, lift: r2 * t.liftMax, row, order });
        x += size.width + t.letterGap;
        order++;
      }
      const width = x - t.letterGap;
      this.logoW = Math.max(this.logoW, width);
      return { items, width, row };
    });
    // 段ごとに真ん中にそろえる
    this.logoH = lineH * lines.length + t.lineGap * (lines.length - 1);
    for (const line of lines) {
      const offsetX = (this.logoW - line.width) / 2;
      for (const item of line.items) {
        item.homeX = offsetX + item.x;
        item.homeY = line.row * (lineH + t.lineGap) + lineH / 2 - item.lift;
        this.logo.addChild(item.letter);
        this.letters.push(item);
      }
    }
    this.logo.pivot.set(this.logoW / 2, this.logoH / 2);
    this.size = { w: 0, h: 0 };
    this.show();
  }

  // スタート画面を出す。文字はもう一度、上から落ちてくる
  show() {
    this.view.visible = true;
    this.elapsedMs = 0;
    this.floatMs = 0;
    this.button.hovered = false;
    this.button.pressed = false;
    this.placeLetters();
  }

  hide() {
    this.view.visible = false;
  }

  get visible() {
    return this.view.visible;
  }

  // 画面の大きさが変わったとき
  layout(width, height) {
    const t = THEME.title;
    this.size = { w: width, h: height };
    drawVerticalGradient(this.background, width, height, THEME.background.top, THEME.background.bottom);
    // ロゴが画面に収まるように縮める
    const s = Math.min(1, (width * 0.9) / this.logoW, (height * 0.55) / this.logoH);
    this.logo.scale.set(s);
    this.logoBaseY = height * t.logoY;
    this.logo.position.set(width / 2, this.logoBaseY);
    this.button.position.set(width / 2, height * t.buttonY);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    if (!this.view.visible) return;
    this.elapsedMs += dtMs;
    this.placeLetters();
    this.button.update(dtMs);

    // すべての文字が着地したら、ロゴ全体をゆっくり上下に動かす
    const t = THEME.title;
    const landedAt = (this.letters.length - 1) * t.letterDelayMs + t.fallMs + t.bounceMs;
    if (this.elapsedMs > landedAt) {
      this.floatMs += dtMs;
      const y = Math.sin((this.floatMs / t.floatPeriodMs) * Math.PI * 2) * t.floatPx;
      this.logo.y = this.logoBaseY + y;
    } else {
      this.logo.y = this.logoBaseY;
    }
  }

  // 1文字ずつ：落ちてくる（だんだん速く）→ 着地でつぶれて、2回ほど小さくはずむ
  placeLetters() {
    const t = THEME.title;
    for (const item of this.letters) {
      const local = this.elapsedMs - item.order * t.letterDelayMs;
      let offset = 0;
      let squash = 0;
      if (local < 0) {
        offset = -t.dropPx;
      } else if (local < t.fallMs) {
        const p = local / t.fallMs;
        offset = -t.dropPx * (1 - p * p);
      } else if (local < t.fallMs + t.bounceMs) {
        const q = (local - t.fallMs) / t.bounceMs;
        offset = -t.bouncePx * Math.abs(Math.sin(q * Math.PI * 2)) * (1 - q);
        squash = t.squash * Math.max(0, 1 - q * 5);
      }
      item.letter.visible = local >= 0;
      item.letter.position.set(item.homeX, item.homeY + offset);
      item.letter.scale.set(1 + squash, 1 - squash);
    }
  }
}
