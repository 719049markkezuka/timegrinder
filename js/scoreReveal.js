import { THEME } from './theme.js';
import { makeText, BlockButton } from './gloss.js';

// 1ホールの点数の演出
// 画面の中央に点数を大きく出す。最初はすべての桁がスロットマシンのように縦に回り、
// 下の桁から順に1桁ずつ止まる（小数第2位 → 小数第1位 → 一の位 → 十の位 → 百の位）
// 表示する数字は、score.js で計算した点数を Score.format した文字そのもの
// 回転、止まる間隔、振動は ticker の経過時間（deltaMS）で計算する

// 文字の描き方（太い丸文字）
// 本体、つや、影、厚みの影は、色以外（書体、大きさ、太さ、縁取りの太さ、余白）をまったく同じにする
// （縁取りの太さがちがうと、PixiJS は文字を縁取りの半分だけずらして描くので、重ねたときにずれる）
function glyphStyle(fill, stroke) {
  const t = THEME.reveal;
  return {
    fontFamily: THEME.font.family,
    fontSize: t.size,
    fontWeight: THEME.font.heavy,
    fill,
    stroke: { color: stroke, width: t.outlineWidth, join: 'round' },
    padding: t.outlineWidth,
  };
}

// 文字の外側のすき間（縁取りと厚みの影が切れないように）
const MARGIN = () => THEME.reveal.outlineWidth * 2 + THEME.reveal.depthOffset;

// 縁取りつきの文字を一度描いて、実際に色のついている範囲を、文字の位置（0, 0）からの px で測る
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
  return { left: minX - m, right: maxX - m, top: minY - m, bottom: maxY - m, width: maxX - minX + 1 };
}

// 1桁：厚みの影、本体、下側の影、上側のつやの文字を、1つの Container にまとめる
// どの文字も位置は (0, 0)、anchor も同じ。つやと影は、本体と同じ文字をマスクで上と下だけ見せる
// 数字を変えるときは、4つの文字を同じフレームでいっしょに変える
class DigitFace extends PIXI.Container {
  constructor(ref) {
    super();
    const t = THEME.reveal;
    this.depth = new PIXI.Text({ text: '', style: glyphStyle(t.depth, t.depth) });
    this.depth.y = t.depthOffset; // 厚みの影だけは、少し下にずらす
    this.body = new PIXI.Text({ text: '', style: glyphStyle(t.face, t.outline) });
    this.shade = new PIXI.Text({ text: '', style: glyphStyle(t.shade, t.outline) });
    this.gloss = new PIXI.Text({ text: '', style: glyphStyle(t.gloss, t.outline) });

    // マスク：数字の高さ（「8」で測った上と下）の、上の glossPart と、下の shadePart だけを見せる
    const glyphH = ref.bottom - ref.top;
    const wide = t.size * 4;
    const glossMask = new PIXI.Graphics().rect(-wide, ref.top - wide, wide * 3, wide + glyphH * t.glossPart).fill(0xffffff);
    const shadeMask = new PIXI.Graphics().rect(-wide, ref.bottom - glyphH * t.shadePart, wide * 3, wide).fill(0xffffff);
    this.gloss.mask = glossMask;
    this.shade.mask = shadeMask;
    this.addChild(this.depth, this.body, this.shade, this.gloss, glossMask, shadeMask);
    this.ch = null;
  }

  setChar(ch) {
    if (ch === this.ch) return;
    this.ch = ch;
    this.depth.text = ch;
    this.body.text = ch;
    this.shade.text = ch;
    this.gloss.text = ch;
  }
}

export class ScoreReveal {
  // onNext：点数の下の NEXT ボタンを押したときに呼ぶ。渡さないとき（遊び方の画面の見本）はボタンを出さない
  constructor(renderer, onNext = null) {
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.backdrop = new PIXI.Graphics();
    this.caption = makeText('', THEME.reveal.captionSize, { color: THEME.reveal.caption, weight: THEME.font.heavy, anchorX: 0.5, anchorY: 1 });
    this.digits = new PIXI.Container(); // 点数の全体（ここを揺らす）
    this.view.addChild(this.backdrop, this.caption, this.digits);
    // すべての桁が止まって振動が止まったら、点数の下に出す NEXT ボタン（START と同じ見た目と動き）
    this.nextButton = null;
    if (onNext) {
      this.nextButton = new BlockButton('NEXT', THEME.button.next, () => {
        if (this.nextReady) onNext();
      });
      this.nextButton.visible = false;
      this.view.addChild(this.nextButton);
    }
    this.nextMs = null; // ボタンが現れ始めてからの時間（現れる前は null）

    // 0〜9 と小数点の、色のついている範囲を最初に1回だけ測る
    // 数字の上と下は「8」で測り、どの桁も同じ高さの窓にそろえる（小数点も下の位置がそろう）
    this.metrics = {};
    for (const ch of '0123456789.') this.metrics[ch] = measureGlyph(renderer, ch);
    this.ref = this.metrics['8'];
    this.cellW = Math.max(...'0123456789'.split('').map((d) => this.metrics[d].width));
    this.cellH = this.ref.bottom - this.ref.top + THEME.reveal.depthOffset + 1; // 1桁の窓の高さ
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
      const w = isDigit ? this.cellW : this.metrics[ch].width;
      // 1桁の Container。拡大はこの Container にかける
      const slot = new PIXI.Container();
      slot.pivot.set(w / 2, this.cellH / 2);
      slot.position.set(x + w / 2, this.cellH / 2);
      if (isDigit) {
        // 回る桁：今の数字と次の数字の2つの DigitFace を縦に並べて動かし、桁の窓で切り抜く
        const a = new DigitFace(this.ref);
        const b = new DigitFace(this.ref);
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
        const face = new DigitFace(this.ref); // 小数点は回さない
        face.setChar(ch);
        this.placeFace(face, w, 0);
        slot.addChild(face);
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
    this.hideNext();
    this.layoutDigits();
    this.drawSlots();
  }

  hide() {
    this.active = false;
    this.view.visible = false;
    this.hideNext();
  }

  // NEXT ボタンが出て、押せる状態か
  get nextReady() {
    return this.active && this.nextMs !== null;
  }

  hideNext() {
    this.nextMs = null;
    if (!this.nextButton) return;
    this.nextButton.visible = false;
    this.nextButton.hovered = false;
    this.nextButton.pressed = false;
  }

  // NEXT ボタン：下からふわっと浮かび上がり、透明から見えるようになる
  placeNext() {
    if (!this.nextButton || this.nextMs === null) return;
    const t = THEME.reveal;
    const p = Math.min(1, this.nextMs / t.nextAppearMs);
    const e = 1 - Math.pow(1 - p, 3);
    const b = THEME.button.next;
    const y = this.baseY + this.cellH * this.digits.scale.y + t.nextGap + (b.height + THEME.button.depthPx) / 2;
    this.nextButton.position.set(this.size.w / 2, y + t.nextRisePx * (1 - e));
    this.nextButton.alpha = e;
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
    this.placeNext();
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

    // すべての桁が止まり、振動と「ポン」が収まったら、NEXT ボタンを出す
    if (this.nextButton && this.finished && this.nextMs === null && this.hitMsLeft === 0 && this.slots.every((s) => s.popMs === null)) {
      this.nextMs = 0;
      this.nextButton.visible = true;
    } else if (this.nextMs !== null) {
      this.nextMs += dtMs;
    }
    if (this.nextButton && this.nextMs !== null) {
      this.placeNext();
      this.nextButton.update(dtMs);
    }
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

  // DigitFace を桁の窓の中に置く：横は数字の見える部分を真ん中に、縦は数字の上の端を窓の上の端に
  // offsetY は回るときのずれ（窓の高さの何倍か）
  placeFace(face, w, offsetY) {
    const m = this.metrics[face.ch];
    face.position.set((w - m.width) / 2 - m.left, -this.ref.top + offsetY * this.cellH);
  }

  // 回っている桁：今の数字と次の数字を縦に並べ、位置に合わせて下へ流す
  // 本体、つや、影は DigitFace の中で同じフレームにいっしょに切り替わる
  drawSlots() {
    for (const s of this.slots) {
      const d = Math.floor(s.pos) % 10;
      const frac = s.pos - Math.floor(s.pos);
      s.a.setChar(String(d));
      s.b.setChar(String((d + 1) % 10));
      this.placeFace(s.a, s.w, frac);
      this.placeFace(s.b, s.w, frac - 1);
    }
  }
}
