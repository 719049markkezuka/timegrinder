import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { makeText, BlockButton } from './gloss.js';

// 1ホールの点数の演出：ネオンランプ時計（ニキシー管）
// 背景の画像（config.js の nixie.background）で画面全体を覆い、その下の木のテーブルの上に時計を置く
// 本体の画像（config.js の nixie.image）の5本の管に「092.45」の5桁を1桁ずつ光らせる
// 最初はすべての桁がくるくる変わり（ちらつく）、下の桁から順に1桁ずつ止まる（小数第2位 → … → 百の位）
// すべての桁が止まったら、真ちゅうの札に「SCORE: 092.45 / 100.00 PTS」を刻む
// 表示する数字は、score.js で計算した点数を Score.format した文字そのもの（百の位までゼロで埋める）
// 数字の切り替わり、止まる間隔、振動、ちらつきは ticker の経過時間（deltaMS）で計算する

// ネオンの数字の形：細い線の道すじ。数字の高さを 1、中心を (0, 0) とした座標
// （横は -0.29〜0.29、縦は -0.5〜0.5）
const DIGIT_PATHS = {
  0: (g) => g.ellipse(0, 0, 0.27, 0.48),
  1: (g) => g.moveTo(-0.11, -0.35).lineTo(0.03, -0.48).lineTo(0.03, 0.48),
  2: (g) => g.moveTo(-0.25, -0.25)
    .bezierCurveTo(-0.25, -0.53, 0.26, -0.56, 0.25, -0.22)
    .bezierCurveTo(0.24, 0.0, -0.05, 0.15, -0.26, 0.48)
    .lineTo(0.27, 0.48),
  3: (g) => g.moveTo(-0.25, -0.48).lineTo(0.24, -0.48).lineTo(-0.02, -0.08)
    .bezierCurveTo(0.35, -0.1, 0.35, 0.48, 0.0, 0.48)
    .bezierCurveTo(-0.15, 0.48, -0.25, 0.42, -0.27, 0.33),
  4: (g) => g.moveTo(0.12, 0.48).lineTo(0.12, -0.48).lineTo(-0.27, 0.2).lineTo(0.28, 0.2),
  5: (g) => g.moveTo(0.25, -0.48).lineTo(-0.2, -0.48).lineTo(-0.24, -0.04)
    .bezierCurveTo(0.1, -0.18, 0.34, 0.0, 0.27, 0.25)
    .bezierCurveTo(0.2, 0.53, -0.15, 0.56, -0.27, 0.33),
  6: (g) => g.moveTo(0.18, -0.48).bezierCurveTo(-0.05, -0.3, -0.27, -0.05, -0.27, 0.2)
    .ellipse(0, 0.2, 0.27, 0.28),
  7: (g) => g.moveTo(-0.27, -0.48).lineTo(0.27, -0.48).lineTo(-0.08, 0.48),
  8: (g) => g.ellipse(0, -0.26, 0.22, 0.22).ellipse(0, 0.22, 0.27, 0.26),
  9: (g) => g.ellipse(0, -0.2, 0.27, 0.28)
    .moveTo(0.27, -0.2).bezierCurveTo(0.27, 0.05, 0.05, 0.3, -0.18, 0.48),
};

// 数字1つの形を、線の太さと色を決めて GraphicsContext にする（最初に1回だけ作り、桁を変えるときは差し替える）
function digitContext(d, height, width, color) {
  const ctx = new PIXI.GraphicsContext();
  // 道すじの座標を、数字の高さ（px）に直して描く（線の太さは px のまま）
  const s = height;
  const pen = {
    moveTo: (x, y) => (ctx.moveTo(x * s, y * s), pen),
    lineTo: (x, y) => (ctx.lineTo(x * s, y * s), pen),
    bezierCurveTo: (a, b, c, e, x, y) => (ctx.bezierCurveTo(a * s, b * s, c * s, e * s, x * s, y * s), pen),
    ellipse: (x, y, rx, ry) => (ctx.ellipse(x * s, y * s, rx * s, ry * s), pen),
  };
  DIGIT_PATHS[d](pen);
  ctx.stroke({ width, color, cap: 'round', join: 'round' });
  return ctx;
}

// 1本の管：管の内側のほんのりした反射、数字の光のにじみ（BlurFilter と加算合成）、数字の芯
class Tube extends PIXI.Container {
  constructor(contexts) {
    super();
    const t = THEME.reveal.nixie;
    const h = CONFIG.nixie.digitHeight;
    this.contexts = contexts;
    // 管の内側の反射：数字のまわりを薄く明るくする
    this.reflect = new PIXI.Graphics().ellipse(0, 0, h * t.reflectWidth, h * t.reflectHeight).fill(t.reflectColor);
    this.reflect.filters = [new PIXI.BlurFilter({ strength: t.reflectBlur })];
    this.reflect.blendMode = 'add';
    // 光のにじみ：同じ数字の太い線をぼかして重ねる
    this.glow = new PIXI.Graphics(contexts.glow[0]);
    const blur = new PIXI.BlurFilter({ strength: t.glowBlur });
    blur.padding = t.glowBlur * 4;
    this.glow.filters = [blur];
    this.glow.blendMode = 'add';
    // 芯：明るい黄色がかったオレンジの細い線
    this.core = new PIXI.Graphics(contexts.core[0]);
    this.core.blendMode = 'add';
    this.addChild(this.reflect, this.glow, this.core);
    this.digit = 0;
  }

  setDigit(d) {
    if (d === this.digit) return;
    this.digit = d;
    this.glow.context = this.contexts.glow[d];
    this.core.context = this.contexts.core[d];
  }

  // 光の強さ（1 = ふつう）
  setLevel(level) {
    const t = THEME.reveal.nixie;
    this.core.alpha = Math.min(1, t.coreAlpha * level);
    this.glow.alpha = Math.min(1, t.glowAlpha * level);
    this.reflect.alpha = Math.min(1, t.reflectAlpha * level);
  }
}

// 点数の文字（例：92.50）を、5本の管に入れる5桁（例：09250）にする
function toFiveDigits(text) {
  const [intPart, frac = ''] = text.split('.');
  return (intPart.padStart(3, '0') + frac.padEnd(2, '0')).slice(-5);
}

export class ScoreReveal {
  // onNext：点数の下の NEXT ボタンを押したときに呼ぶ。渡さないとき（遊び方の画面の見本）はボタンを出さない
  constructor(renderer, onNext = null) {
    const c = CONFIG.nixie;
    const t = THEME.reveal;
    const n = t.nixie;
    this.view = new PIXI.Container();
    this.view.visible = false;
    // 背景：画面全体を覆うように縦横比を保って拡大し、はみ出した部分は切る（振動させない）
    this.background = new PIXI.Sprite(PIXI.Assets.get(c.background));
    this.bgMask = new PIXI.Graphics();
    this.background.mask = this.bgMask;
    // 背景の上に重ねて、ほんの少し暗くする
    this.backdrop = new PIXI.Graphics();
    // 時計の足の下の、テーブルに落ちる影（テーブルと一緒に止まったまま）
    this.shadow = new PIXI.Graphics().ellipse(0, 0, 100, 100).fill(n.shadowColor);
    const shadowBlur = new PIXI.BlurFilter({ strength: n.shadowBlur });
    shadowBlur.padding = n.shadowBlur * 4;
    this.shadow.filters = [shadowBlur];
    this.shadow.alpha = n.shadowAlpha;
    this.caption = makeText('', t.captionSize, { color: t.caption, weight: THEME.font.heavy, anchorX: 0.5, anchorY: 1 });

    // 本体の画像と数字をまとめた Container（振動はここにかける。数字が管からずれない）
    this.body = new PIXI.Container();
    this.base = new PIXI.Sprite(PIXI.Assets.get(c.image));
    this.body.addChild(this.base);

    // 0〜9 の形を、芯とにじみの2種類、最初に1回だけ作る
    const contexts = { core: [], glow: [] };
    for (let d = 0; d <= 9; d++) {
      contexts.core.push(digitContext(d, c.digitHeight, n.coreWidth, n.coreColor));
      contexts.glow.push(digitContext(d, c.digitHeight, n.glowWidth, n.glowColor));
    }
    // 5本の管（拡大は管ごとに、管の中心を中心にかける）
    this.tubes = c.tubes.map(([x, y]) => {
      const tube = new Tube(contexts);
      tube.position.set(x, y);
      this.body.addChild(tube);
      return tube;
    });
    // 小数点の小さな管：いつも光っている点
    this.point = new PIXI.Container();
    const dotGlow = new PIXI.Graphics().circle(0, 0, c.pointRadius * 2.2).fill(n.glowColor);
    dotGlow.filters = [new PIXI.BlurFilter({ strength: n.glowBlur * 0.6 })];
    dotGlow.blendMode = 'add';
    dotGlow.alpha = n.glowAlpha;
    const dotCore = new PIXI.Graphics().circle(0, 0, c.pointRadius).fill(n.coreColor);
    dotCore.blendMode = 'add';
    this.point.addChild(dotGlow, dotCore);
    this.point.position.set(c.point[0], c.point[1]);
    this.body.addChild(this.point);

    // 札の文字：札に刻まれたような濃い茶色のセリフ体。下に明るい線を1px ずらして重ね、刻んだように見せる
    const plaqueStyle = (fill) => ({
      fontFamily: n.plaqueFont,
      fontSize: n.plaqueSize,
      fontWeight: n.plaqueWeight,
      fill,
      letterSpacing: n.plaqueSpacing,
    });
    this.plaque = new PIXI.Container();
    this.plaqueLight = new PIXI.Text({ text: '', style: plaqueStyle(n.plaqueLight) });
    this.plaqueLight.anchor.set(0.5);
    this.plaqueLight.alpha = n.plaqueLightAlpha;
    this.plaqueLight.position.set(0, n.plaqueLightOffset);
    this.plaqueText = new PIXI.Text({ text: '', style: plaqueStyle(n.plaqueColor) });
    this.plaqueText.anchor.set(0.5);
    this.plaque.addChild(this.plaqueLight, this.plaqueText);
    this.plaque.position.set(c.plaque[0], c.plaque[1]);
    this.body.addChild(this.plaque);

    this.view.addChild(this.background, this.bgMask, this.backdrop, this.shadow, this.caption, this.body);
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

    this.slots = [];
    this.active = false;
    this.finished = false;
    this.size = { w: 0, h: 0 };
  }

  // 点数の画面を始める。text は Score.format(points) の文字（例：87.45）
  start(text, holeNumber) {
    const t = THEME.reveal;
    this.caption.text = `HOLE ${holeNumber} の点数`;
    const digits = toFiveDigits(text);
    this.slots = this.tubes.map((tube, i) => {
      tube.scale.set(1);
      return {
        tube, target: Number(digits[i]), stopped: false, popMs: null,
        pos: Math.random() * 10, // 回り始めの位置はばらばら
        flicker: 1, flickerMs: 0,
      };
    });
    // 下の桁から順に止める
    this.slots.slice().reverse().forEach((s, i) => {
      s.stopAtMs = (i + 1) * t.stopIntervalMs;
    });

    // 札の文字は、すべての桁が止まってから出す
    const shown = `${digits.slice(0, 3)}.${digits.slice(3)}`;
    const label = `SCORE: ${shown} / 100.00 PTS`;
    this.plaqueText.text = label;
    this.plaqueLight.text = label;
    const maxW = CONFIG.nixie.plaqueWidth;
    this.plaque.scale.set(Math.min(1, maxW / Math.max(1, this.plaqueText.width)));
    this.plaque.visible = false;

    this.elapsedMs = 0;
    this.hitMsLeft = 0;
    this.shakeMs = 0;
    this.active = true;
    this.finished = false;
    this.view.visible = true;
    this.hideNext();
    this.layoutBody();
    this.drawSlots(0);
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
  // 時計の下のテーブルの上に置く。画面の下からはみ出すときは、画面の下の端に収まる高さまで上げる
  placeNext() {
    if (!this.nextButton || this.nextMs === null) return;
    const t = THEME.reveal;
    const p = Math.min(1, this.nextMs / t.nextAppearMs);
    const e = 1 - Math.pow(1 - p, 3);
    const b = THEME.button.next;
    const half = (b.height + THEME.button.depthPx) / 2;
    const below = this.baseY + this.base.texture.height * this.body.scale.y + t.nextGap + half;
    const y = Math.min(below, this.size.h - t.nextMargin - half);
    this.nextButton.position.set(this.size.w / 2, y + t.nextRisePx * (1 - e));
    this.nextButton.alpha = e;
  }

  // 画面の大きさが変わったとき
  layout(width, height) {
    this.size = { w: width, h: height };
    this.backdrop.clear().rect(0, 0, width, height).fill({ color: THEME.reveal.backdrop, alpha: THEME.reveal.backdropAlpha });
    this.bgMask.clear().rect(0, 0, width, height).fill(0xffffff);
    this.layoutBody();
  }

  // 背景で画面を覆い、時計を背景のテーブルの上に置く（管の位置も、同じ Container の中なので一緒に拡大・縮小する）
  layoutBody() {
    const { w, h } = this.size;
    const c = CONFIG.nixie;
    const n = THEME.reveal.nixie;
    // 背景：縦横比を保ち、すき間ができない大きさ（はみ出した部分はマスクで切る）
    const bgTex = this.background.texture;
    const bs = Math.max(w / bgTex.width, h / bgTex.height);
    const bgW = bgTex.width * bs;
    const bgH = bgTex.height * bs;
    const bgY = h / 2 - bgH / 2;
    this.background.scale.set(bs);
    this.background.position.set(w / 2 - bgW / 2, bgY);
    // 時計：幅は背景の幅の約62%、左右の中央は画面の中央、下の端は背景の高さの約93%の位置
    const tex = this.base.texture;
    const s = Math.min((bgW * c.clockWidth) / tex.width, (w * n.maxWidth) / tex.width);
    const clockW = tex.width * s;
    const clockH = tex.height * s;
    const bottom = bgY + bgH * c.clockBottom;
    this.body.scale.set(s);
    this.baseX = w / 2 - clockW / 2;
    this.baseY = bottom - clockH;
    this.body.position.set(this.baseX, this.baseY);
    // 影：足の下に、横に長い薄い楕円（元の楕円は半径 100）
    this.shadow.position.set(w / 2, bottom - clockH * n.shadowHeight * 0.3);
    this.shadow.scale.set((clockW * n.shadowWidth) / 2 / 100, (clockH * n.shadowHeight) / 2 / 100);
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
        s.tube.scale.set(1 + (t.popScale - 1) * Math.sin(Math.PI * k));
        if (k >= 1) s.popMs = null;
      }
    }

    if (!this.finished && this.slots.every((s) => s.stopped)) {
      this.finished = true;
      justFinished = true;
      this.plaque.visible = true;
    }

    this.updateShake(dtMs);
    this.drawSlots(dtMs);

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
      this.body.position.set(this.baseX, this.baseY);
      return;
    }
    // 震えの向きは shakeStepMs ごとに変える（フレーム数ではなく時間で）
    if (this.shakeMs >= t.shakeStepMs || !this.shake) {
      this.shakeMs %= t.shakeStepMs;
      this.shake = { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1 };
    }
    this.body.position.set(this.baseX + this.shake.x * amp, this.baseY + this.shake.y * amp);
  }

  // 管の数字：回っている間は数字がくるくる変わり、光の強さが細かく揺れる（ちらつき）。止まったら一定の明るさ
  drawSlots(dtMs) {
    const n = THEME.reveal.nixie;
    for (const s of this.slots) {
      s.tube.setDigit(Math.floor(s.pos) % 10);
      if (s.stopped) {
        s.tube.setLevel(1);
        continue;
      }
      s.flickerMs += dtMs;
      if (s.flickerMs >= n.flickerStepMs) {
        s.flickerMs %= n.flickerStepMs;
        s.flicker = n.flickerMin + Math.random() * (1 - n.flickerMin);
      }
      s.tube.setLevel(s.flicker);
    }
  }
}
