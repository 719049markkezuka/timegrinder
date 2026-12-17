import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { bitmapText, setType, ImageButton, imageButtonSize } from './gloss.js';

// 1ホールの点数の演出：ネオンランプ時計（ニキシー管）
// 背景の画像（config.js の nixie.background）で画面全体を覆い、その下の木のテーブルの上に時計を置く
// 本体の画像（config.js の nixie.image）の5本の管に「092.45」の5桁を1桁ずつ光らせる
// 最初はすべての桁がくるくる変わり（ちらつく）、下の桁から順に1桁ずつ止まる（小数第2位 → … → 百の位）
// すべての桁が止まったら、真ちゅうの札に「SCORE: 092.45 / 100.00 PTS」を刻む
// 表示する数字は、score.js で計算した点数を Score.format した文字そのもの（百の位までゼロで埋める）
// 点数の画面に切り替わるときは、背景が上から降ってきて着地し（画面全体が揺れ、ほこりが舞う）、時計がテーブルに置かれ、
// 左右の電球と管が左から順に灯ってから、ルーレットを始める（config.js の nixie.intro）
// 数字の切り替わり、止まる間隔、振動、ちらつき、切り替わりの演出は ticker の経過時間（deltaMS）で計算する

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

  // 数字を出さずに、管の中だけほんのりオレンジに光らせる（切り替わりの演出で灯ったとき。level 0 で消える）
  setWarm(level) {
    const t = THEME.reveal.nixie;
    this.core.alpha = 0;
    this.glow.alpha = 0;
    this.reflect.alpha = Math.min(1, t.reflectAlpha * level);
  }

  // 光の強さ（1 = ふつう）
  setLevel(level) {
    const t = THEME.reveal.nixie;
    this.core.alpha = Math.min(1, t.coreAlpha * level);
    this.glow.alpha = Math.min(1, t.glowAlpha * level);
    this.reflect.alpha = Math.min(1, t.reflectAlpha * level);
  }
}

// 「ポッ」と灯る明るさ：t は灯り始めてからの時間。一瞬ふつうより明るくなってから、1 に落ち着く（灯る前は 0）
function lightLevel(t, popMs, overshoot) {
  if (t < 0) return 0;
  const k = t / popMs;
  if (k >= 1) return 1;
  if (k < 0.3) return overshoot * (k / 0.3);
  return overshoot + (1 - overshoot) * ((k - 0.3) / 0.7);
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
    // 画面全体（背景、時計、ほこり）をまとめた Container。背景が降ってくるときの動きと揺れはここにかける
    // はみ出した部分は、動かないマスクで画面の大きさに切る
    this.scene = new PIXI.Container();
    this.bgMask = new PIXI.Graphics();
    this.scene.mask = this.bgMask;
    // 背景：画面全体を覆うように縦横比を保って拡大する（揺れても端が見えないように、少し大きく敷く）
    this.background = new PIXI.Sprite(PIXI.Assets.get(c.background));
    // 背景の上に重ねて、ほんの少し暗くする
    this.backdrop = new PIXI.Graphics();
    // 時計の足の下の、テーブルに落ちる影（テーブルと一緒に止まったまま）
    this.shadow = new PIXI.Graphics().ellipse(0, 0, 100, 100).fill(n.shadowColor);
    const shadowBlur = new PIXI.BlurFilter({ strength: n.shadowBlur });
    shadowBlur.padding = n.shadowBlur * 4;
    this.shadow.filters = [shadowBlur];
    this.shadow.alpha = n.shadowAlpha;
    this.caption = bitmapText('', { anchorX: 0.5, anchorY: 1 }); // 上の「HOLE 3 SCORE」：ビットマップフォントの中見出し
    // その後ろの暗い影：同じ文字を黒くしてぼかす
    this.captionShadow = bitmapText('', { anchorX: 0.5, anchorY: 1 });
    this.captionShadow.tint = t.captionShadow;
    this.captionShadow.alpha = t.captionShadowAlpha;
    const captionBlur = new PIXI.BlurFilter({ strength: t.captionShadowBlur });
    captionBlur.padding = t.captionShadowBlur * 4;
    this.captionShadow.filters = [captionBlur];

    // 本体の画像と数字をまとめた Container（振動はここにかける。数字が管からずれない）
    this.body = new PIXI.Container();
    this.base = new PIXI.Sprite(PIXI.Assets.get(c.image));
    this.body.addChild(this.base);
    // 左右の小さな電球の光（切り替わりの演出で灯る）
    this.bulbs = c.bulbs.map(([x, y]) => {
      const g = new PIXI.Graphics().circle(0, 0, n.bulbGlowRadius).fill(n.bulbGlowColor);
      const blur = new PIXI.BlurFilter({ strength: n.bulbGlowBlur });
      blur.padding = n.bulbGlowBlur * 4;
      g.filters = [blur];
      g.blendMode = 'add';
      g.position.set(x, y);
      this.body.addChild(g);
      return g;
    });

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

    // 札の文字：ビットマップフォントの中見出し
    // 札は時計と一緒に拡大・縮小するので、札の Container だけ逆の倍率にして、文字の大きさを画面の px で決める
    this.plaque = new PIXI.Container();
    this.plaqueText = bitmapText('', { anchorX: 0.5, anchorY: 0.5 });
    this.plaqueText.tint = n.plaqueTint;
    this.plaque.addChild(this.plaqueText);
    this.plaque.position.set(c.plaque[0], c.plaque[1]);
    this.body.addChild(this.plaque);

    // 着地で舞い上がるほこり（図形で描く）
    this.dustView = new PIXI.Graphics();
    this.dust = [];
    this.scene.addChild(this.background, this.backdrop, this.shadow, this.captionShadow, this.caption, this.body, this.dustView);
    this.view.addChild(this.bgMask, this.scene);

    // 左から順に灯る明かり：左右の電球、5本の管、小数点の管を、横の位置の順に並べる
    const lamps = [
      ...this.bulbs.map((g) => ({ x: g.x, set: (l) => { g.alpha = Math.min(1, n.bulbGlowAlpha * l); } })),
      ...this.tubes.map((tube) => ({ x: tube.x, set: (l) => tube.setWarm(l) })),
      { x: this.point.x, set: (l) => { this.point.alpha = Math.min(1, l); } },
    ];
    this.lamps = lamps.sort((a, b) => a.x - b.x);
    this.introMs = null; // 切り替わりの演出が始まってからの時間（演出をしていないときは null）
    // すべての桁が止まって振動が止まったら、点数の下に出す NEXT ボタン（START と同じ見た目と動き）
    this.nextButton = null;
    if (onNext) {
      this.nextButton = new ImageButton(CONFIG.buttons.next, () => {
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
  // intro：切り替わりの演出（背景が降ってくる → 時計が置かれる → 明かりが灯る）をしてからルーレットを始めるか
  start(text, holeNumber, { intro = true } = {}) {
    const t = THEME.reveal;
    this.captionText = `HOLE ${holeNumber} SCORE`;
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
    this.plaqueLabel = label;
    this.plaque.visible = false;

    this.elapsedMs = 0;
    this.hitMsLeft = 0;
    this.shakeMs = 0;
    this.active = true;
    this.finished = false;
    this.view.visible = true;
    this.hideNext();
    this.layoutBody();
    this.dust = [];
    this.dustView.clear();
    this.introShakes = { screen: { ms: 0, dir: null }, clock: { ms: 0, dir: null } };
    if (intro) {
      // 演出の間は、クリックを下の画面に通さない（キーは main.js で止める）
      this.introMs = 0;
      this.view.eventMode = 'static';
      this.view.hitArea = new PIXI.Rectangle(0, 0, this.size.w, this.size.h);
      this.updateIntro(0);
    } else {
      this.endIntro();
    }
  }

  // 切り替わりの演出の途中か（この間はキーを受け付けない）
  get introPlaying() {
    return this.active && this.introMs !== null;
  }

  // 切り替わりの演出の時刻表（ミリ秒。演出の始まりから）
  introTimes() {
    const i = CONFIG.nixie.intro;
    const clockStart = i.fallMs + i.clockDelayMs;
    const clockLand = clockStart + i.clockDropMs;
    const lightStart = clockLand + i.lightDelayMs;
    const end = lightStart + (this.lamps.length - 1) * i.lightIntervalMs + i.lightPopMs;
    return { land: i.fallMs, clockStart, clockLand, lightStart, end };
  }

  // 切り替わりの演出を進める
  updateIntro(dtMs) {
    const i = CONFIG.nixie.intro;
    const n = THEME.reveal.nixie;
    const tm = this.introTimes();
    const prev = this.introMs;
    const ms = (this.introMs += dtMs);
    const { w, h } = this.size;

    // 1. 背景が上から降ってくる：最初はゆっくり、途中から速くなり、下に着いた瞬間に止まる
    let y = 0;
    if (ms < tm.land) {
      const p = ms / tm.land;
      y = -(h + this.overscan * 2) * (1 - Math.pow(p, i.fallPower));
    } else {
      // 着地のあと、少しだけ上に跳ね返ってから落ち着く
      const k = (ms - tm.land) / i.bounceMs;
      if (k < 1) y = -i.bouncePx * Math.sin(Math.PI * k);
      if (prev < tm.land) this.spawnDust(); // 着地した瞬間
    }
    // 着地の瞬間に、画面全体を強く1回揺らす（だんだん収まる）
    const landAmp = ms >= tm.land ? i.landShake.px * Math.max(0, 1 - (ms - tm.land) / i.landShake.ms) : 0;
    const sh = this.shakeVector('screen', dtMs, landAmp);
    this.scene.position.set(sh.x, y + sh.y);

    // 2. 時計が、テーブルの少し上から落ちてきて、テーブルの上にストンと置かれる
    const clockH = this.base.texture.height * this.body.scale.y;
    if (ms < tm.clockStart) {
      this.body.visible = false;
      this.shadow.alpha = 0;
    } else {
      this.body.visible = true;
      const q = Math.min(1, (ms - tm.clockStart) / i.clockDropMs);
      const drop = i.clockDropHeight * clockH * (1 - q * q); // 重力のように、だんだん速く落ちる
      this.body.alpha = Math.min(1, q / 0.35);
      // 影：落ちてくる間は薄く、置かれた瞬間にはっきりする
      this.shadow.alpha = q < 1 ? n.shadowAlpha * n.shadowFar * q : n.shadowAlpha;
      // 置かれた瞬間に、時計だけを小さく揺らす
      const amp = ms >= tm.clockLand ? i.clockShake.px * Math.max(0, 1 - (ms - tm.clockLand) / i.clockShake.ms) : 0;
      const cs = this.shakeVector('clock', dtMs, amp);
      this.body.position.set(this.baseX + cs.x, this.baseY - drop + cs.y);
    }

    // 3. 左右の電球と5本の管が、左から順にポッと灯る（管は数字を出さずに、中がほんのり光るだけ）
    this.lamps.forEach((lamp, idx) => {
      const t = ms - (tm.lightStart + idx * i.lightIntervalMs);
      lamp.set(lightLevel(t, i.lightPopMs, n.lightOvershoot));
    });

    this.updateDust(dtMs);
    if (ms >= tm.end) this.endIntro();
  }

  // 演出を終えて、すべてを置いた状態にし、ルーレットを始める
  endIntro() {
    this.introMs = null;
    this.view.eventMode = 'passive';
    this.view.hitArea = null;
    this.scene.position.set(0, 0);
    this.body.visible = true;
    this.body.alpha = 1;
    this.body.position.set(this.baseX, this.baseY);
    this.shadow.alpha = THEME.reveal.nixie.shadowAlpha;
    for (const lamp of this.lamps) lamp.set(1);
    this.drawSlots(0);
  }

  // 揺れの向き：shakeStepMs ごとに変える（フレーム数ではなく時間で）
  // key：'screen'（画面全体）か 'clock'（時計だけ）。それぞれ別に向きを変える
  shakeVector(key, dtMs, amp) {
    if (amp <= 0) return { x: 0, y: 0 };
    const st = this.introShakes[key];
    st.ms += dtMs;
    if (st.ms >= THEME.reveal.shakeStepMs || !st.dir) {
      st.ms %= THEME.reveal.shakeStepMs;
      st.dir = { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1 };
    }
    return { x: st.dir.x * amp, y: st.dir.y * amp };
  }

  // 着地の瞬間に、画面の下の端からほこりの粒を舞い上げる
  spawnDust() {
    const n = THEME.reveal.nixie;
    const rand = (r) => r[0] + Math.random() * (r[1] - r[0]);
    for (let k = 0; k < CONFIG.nixie.intro.dustCount; k++) {
      this.dust.push({
        x: Math.random() * this.size.w,
        y: this.size.h + 4,
        vx: (Math.random() * 2 - 1) * n.dustSpread,
        vy: -rand(n.dustSpeed),
        r: rand(n.dustSize),
        life: rand(n.dustLifeMs),
        age: 0,
        color: n.dustColors[k % n.dustColors.length],
      });
    }
  }

  updateDust(dtMs) {
    const n = THEME.reveal.nixie;
    const dt = dtMs / 1000;
    this.dustView.clear();
    this.dust = this.dust.filter((d) => (d.age += dtMs) < d.life);
    for (const d of this.dust) {
      d.vy += n.dustGravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const fade = 1 - d.age / d.life;
      this.dustView.circle(d.x, d.y, d.r).fill({ color: d.color, alpha: n.dustAlpha * fade });
    }
  }

  hide() {
    this.active = false;
    this.introMs = null;
    this.view.eventMode = 'passive';
    this.view.hitArea = null;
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
    const half = imageButtonSize(CONFIG.buttons.next).height / 2;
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
    if (this.view.hitArea) this.view.hitArea = new PIXI.Rectangle(0, 0, width, height);
    this.layoutBody();
  }

  // 背景で画面を覆い、時計を背景のテーブルの上に置く（管の位置も、同じ Container の中なので一緒に拡大・縮小する）
  layoutBody() {
    const { w, h } = this.size;
    const c = CONFIG.nixie;
    const n = THEME.reveal.nixie;
    // 背景：縦横比を保ち、すき間ができない大きさ（はみ出した部分はマスクで切る）
    // 着地の揺れと跳ね返りで端が見えないように、そのぶん大きく敷く
    const i = CONFIG.nixie.intro;
    this.overscan = i.landShake.px + i.bouncePx + 4;
    const m = this.overscan;
    const bgTex = this.background.texture;
    const bs = Math.max((w + m * 2) / bgTex.width, (h + m * 2) / bgTex.height);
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
    if (this.introMs === null) this.body.position.set(this.baseX, this.baseY);
    // 影：足の下に、横に長い薄い楕円（元の楕円は半径 100）
    this.shadow.position.set(w / 2, bottom - clockH * n.shadowHeight * 0.3);
    this.shadow.scale.set((clockW * n.shadowWidth) / 2 / 100, (clockH * n.shadowHeight) / 2 / 100);
    this.caption.position.set(w / 2, this.baseY - 6);
    setType(this.caption, this.captionText ?? '', 'subheading', h, w * 0.9);
    setType(this.captionShadow, this.captionText ?? '', 'subheading', h, w * 0.9);
    this.captionShadow.position.copyFrom(this.caption.position);
    // 札の文字：札の幅に収まらないときは、中見出しの大きさの範囲で縮める
    this.plaque.scale.set(1 / s);
    setType(this.plaqueText, this.plaqueLabel ?? '', 'subheading', h, c.plaqueWidth * s);
    this.placeNext();
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  // すべての桁が止まったフレームで true を返す
  update(dtMs) {
    if (!this.active) return false;
    // 切り替わりの演出の間は、ルーレットを始めない
    if (this.introMs !== null) {
      this.updateIntro(dtMs);
      return false;
    }
    // 着地のほこりは、演出が終わったあとも消えるまで動かす
    if (this.dust.length > 0) this.updateDust(dtMs);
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
