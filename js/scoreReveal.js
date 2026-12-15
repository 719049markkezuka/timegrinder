import { THEME } from './theme.js';
import { makeText } from './gloss.js';

// 1ホールの点数の演出
// 画面の中央に点数を大きく出す。最初はすべての桁がスロットマシンのように縦に回り、
// 下の桁から順に1桁ずつ止まる（小数第2位 → 小数第1位 → 一の位 → 十の位 → 百の位）
// 表示する数字は、score.js で計算した点数を Score.format した文字そのもの
// 回転、止まる間隔、振動は ticker の経過時間（deltaMS）で計算する

// 文字の描き方（太い丸文字）
function glyphStyle(fill, stroke = null) {
  const t = THEME.reveal;
  const s = { fontFamily: THEME.font.family, fontSize: t.size, fontWeight: THEME.font.heavy, fill, padding: t.outlineWidth };
  if (stroke !== null) s.stroke = { color: stroke, width: t.outlineWidth, join: 'round' };
  return s;
}

// 文字の外側のすき間（縁取りと厚みの影が切れないように）
const MARGIN = () => THEME.reveal.outlineWidth * 2 + THEME.reveal.depthOffset;

// 縁取りつきの文字を一度描いて、実際に色のついている範囲（px）を測る
function measureGlyph(renderer, ch) {
  const m = MARGIN();
  const c = new PIXI.Container();
  const base = new PIXI.Text({ text: ch, style: glyphStyle(0xffffff, 0xffffff) });
  base.position.set(m, m);
  c.addChild(base);
  const w = Math.ceil(base.width + m * 2);
  const h = Math.ceil(base.height + m * 2);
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
  return { w, h, minX, maxX, minY, maxY };
}

// 数字1文字を、ぷっくりとした立体の見た目で1枚の画像にする
// 下にずらした厚みの影 → 太い縁取りと面 → 下側の影 → 上側のつや の順に重ねる
// glyphTop, glyphBottom は「8」で測った数字の上と下（縁取りをふくむ）
function makeGlyph(renderer, ch, size, glyphTop, glyphBottom) {
  const t = THEME.reveal;
  const m = MARGIN();
  const c = new PIXI.Container();
  const at = (text) => {
    text.position.set(m, m);
    return text;
  };
  const depth = at(new PIXI.Text({ text: ch, style: glyphStyle(t.depth, t.depth) }));
  depth.y += t.depthOffset;
  const base = at(new PIXI.Text({ text: ch, style: glyphStyle(t.face, t.outline) }));
  const shade = at(new PIXI.Text({ text: ch, style: glyphStyle(t.shade) }));
  const gloss = at(new PIXI.Text({ text: ch, style: glyphStyle(t.gloss) }));
  const glyphH = glyphBottom - glyphTop;
  const shadeMask = new PIXI.Graphics().rect(0, glyphBottom - glyphH * t.shadePart, size.w, size.h).fill(0xffffff);
  const glossMask = new PIXI.Graphics().rect(0, 0, size.w, glyphTop + glyphH * t.glossPart).fill(0xffffff);
  shade.mask = shadeMask;
  gloss.mask = glossMask;
  c.addChild(depth, base, shade, gloss, shadeMask, glossMask);

  // 横は色のついている範囲だけ、縦は数字の上の端から厚みの影の下の端まで
  const frame = new PIXI.Rectangle(size.minX, glyphTop, size.maxX - size.minX + 1, glyphBottom - glyphTop + t.depthOffset + 1);
  const texture = renderer.generateTexture({ target: c, frame, resolution: renderer.resolution, antialias: true });
  c.destroy({ children: true });
  return texture;
}

export class ScoreReveal {
  constructor(renderer) {
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.backdrop = new PIXI.Graphics();
    this.caption = makeText('', THEME.reveal.captionSize, { color: THEME.reveal.caption, weight: THEME.font.heavy, anchorX: 0.5, anchorY: 1 });
    this.digits = new PIXI.Container(); // 点数の全体（ここを揺らす）
    this.view.addChild(this.backdrop, this.caption, this.digits);

    // 0〜9 と小数点の画像を、最初に1回だけ作る
    // 数字の上と下は「8」で測り、どの文字も同じ高さの画像にそろえる（小数点も下の位置がそろう）
    const ref = measureGlyph(renderer, '8');
    this.glyphs = {};
    for (const ch of '0123456789.') {
      const size = measureGlyph(renderer, ch);
      this.glyphs[ch] = makeGlyph(renderer, ch, size, ref.minY, ref.maxY);
    }
    this.cellW = Math.max(...'0123456789'.split('').map((d) => this.glyphs[d].width));
    this.cellH = this.glyphs['8'].height; // 1桁の窓の高さ
    this.gap = THEME.reveal.digitGap; // となりの文字とのすき間（px）

    this.slots = [];
    this.active = false;
    this.finished = false;
    this.size = { w: 0, h: 0 };
  }

  // 点数の画面を始める。text は Score.format(points) の文字（例：87.45）
  start(text, holeNumber) {
    const t = THEME.reveal;
    this.digits.removeChildren().forEach((c) => c.destroy({ children: true }));
    this.slots = [];
    this.caption.text = `HOLE ${holeNumber} の点数`;

    let x = 0;
    for (const ch of text) {
      const isDigit = ch >= '0' && ch <= '9';
      const w = isDigit ? this.cellW : this.glyphs[ch].width;
      const slot = new PIXI.Container();
      slot.pivot.set(w / 2, this.cellH / 2);
      slot.position.set(x + w / 2, this.cellH / 2);
      if (isDigit) {
        // 回る桁：2枚の数字を縦に並べて動かし、桁の枠で切り抜く
        const a = new PIXI.Sprite(this.glyphs['0']);
        const b = new PIXI.Sprite(this.glyphs['0']);
        const mask = new PIXI.Graphics().rect(0, 0, w, this.cellH).fill(0xffffff);
        const clip = new PIXI.Container();
        clip.addChild(a, b);
        clip.mask = mask;
        slot.addChild(clip, mask);
        this.slots.push({
          slot, a, b, w, target: Number(ch), stopped: false, popMs: null,
          pos: Math.random() * 10, // 回り始めの位置はばらばら
        });
      } else {
        slot.addChild(new PIXI.Sprite(this.glyphs[ch])); // 小数点は回さない
      }
      this.digits.addChild(slot);
      x += w + this.gap;
    }
    this.totalW = x - this.gap;

    // 下の桁から順に止める
    const digitSlots = this.slots.slice().reverse();
    digitSlots.forEach((s, i) => {
      s.stopAtMs = (i + 1) * t.stopIntervalMs;
    });

    this.elapsedMs = 0;
    this.hitMsLeft = 0;
    this.shakeMs = 0;
    this.active = true;
    this.finished = false;
    this.view.visible = true;
    this.layoutDigits();
    this.drawSlots();
  }

  hide() {
    this.active = false;
    this.view.visible = false;
  }

  // 画面の大きさが変わったとき
  layout(width, height) {
    this.size = { w: width, h: height };
    this.backdrop.clear().rect(0, 0, width, height).fill({ color: THEME.reveal.backdrop, alpha: THEME.reveal.backdropAlpha });
    this.layoutDigits();
  }

  layoutDigits() {
    const { w, h } = this.size;
    const s = Math.min(1, (w - 40) / Math.max(1, this.totalW || 1));
    this.digits.scale.set(s);
    this.baseX = w / 2 - ((this.totalW || 0) * s) / 2;
    this.baseY = h / 2 - (this.cellH * s) / 2;
    this.digits.position.set(this.baseX, this.baseY);
    this.caption.position.set(w / 2, this.baseY - 6);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  // すべての桁が止まったフレームで true を返す
  update(dtMs) {
    if (!this.active) return false;
    const t = THEME.reveal;
    this.elapsedMs += dtMs;
    let justFinished = false;

    for (const s of this.slots) {
      if (!s.stopped) {
        s.pos = (s.pos + (t.spinDigitsPerSec * dtMs) / 1000) % 10;
        if (this.elapsedMs >= s.stopAtMs) {
          // 止まる：その桁は score.js の点数の数字にぴったり合わせる
          s.stopped = true;
          s.pos = s.target;
          s.popMs = 0;
          this.hitMsLeft = t.shakeHitMs;
        }
      }
      // 止まる瞬間に、少し大きくなってから元に戻る
      if (s.popMs !== null) {
        s.popMs += dtMs;
        const k = Math.min(1, s.popMs / t.popMs);
        s.slot.scale.set(1 + (t.popScale - 1) * Math.sin(Math.PI * k));
        if (k >= 1) s.popMs = null;
      }
    }

    if (!this.finished && this.slots.every((s) => s.stopped)) {
      this.finished = true;
      justFinished = true;
    }

    this.updateShake(dtMs);
    this.drawSlots();
    return justFinished;
  }

  // 回っている間は小刻みに震え、1桁止まるたびに一瞬強く揺れる。最後の桁が止まったら震えを止める
  updateShake(dtMs) {
    const t = THEME.reveal;
    this.hitMsLeft = Math.max(0, this.hitMsLeft - dtMs);
    const idle = this.finished ? 0 : t.shakeIdlePx;
    const amp = idle + t.shakeHitPx * (this.hitMsLeft / t.shakeHitMs);
    this.shakeMs += dtMs;
    if (amp === 0) {
      this.digits.position.set(this.baseX, this.baseY);
      return;
    }
    // 震えの向きは shakeStepMs ごとに変える（フレーム数ではなく時間で）
    if (this.shakeMs >= t.shakeStepMs || !this.shake) {
      this.shakeMs %= t.shakeStepMs;
      this.shake = { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1 };
    }
    this.digits.position.set(this.baseX + this.shake.x * amp, this.baseY + this.shake.y * amp);
  }

  // 回っている桁：今の数字と次の数字を縦に並べ、位置に合わせて下へ流す
  drawSlots() {
    for (const s of this.slots) {
      const d = Math.floor(s.pos) % 10;
      const frac = s.pos - Math.floor(s.pos);
      s.a.texture = this.glyphs[String(d)];
      s.b.texture = this.glyphs[String((d + 1) % 10)];
      s.a.position.set((s.w - s.a.texture.width) / 2, frac * this.cellH);
      s.b.position.set((s.w - s.b.texture.width) / 2, (frac - 1) * this.cellH);
    }
  }
}
