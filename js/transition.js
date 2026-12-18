import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { typeText } from './gloss.js';

// ホールが切り替わるときの演出（「HOLE 3」や「RESULT」）
// 1. 濃い緑の背景だけの画面に切り替わり、文字（画面の左寄り、上下の中央）が少し大きい状態から縮んでポンと止まる
// 2. 文字の中の「O」だけが、1回くるっと回る（合図）
// 3. 歯車1が画面の右の外から左へスライドして止まり、回り始める
// 4. 歯車2、歯車3が、前の歯車の上で左から右へ少しずれながら現れ、回り始める（3、4、5 は時間差）
// 5. 3枚が回っている状態を少し見せる
// 6. 歯車3、歯車2、歯車1、背景と文字の順に右へ抜けていき、次の画面が見えていく
// 歯車は、1色で塗りつぶしたシルエット。左のふちが「)」の向きの弧で、そのふちに四角い歯が右（画面の外側）へ向いて並ぶ帯
// （中心が文字の側の画面の外にある大きな輪で、歯は輪の内側のふちから外へ向く。回るときは、その中心のまわりに回る）
// 左（文字の側）へいちばん張り出す歯車1をいちばん下に描き、その上に歯車2、歯車3を重ねて、色の違いで重なりを見せる
// 時間、歯車の大きさと位置、回る速さは config.js、色と文字の大きさは theme.js
// 時間はすべて ticker の経過時間（deltaMS）で数える

const easeOut = (p, power) => 1 - Math.pow(1 - p, power);
const easeIn = (p, power) => Math.pow(p, power);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// 歯車のシルエット：中心 (0, 0) の大きな輪。内側のふちは半径 r（歯の根元）で、そこから外へ高さ depth の四角い歯が count 個
// outer：輪の外側の半径（画面を覆う大きさ）
function gearShape(g, r, depth, count, outer, color) {
  const tip = r + depth;
  const step = (Math.PI * 2) / count;
  const half = step / 2; // 歯の幅は、歯と歯の間隔の半分
  const points = [];
  for (let i = 0; i < count; i++) {
    const a = i * step;
    // 歯のない部分（根元の円）→ 歯（四角）
    points.push(Math.cos(a) * r, Math.sin(a) * r);
    points.push(Math.cos(a + half) * r, Math.sin(a + half) * r);
    points.push(Math.cos(a + half) * tip, Math.sin(a + half) * tip);
    points.push(Math.cos(a + step) * tip, Math.sin(a + step) * tip);
  }
  // 大きな円を塗り、内側を歯の形にくり抜く
  g.clear().circle(0, 0, outer).fill(color).poly(points).cut();
}

export class Transition {
  constructor() {
    this.view = new PIXI.Container();
    this.view.visible = false;
    // 背景と文字（いっしょに右へ抜ける）
    this.front = new PIXI.Container();
    this.background = new PIXI.Graphics();
    this.label = new PIXI.Container(); // 文字の全体（ここを縮めて「ポン」と出す）
    this.front.addChild(this.background, this.label);
    // 歯車：歯車1をいちばん下に、その上に歯車2、歯車3を重ねる
    this.gears = CONFIG.transition.gears.map(() => {
      const wrap = new PIXI.Container(); // 出てくる、抜ける動き（位置と透明度）
      const g = new PIXI.Graphics(); // 回る動き
      wrap.addChild(g);
      return { wrap, g, angle: 0 };
    });
    this.view.addChild(this.front, ...this.gears.map((gear) => gear.wrap));
    // 演出の間は、下の画面のボタンにクリックが届かないように、画面全体でクリックを受け止める
    this.view.eventMode = 'static';
    this.size = { w: 0, h: 0 };
    this.chars = [];
    this.spinChar = null;
    this.state = 'idle';
    this.onDone = null;
  }

  // 演出の最中か（この間はキー入力やクリックを受け付けない）
  get active() {
    return this.state !== 'idle';
  }

  // 演出を始める。text：「HOLE 3」や「RESULT」
  // onCover()：背景が画面を覆った直後に呼ぶ（この下に次の画面を用意する）
  // onDone()：すべて右へ抜けて、次の画面がすべて見えたときに呼ぶ
  play(text, { onCover = null, onDone = null } = {}) {
    this.text = text;
    this.buildLabel();
    this.onDone = onDone;
    this.state = 'play';
    this.ms = 0;
    for (const gear of this.gears) gear.angle = 0;
    this.view.visible = true;
    this.place();
    // 背景はすぐに画面を覆うので、その下に次の画面を用意する
    if (onCover) onCover();
  }

  // 文字を1文字ずつの BitmapText で並べる（「O」だけを回すため）。大きさは theme.js の textSize
  // 歯車1にかかるときは、収まるまで縮める
  buildLabel() {
    const t = THEME.transition;
    const { w } = this.size;
    this.label.removeChildren().forEach((c) => c.destroy());
    this.chars = [];
    this.spinChar = null;
    const text = String(this.text ?? '').toUpperCase();
    const maxW = this.gearLeft(0) - w * (t.textX + t.textGap);
    let size = t.textSize;
    let width = this.layoutChars(text, size, false);
    if (width > maxW && width > 0) {
      size *= maxW / width;
      width = this.layoutChars(text, size, false);
    }
    this.labelW = this.layoutChars(text, size, true);
  }

  // 文字を並べて、全体の幅を返す。build が true のときだけ、実際に文字を作る
  layoutChars(text, size, build) {
    const font = PIXI.Cache.has(`${THEME.type.bitmapFont}-bitmap`) ? PIXI.Cache.get(`${THEME.type.bitmapFont}-bitmap`) : null;
    const baseSize = font?.baseMeasurementFontSize || size;
    let x = 0;
    for (const ch of text) {
      const advance = font?.chars?.[ch]?.xAdvance;
      if (ch === ' ') {
        x += ((advance ?? baseSize * 0.4) * size) / baseSize;
        continue;
      }
      const glyph = typeText('heading', ch, { anchorX: 0.5, anchorY: 0.5 });
      glyph.style.fontSize = size;
      const adv = advance ? (advance * size) / baseSize : glyph.width;
      if (build) {
        glyph.x = x + adv / 2;
        this.label.addChild(glyph);
        this.chars.push(glyph);
        if (ch === 'O' && !this.spinChar) this.spinChar = glyph;
      } else {
        glyph.destroy();
      }
      x += adv;
    }
    return x;
  }

  // i 番目の歯車の、上下の中央での歯の根元（いちばん文字に近いところ。px）
  gearLeft(i) {
    return this.size.w * CONFIG.transition.gears[i].mid;
  }

  // i 番目の歯車を、画面の右の外に隠すのに動かす距離（px）：上と下の端の歯の根元が、画面の右の外に出るまで
  gearHide(i) {
    const { w } = this.size;
    return w - w * Math.min(CONFIG.transition.gears[i].edge, CONFIG.transition.gears[i].mid);
  }

  // 画面の大きさが変わったとき：背景と歯車の形を描き直す
  layout(width, height) {
    this.size = { w: width, h: height };
    const c = CONFIG.transition;
    const t = THEME.transition;
    this.background.clear().rect(0, 0, width, height).fill(t.background);
    // 歯車：歯の根元の弧が、上下の中央で mid、上と下の端で edge を通る円（中心は上下の中央で、文字の側の画面の外）
    const depth = height * c.toothDepth;
    this.gears.forEach((gear, i) => {
      const { mid, edge } = c.gears[i];
      const m = width * mid;
      const e = width * Math.min(edge, mid - 0.001);
      const cx = (e * e - m * m + (height * height) / 4) / (2 * (e - m));
      gear.r = m - cx;
      gear.cx = cx;
      const count = Math.max(8, Math.round((Math.PI * 2 * gear.r) / (height * c.toothPitch)));
      // 輪の外側：動いても回っても画面の右の端と上下の角を覆う大きさ
      const outer = Math.hypot(width * 2 - cx, height) + depth;
      gearShape(gear.g, gear.r, depth, count, outer, t.gearColors[i % t.gearColors.length]);
    });
    this.view.hitArea = new PIXI.Rectangle(0, 0, width, height);
    if (this.active) {
      this.buildLabel();
      this.place();
    }
  }

  // 各段階の時刻（演出の始まりからのミリ秒）
  get times() {
    const c = CONFIG.transition;
    const spinStart = c.popMs + c.spinDelayMs;
    const gearStart = spinStart + c.spinMs;
    const lastIn = gearStart + (this.gears.length - 1) * c.gearStaggerMs + c.gearInMs;
    const exitStart = lastIn + c.showMs;
    const end = exitStart + this.gears.length * c.exitStaggerMs + c.exitSlideMs;
    return { spinStart, gearStart, exitStart, end };
  }

  // 今の時刻に合わせて、文字、歯車、背景を置く
  place() {
    const c = CONFIG.transition;
    const t = THEME.transition;
    const { w, h } = this.size;
    const ms = this.ms;
    const tm = this.times;

    // 1. 文字：少し大きい状態から縮み、ほんの少し行きすぎて、ポンと止まる（ease-out back）
    const p = clamp01(ms / c.popMs);
    const k = 1 + (c.popOvershoot + 1) * Math.pow(p - 1, 3) + c.popOvershoot * Math.pow(p - 1, 2);
    this.label.scale.set(c.popScaleFrom + (1 - c.popScaleFrom) * k);
    this.label.pivot.set(this.labelW / 2, 0);
    this.label.position.set(w * t.textX + this.labelW / 2, h / 2);

    // 2. 「O」が1回くるっと回る（時計回り）
    if (this.spinChar) {
      const s = clamp01((ms - tm.spinStart) / c.spinMs);
      this.spinChar.rotation = Math.PI * 2 * (1 - Math.pow(1 - s, 2));
    }

    // 3〜5. 歯車：歯車1は右の外から左へ、歯車2と3は前の歯車の上で左から右へずれながら現れる
    // 6. 歯車3、2、1 の順に右へ抜ける
    const n = this.gears.length;
    this.gears.forEach((gear, i) => {
      const startIn = tm.gearStart + i * c.gearStaggerMs;
      const q = clamp01((ms - startIn) / c.gearInMs);
      const e = easeOut(q, c.gearInEasePower);
      let dx;
      let alpha = 1;
      if (i === 0) {
        dx = this.gearHide(0) * (1 - e); // 画面の右の外から入ってくる
      } else {
        dx = -w * c.gearEmerge * (1 - e);
        alpha = e;
      }
      // 右へ抜ける（歯車3から順に）
      const out = clamp01((ms - (tm.exitStart + (n - 1 - i) * c.exitStaggerMs)) / c.exitSlideMs);
      dx += this.gearHide(i) * easeIn(out, c.exitEasePower);
      gear.wrap.visible = ms >= startIn;
      gear.wrap.alpha = alpha;
      gear.wrap.position.set(gear.cx + dx, h / 2);
      gear.g.rotation = gear.angle;
    });

    // 背景と文字：歯車1のあとに右へ抜ける
    const outFront = clamp01((ms - (tm.exitStart + n * c.exitStaggerMs)) / c.exitSlideMs);
    this.front.x = w * easeIn(outFront, c.exitEasePower);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    if (!this.active) return;
    const c = CONFIG.transition;
    this.ms += dtMs;
    const tm = this.times;
    // 止まった歯車から回り始める。歯の動く速さを3枚でそろえ、かみ合って見えるようにする（大きい歯車ほどゆっくり回る）
    const speed = this.size.h * c.toothSpeed;
    this.gears.forEach((gear, i) => {
      const stopAt = tm.gearStart + i * c.gearStaggerMs + c.gearInMs;
      if (this.ms >= stopAt && gear.r > 0) {
        const runMs = Math.min(dtMs, this.ms - stopAt);
        gear.angle += (c.directions[i % c.directions.length] * speed * runMs) / 1000 / gear.r;
      }
    });
    if (this.ms >= tm.end) {
      this.state = 'idle';
      this.view.visible = false;
      this.front.x = 0;
      const done = this.onDone;
      this.onDone = null;
      if (done) done();
      return;
    }
    this.place();
  }
}
