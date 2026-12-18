import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { Score } from './score.js';
import { typeText, setType, typeRange, BlockButton, coverSprite } from './gloss.js';
import { digitContext } from './scoreReveal.js';

// 9ホールのまとめの画面：9ホールの平均点と、平均点で決まる称号
// 上から順に、画面の中央にそろえて縦に並べる
// 1. ランプ時計の平均点：真鍮の枠（上の中央が少し丸く盛り上がる）に、縦長の窓が5つ（百の位、十の位、一の位、小数第1位、小数第2位）
//    数字は、ニキシー管のように、暗い窓の中でオレンジ色に光る（まわりにぼんやり光がにじむ）。100点未満のとき、百の位の窓は暗いまま
// 2. 称号の名前：「RANK :」の文字（Cormorant Garamond の真鍮色）のあとに、称号の札の画像
// 3. 称号の懐中時計：鎖の上の端を「RANK」の段のすぐ下に吊る
// TITLE ボタンは画面の右下
//
// 演出（ticker の経過時間 deltaMS で数える。途中でクリックかキーを押すと、最後の状態まで飛ばす）
// 1. 窓が暗い状態で出る → 2. 下の桁から順に数字が回って止まり、止まるたびにオレンジ色にパッと灯る
// 3. 「RANK :」と札が、少し大きい状態から縮んでポンと出る → 4. 懐中時計が上から下りてきて、鎖を支点に左右に揺れ、だんだん止まる
// 5. 止まった瞬間に、懐中時計の上を光がキラッと一度走る。BLACK DIAMOND と DIAMOND のときは、まわりに小さな光の粒を数秒だけ散らす
// 平均点は score.js で計算した値そのもの（表示は Score.format の小数第2位まで）

// 決まった順の乱数（同じ seed なら毎回同じ値）。光の粒の位置に使う
function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (k) => 1 - (1 - k) ** 3;

// 平均点から称号を決める（config.js の rank.tiers を上から調べる）
export function rankFor(average) {
  const tiers = CONFIG.rank.tiers;
  if (average === null) return tiers[tiers.length - 1];
  return tiers.find((t) => average >= t.min) ?? tiers[tiers.length - 1];
}

// ランプ時計の窓1つ：灯ったときの窓の内側の光、数字の光のにじみ（ぼかして加算合成）、数字の芯
class LampWindow extends PIXI.Container {
  constructor() {
    super();
    this.inner = new PIXI.Graphics();
    this.inner.blendMode = 'add';
    this.glow = new PIXI.Graphics();
    this.glow.blendMode = 'add';
    this.core = new PIXI.Graphics();
    this.core.blendMode = 'add';
    this.digits = new PIXI.Container(); // 止まる瞬間に大きくする
    this.digits.addChild(this.glow, this.core);
    this.addChild(this.inner, this.digits);
    this.contexts = null;
    this.digit = -1;
  }

  // 窓の大きさ（px）に合わせて、数字の形を作り直す
  build(w, h) {
    const t = THEME.result.lamp;
    this.inner.clear().roundRect(-w / 2, -h / 2, w, h, h * t.windowRadius).fill(t.glowColor);
    const blur = new PIXI.BlurFilter({ strength: t.glowBlur });
    blur.padding = t.glowBlur * 4;
    this.glow.filters = [blur];
    const dh = h * t.digitH;
    this.contexts = { core: [], glow: [] };
    for (let d = 0; d <= 9; d++) {
      this.contexts.core.push(digitContext(d, dh, Math.max(1.5, h * t.coreWidth), t.coreColor));
      this.contexts.glow.push(digitContext(d, dh, Math.max(3, h * t.glowWidth), t.glowColor));
    }
    this.digit = -1;
  }

  // 数字（-1 で数字なし）と光の強さ（0 で暗い、1 でふつう）
  set(d, level) {
    if (d !== this.digit && this.contexts) {
      this.digit = d;
      if (d >= 0) {
        this.glow.context = this.contexts.glow[d];
        this.core.context = this.contexts.core[d];
      }
    }
    const t = THEME.result.lamp;
    const on = d >= 0 && level > 0;
    this.glow.visible = on;
    this.core.visible = on;
    this.glow.alpha = Math.min(1, t.glowAlpha * level);
    this.core.alpha = Math.min(1, level);
    this.inner.alpha = on ? Math.min(1, t.windowGlowAlpha * level) : 0;
  }
}

export class ResultScreen {
  // onTitle：TITLE ボタンを押したときに呼ぶ
  constructor(onTitle) {
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.background = new PIXI.Sprite(PIXI.Assets.get(CONFIG.gameBackground)); // ゲーム画面と同じ背景
    this.dim = new PIXI.Graphics();
    // 1. ランプ時計
    this.lamp = new PIXI.Container();
    this.frame = new PIXI.Graphics();
    this.windows = [0, 1, 2, 3, 4].map(() => new LampWindow());
    this.point = new PIXI.Graphics(); // 小数点
    this.point.blendMode = 'add';
    this.lamp.addChild(this.frame, ...this.windows, this.point);
    // 2. 称号の名前
    this.rankRow = new PIXI.Container();
    this.rankLabel = typeText('subheading', 'RANK :', { anchorY: 0.5 });
    this.plate = new PIXI.Sprite();
    this.plate.anchor.set(0, 0.5);
    this.rankRow.addChild(this.rankLabel, this.plate);
    // 3. 称号の懐中時計：鎖の上の端を原点にする（そこを支点に揺れる）
    this.watchWrap = new PIXI.Container();
    this.watch = new PIXI.Sprite();
    this.watch.anchor.set(0.5, 0);
    this.watchShineMask = new PIXI.Sprite();
    this.watchShineMask.anchor.set(0.5, 0);
    this.watchShine = new PIXI.Graphics();
    this.watchShine.blendMode = 'add';
    this.watchShineWrap = new PIXI.Container();
    this.watchShineWrap.addChild(this.watchShine);
    this.watchShineWrap.mask = this.watchShineMask;
    this.watchWrap.addChild(this.watch, this.watchShineMask, this.watchShineWrap);
    this.sparkles = new PIXI.Graphics(); // 光の粒（BLACK DIAMOND と DIAMOND）
    this.sparkles.blendMode = 'add';
    // TITLE ボタン：画面の右下。演出が終わってから押せる
    this.onTitle = onTitle;
    this.titleButton = null;
    this.view.addChild(this.background, this.dim, this.lamp, this.rankRow, this.watchWrap, this.sparkles);

    // 演出の途中でクリックしたら、最後の状態まで飛ばす
    this.view.eventMode = 'static';
    this.view.on('pointerdown', () => {
      if (this.playing) this.skip();
    });

    this.size = { w: 0, h: 0 };
    this.ms = 0;
    this.running = false;
    this.tier = rankFor(null);
    this.slots = [];
    this.times = { end: 0 };
  }

  // まとめの画面を出す（ランプ時計の窓は暗いまま）。演出は start() で始める
  // score：score.js の Score。average は score.js で計算した値そのもの
  show(score) {
    this.view.visible = true;
    this.average = score.average;
    this.tier = rankFor(this.average);
    this.plate.texture = PIXI.Assets.get(this.tier.plate);
    this.watch.texture = PIXI.Assets.get(this.tier.watch);
    this.watchShineMask.texture = this.watch.texture;
    // 5つの窓の数字：Score.format の文字（例：82.45）を、百の位から小数第2位までの5桁にする
    const text = this.average === null ? null : Score.format(this.average);
    const [intPart = '', frac = ''] = text ? text.split('.') : [];
    const digits = text ? (intPart.padStart(3, '0') + frac.padEnd(2, '0')).slice(-5) : null;
    this.slots = this.windows.map((win, i) => ({
      win,
      // 100点未満のとき、百の位の窓は暗いまま（数字なし）。平均点がないときは全部暗い
      active: digits !== null && (i > 0 || intPart.length >= 3),
      target: digits ? Number(digits[i]) : 0,
      pos: (i * 3.7) % 10,
    }));
    this.times = this.makeTimes();
    this.ms = 0;
    this.running = false;
    this.random = makeRandom(1234);
    this.sparkleSeeds = null;
    this.buildTitle();
    this.layout(this.size.w, this.size.h);
    this.apply();
  }

  // 演出を始める（切り替えの演出が抜けて、まとめの画面が見えたとき）
  start() {
    if (!this.view.visible) return;
    this.ms = 0;
    this.running = true;
    this.apply();
  }

  hide() {
    this.view.visible = false;
    this.running = false;
  }

  get visible() {
    return this.view.visible;
  }

  // 演出の途中か（この間は、クリックかキーで最後の状態まで飛ばせる。TITLE ボタンはまだ押せない）
  get playing() {
    return this.view.visible && this.ms < this.times.end;
  }

  // 最後の状態まで飛ばす
  skip() {
    this.ms = this.times.end;
    this.running = true;
    this.apply();
  }

  // 各段階の時刻（start() からのミリ秒）
  makeTimes() {
    const r = THEME.result;
    const l = r.lamp;
    const spinStart = l.darkMs;
    // 下の桁から順に止める（暗いままの窓は数えない）
    const active = this.slots.map((s, i) => i).filter((i) => this.slots[i].active).reverse();
    const stopAt = {};
    active.forEach((i, n) => { stopAt[i] = spinStart + (n + 1) * l.stopIntervalMs; });
    const lastStop = active.length ? stopAt[active[active.length - 1]] : spinStart;
    const rankStart = lastStop + l.popMs + r.rank.delayMs;
    const watchStart = rankStart + r.rank.popMs + r.watch.delayMs;
    const swingStart = watchStart + r.watch.dropMs;
    const settle = swingStart + r.watch.swingMs;
    const end = settle + Math.max(r.watch.shineMs, this.tier.sparkle ? r.watch.sparkleMs : 0);
    const firstStop = active.length ? stopAt[active[0]] : spinStart;
    return { spinStart, stopAt, firstStop, lastStop, rankStart, watchStart, swingStart, settle, end };
  }

  // TITLE ボタンを作り直す（文字の大きさは画面の高さで決まる）
  buildTitle() {
    if (this.titleButton) this.titleButton.destroy({ children: true });
    this.titleButton = new BlockButton('TITLE', THEME.button.back, () => {
      if (!this.playing && this.onTitle) this.onTitle();
    }, this.size.h || THEME.type.baseHeight);
    this.view.addChild(this.titleButton);
  }

  // 画面の大きさが変わったとき：3つが画面に収まるように大きさを決める（懐中時計がいちばん大きく、ランプ時計はその次）
  layout(width, height) {
    this.size = { w: width, h: height };
    if (!width) return;
    const r = THEME.result;
    coverSprite(this.background, width, height);
    this.dim.clear().rect(0, 0, width, height).fill({ color: r.dim, alpha: r.dimAlpha });
    this.view.hitArea = new PIXI.Rectangle(0, 0, width, height);
    const margin = height * r.margin;

    // 1. ランプ時計
    const l = r.lamp;
    const unitW = 5 * l.windowW + 3 * l.windowGap + l.pointGap + 2 * l.pad; // 窓の高さを 1 としたときの枠の幅
    const unitH = 1 + 2 * l.pad + l.bump;
    const wh = Math.min((height * l.height) / unitH, (width * l.maxWidth) / unitW); // 窓の高さ（px）
    this.drawLamp(wh);
    const lampH = unitH * wh;
    this.lamp.position.set(width / 2, margin);

    // 2. 称号の名前
    const rowH = height * r.rank.height;
    const rowY = margin + lampH + height * r.gap + rowH / 2;
    setType(this.rankLabel, null, 'subheading', height);
    const plateTex = this.plate.texture;
    const ps = plateTex && plateTex.height > 1 ? (rowH * 0.9) / plateTex.height : 1;
    this.plate.scale.set(ps);
    this.plate.x = this.rankLabel.width + r.rank.gap;
    const rowW = this.plate.x + (plateTex ? plateTex.width * ps : 0);
    this.rankRow.pivot.set(rowW / 2, 0);
    this.rankRow.position.set(width / 2, rowY);
    this.rowBottom = rowY + rowH / 2;

    // 3. 懐中時計：鎖の上の端を「RANK」の段のすぐ下に。残りの高さに収まる大きさ（いちばん大きい）
    const top = this.rowBottom + r.watch.chainGap;
    const tex = this.watch.texture;
    const avail = height - margin - top;
    const ws = tex && tex.height > 1 ? avail / tex.height : 1;
    this.watchScale = ws;
    this.watch.scale.set(ws);
    this.watchShineMask.scale.set(ws);
    this.watchTop = top;
    this.watchW = (tex?.width ?? 0) * ws;
    this.watchH = (tex?.height ?? 0) * ws;
    const sw = this.watchW * r.watch.shineWidth;
    this.watchShine.clear().rect(-sw / 2, -this.watchH, sw, this.watchH * 3).fill(r.watch.shineColor);
    this.watchShine.rotation = 0.35;
    const blur = new PIXI.BlurFilter({ strength: r.watch.shineBlur });
    blur.padding = r.watch.shineBlur * 4;
    this.watchShine.filters = [blur];

    // TITLE ボタン：画面の右下
    if (this.titleButton) {
      const back = THEME.button.back;
      this.titleButton.position.set(width - r.titleMargin - back.width / 2, height - r.titleMargin - (back.height + THEME.button.depthPx) / 2);
    }
    this.apply();
  }

  // ランプ時計の枠と窓を描く。wh：窓の高さ（px）
  drawLamp(wh) {
    const l = THEME.result.lamp;
    const ww = wh * l.windowW;
    const pad = wh * l.pad;
    const bump = wh * l.bump;
    const W = 5 * ww + 3 * wh * l.windowGap + wh * l.pointGap + 2 * pad;
    const H = wh + 2 * pad;
    const g = this.frame.clear();
    const x0 = -W / 2;
    const y0 = bump; // 枠の本体の上の端（盛り上がりの下）
    const bw = W * l.bumpWidth;
    const r = wh * l.radius;
    // 枠：本体と、上の中央の丸い盛り上がり（楕円の上半分）。暗い影 → 真鍮 → 上側のつや → ふちの線
    // 盛り上がりの弧の点（左の端 → 真上 → 右の端）
    const arc = (rx, ry, dy = 0) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI + (Math.PI * i) / 24;
        pts.push(Math.cos(a) * rx, y0 + dy + Math.sin(a) * ry);
      }
      return pts;
    };
    const lw = Math.max(1.5, wh * 0.025);
    g.roundRect(x0, y0 + 4, W, H, r).fill(l.brassDark);
    g.poly(arc(bw / 2, bump, 4)).fill(l.brassDark);
    g.roundRect(x0, y0, W, H, r).fill(l.brass);
    g.poly(arc(bw / 2, bump)).fill(l.brass);
    g.roundRect(x0 + pad * 0.3, y0 + pad * 0.25, W - pad * 0.6, H * 0.32, r * 0.7).fill({ color: l.brassLight, alpha: 0.35 });
    g.poly(arc(bw / 2 - pad * 0.3, bump - pad * 0.3)).fill({ color: l.brassLight, alpha: 0.35 });
    // ふちの線：本体の線のうち盛り上がりの下になる部分は、盛り上がりで隠す
    g.roundRect(x0, y0, W, H, r).stroke({ width: lw, color: l.brassDark });
    g.poly(arc(bw / 2 - lw / 2, bump - lw / 2, lw)).fill(l.brass);
    g.poly(arc(bw / 2, bump), false).stroke({ width: lw, color: l.brassDark });
    g.circle(0, y0 - bump * 0.45, Math.max(2, wh * 0.05)).fill(l.brassDark); // 盛り上がりの真ん中の鋲
    // 窓：暗い縦長の窓を5つ。3つ目と4つ目の間は少し広くあけて小数点を置く
    let x = x0 + pad;
    const centers = [];
    for (let i = 0; i < 5; i++) {
      if (i === 3) x += wh * l.pointGap - wh * l.windowGap;
      g.roundRect(x - 2, y0 + pad - 2, ww + 4, wh + 4, wh * l.windowRadius + 2).fill(l.windowRim);
      g.roundRect(x, y0 + pad, ww, wh, wh * l.windowRadius).fill(l.window);
      centers.push(x + ww / 2);
      x += ww + wh * l.windowGap;
    }
    this.windows.forEach((win, i) => {
      win.position.set(centers[i], y0 + pad + wh / 2);
      win.build(ww, wh);
    });
    // 小数点：3つ目と4つ目の窓の間の、下のほう
    const px = (centers[2] + centers[3]) / 2;
    const py = y0 + pad + wh * 0.82;
    const pr = Math.max(2, wh * 0.045);
    this.point.clear().circle(px, py, pr * 2.2).fill({ color: l.glowColor, alpha: 0.35 }).circle(px, py, pr).fill(l.coreColor);
    this.lampW = W;
  }

  // 今の時刻（this.ms）の見た目にする
  apply() {
    if (!this.size.w || !this.times) return;
    const r = THEME.result;
    const l = r.lamp;
    const tm = this.times;
    const ms = this.running ? this.ms : -1; // 始まる前は、窓が暗いだけ

    // 1〜2. ランプ時計：下の桁から順に数字が回って止まり、止まるたびにパッと灯る
    this.slots.forEach((s, i) => {
      const stop = tm.stopAt[i];
      if (!s.active || ms < tm.spinStart) {
        s.win.set(-1, 0);
        s.win.digits.scale.set(1);
        return;
      }
      if (ms < stop) {
        const d = Math.floor(s.pos + ((ms - tm.spinStart) * l.spinDigitsPerSec) / 1000) % 10;
        s.win.set(d, l.spinLevel);
        s.win.digits.scale.set(1);
        return;
      }
      const k = (ms - stop) / l.flashMs;
      const level = k < 1 ? 1 + (l.flashLevel - 1) * (1 - k) : 1;
      s.win.set(s.target, level);
      const pk = (ms - stop) / l.popMs;
      s.win.digits.scale.set(pk < 1 ? 1 + (l.popScale - 1) * Math.sin(Math.PI * pk) : 1);
    });
    this.point.visible = ms >= tm.firstStop && this.average !== null;

    // 3. 称号の名前：少し大きい状態から縮んで、ポンと止まる（ease-out back）
    const rk = (ms - tm.rankStart) / r.rank.popMs;
    this.rankRow.visible = rk >= 0;
    if (rk >= 0) {
      const p = clamp01(rk);
      const o = r.rank.popOvershoot;
      const k = 1 + (o + 1) * (p - 1) ** 3 + o * (p - 1) ** 2;
      this.rankRow.scale.set(r.rank.popFrom + (1 - r.rank.popFrom) * k);
      this.rankRow.alpha = Math.min(1, p * 3);
    }

    // 4. 懐中時計：上から下りてきて、鎖を支点に左右に揺れ、だんだん揺れが小さくなって止まる
    const w = r.watch;
    const wk = (ms - tm.watchStart) / w.dropMs;
    this.watchWrap.visible = wk >= 0;
    if (wk >= 0) {
      const drop = this.size.h * w.dropFrom * (1 - easeOutCubic(clamp01(wk)));
      this.watchWrap.position.set(this.size.w / 2, this.watchTop - drop);
      const st = ms - tm.swingStart;
      let deg = 0;
      if (st < 0) deg = w.swingDeg * clamp01(wk); // 下りてくる間に、揺れ始めの角度まで傾く
      else if (st < w.swingMs) deg = w.swingDeg * Math.exp(-st / w.swingDecayMs) * Math.cos((st / w.swingPeriodMs) * Math.PI * 2);
      this.watchWrap.rotation = (deg * Math.PI) / 180;
    }

    // 5. 止まった瞬間に、懐中時計の上を光がキラッと一度走る
    const sk = (ms - tm.settle) / w.shineMs;
    this.watchShineWrap.visible = sk >= 0 && sk < 1;
    if (this.watchShineWrap.visible) {
      this.watchShine.x = -this.watchW + this.watchW * 2 * easeOutCubic(sk);
      this.watchShine.y = this.watchH * 0.1;
      this.watchShine.alpha = w.shineAlpha * Math.sin(Math.PI * sk);
    }
    this.drawSparkles(ms);

    // TITLE ボタン：演出が終わってから押せる
    if (this.titleButton) this.titleButton.eventMode = this.playing ? 'none' : 'static';
  }

  // BLACK DIAMOND と DIAMOND：懐中時計のまわりに、小さな光の粒を数秒だけ散らす（またたきながら、だんだん消える）
  drawSparkles(ms) {
    const w = THEME.result.watch;
    const g = this.sparkles.clear();
    const k = (ms - this.times.settle) / w.sparkleMs;
    if (!this.tier.sparkle || k < 0 || k >= 1) return;
    if (!this.sparkleSeeds) {
      const rnd = this.random;
      this.sparkleSeeds = Array.from({ length: w.sparkleCount }, () => ({
        x: (rnd() * 2 - 1) * w.sparkleSpread,
        y: rnd() * w.sparkleSpread * 1.2 + 0.25,
        size: w.sparkleSize[0] + rnd() * (w.sparkleSize[1] - w.sparkleSize[0]),
        phase: rnd(),
      }));
    }
    const cx = this.size.w / 2;
    const fade = 1 - k;
    for (const s of this.sparkleSeeds) {
      const tw = 0.5 + 0.5 * Math.sin(((ms / w.sparkleTwinkleMs) + s.phase) * Math.PI * 2);
      const a = fade * tw;
      if (a <= 0.02) continue;
      const x = cx + s.x * this.watchW;
      const y = this.watchTop + s.y * this.watchH;
      const r = s.size * (0.6 + 0.4 * tw);
      // 4つの角のある星
      g.poly([x, y - r, x + r * 0.25, y - r * 0.25, x + r, y, x + r * 0.25, y + r * 0.25, x, y + r, x - r * 0.25, y + r * 0.25, x - r, y, x - r * 0.25, y - r * 0.25])
        .fill({ color: w.sparkleColor, alpha: a });
    }
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    if (!this.view.visible) return;
    if (this.running && this.ms < this.times.end) {
      this.ms += dtMs;
      this.apply();
    }
    if (this.titleButton) this.titleButton.update(dtMs);
  }
}
