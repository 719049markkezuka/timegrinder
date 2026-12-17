import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { LogoLetter, measureLetter } from './startScreen.js';

// ホールが切り替わるときの演出（「HOLE 3」や「RESULT」）
// 斜めに傾いた平行四辺形の層（奥から濃い青、青、明るい青）を使う
// 1. 入ってくる：層が左の画面外から右へ、奥の層から順に時間差でスライドしてきて画面を覆う（最初は速く、最後はなめらかに止まる）
// 2. 3枚目が覆い終わったら、その上にロゴと同じカラフルでぷっくりした文字を出す。文字は少し大きい状態から縮んで、ポンと止まる
// 3. そのまましばらく見せる
// 4. 抜ける：層が手前の層から順に、右の画面外へスライドして抜ける（最初はゆっくり、途中で一気に速く）
//    文字はいちばん手前の層と一緒に抜け、層が抜けたところから次の画面が見えていく
// 時間はすべて ticker の経過時間（deltaMS）で数える。層の数と時間は config.js、色と傾きは theme.js
export class Transition {
  constructor(renderer) {
    this.renderer = renderer;
    this.view = new PIXI.Container();
    this.view.visible = false;
    // 層：奥から順に重ねる（0 がいちばん奥）
    this.layers = [];
    for (let i = 0; i < CONFIG.transition.layerCount; i++) {
      const g = new PIXI.Graphics();
      this.layers.push(g);
      this.view.addChild(g);
    }
    this.label = new PIXI.Container(); // 文字の全体（ここを縮める）
    this.view.addChild(this.label);
    // 演出の間は、下の画面のボタンにクリックが届かないように、画面全体でクリックを受け止める
    this.view.eventMode = 'static';
    this.ref = measureLetter(renderer, 'E'); // 文字の上と下は「E」でそろえる（ロゴと同じ）
    this.sizes = {}; // 文字ごとの、色のついている範囲（一度測ったら使い回す）
    this.size = { w: 0, h: 0 };
    this.span = 0; // 層が画面の外から外まで動く距離（px）
    // 'enter'（層が入ってくる）→ 'pop'（文字が縮んで止まる）→ 'hold'（見せる）→ 'exit'（層が抜ける）→ 'idle'
    this.state = 'idle';
    this.onCover = null;
    this.onDone = null;
  }

  // 演出の最中か（この間はキー入力やクリックを受け付けない）
  get active() {
    return this.state !== 'idle';
  }

  // 演出を始める。text：「HOLE 3」や「RESULT」
  // onCover()：層が画面を覆い終わった直後に呼ぶ（この下に次の画面を用意する）
  // onDone()：層がすべて抜けて、次の画面がすべて見えたときに呼ぶ
  play(text, { onCover = null, onDone = null } = {}) {
    this.buildLabel(text);
    this.onCover = onCover;
    this.onDone = onDone;
    this.state = 'enter';
    this.ms = 0;
    this.covered = false;
    this.view.visible = true;
    this.label.visible = false;
    this.label.x = 0;
    this.placeLayers();
  }

  // 文字を1つずつ、ロゴと同じ LogoLetter で並べる
  buildLabel(text) {
    const title = THEME.title;
    const t = THEME.transition;
    this.label.removeChildren().forEach((c) => c.destroy({ children: true }));
    let x = 0;
    let colorIndex = 0;
    for (const ch of text) {
      if (ch === ' ') {
        x += title.size * t.spaceWidth;
        continue;
      }
      if (!this.sizes[ch]) this.sizes[ch] = measureLetter(this.renderer, ch);
      const size = this.sizes[ch];
      const colors = THEME.blocks[t.colors[colorIndex % t.colors.length]];
      const letter = new LogoLetter(ch, colors, this.ref, size);
      letter.position.set(x + size.width / 2, 0);
      letter.rotation = (colorIndex % 2 === 0 ? -1 : 1) * t.tilt;
      this.label.addChild(letter);
      x += size.width + title.letterGap;
      colorIndex++;
    }
    this.labelW = x - title.letterGap;
    this.label.pivot.set(this.labelW / 2, 0);
  }

  // 画面の大きさが変わったとき：層の形を描き直す
  layout(width, height) {
    this.size = { w: width, h: height };
    const t = THEME.transition;
    const slant = height * Math.tan((t.slantDeg * Math.PI) / 180); // 上と下の、横のずれ（px）
    this.span = width + slant;
    // 平行四辺形：上の辺は 0 〜 width + slant、下の辺は -slant 〜 width。どの高さでも画面の幅を覆う
    // 右の辺（進む方向の端）に、少し明るい細い線
    this.layers.forEach((g, i) => {
      const color = t.layerColors[i % t.layerColors.length];
      g.clear()
        .poly([0, 0, width + slant, 0, width, height, -slant, height])
        .fill(color);
      g.moveTo(width + slant, 0).lineTo(width, height)
        .stroke({ width: t.edgeWidth, color: t.edgeColor, alpha: t.edgeAlpha });
    });
    this.view.hitArea = new PIXI.Rectangle(0, 0, width, height);
    if (this.active) {
      this.placeLayers();
      this.placeLabel(this.label.scale.x / (this.baseScale || 1));
    }
  }

  // 文字を画面の中央に、scale 倍の大きさで置く（画面の幅に収まらないときは縮める）
  placeLabel(scale) {
    const t = THEME.transition;
    const { w, h } = this.size;
    this.baseScale = Math.min(t.textScale, (w * t.maxWidth) / Math.max(1, this.labelW));
    this.label.scale.set(this.baseScale * scale);
    this.label.y = h / 2;
  }

  // 各層の位置を、今の段階と経過時間から決める
  placeLayers() {
    const c = CONFIG.transition;
    const n = this.layers.length;
    const cx = this.size.w / 2;
    this.layers.forEach((g, i) => {
      if (this.state === 'enter') {
        // 奥の層（i = 0）から順に動き始める。最初は速く、最後はなめらかに止まる（ease-out）
        const p = clamp01((this.ms - i * c.staggerMs) / c.slideMs);
        const e = 1 - Math.pow(1 - p, c.enterEasePower);
        g.x = -this.span * (1 - e);
      } else if (this.state === 'exit') {
        // 手前の層（i = n - 1）から順に動き始める。最初はゆっくり、途中で一気に速く（ease-in）
        const p = clamp01((this.ms - (n - 1 - i) * c.staggerMs) / c.slideMs);
        g.x = this.span * Math.pow(p, c.exitEasePower);
      } else {
        g.x = 0;
      }
    });
    // 文字は、いちばん手前の層と一緒に動く
    this.label.x = cx + this.layers[n - 1].x;
  }

  // 入ってくるのと抜けるのにかかる時間（最後の層が動き終わるまで）
  get slideTotalMs() {
    const c = CONFIG.transition;
    return (this.layers.length - 1) * c.staggerMs + c.slideMs;
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    if (!this.active) return;
    const c = CONFIG.transition;
    this.ms += dtMs;

    if (this.state === 'enter') {
      // いちばん奥の層が画面を覆い終わったら、その下に次の画面を用意する
      if (!this.covered && this.ms >= c.slideMs) {
        this.covered = true;
        if (this.onCover) this.onCover();
        this.onCover = null;
      }
      if (this.ms >= this.slideTotalMs) {
        // 3枚目が覆い終わった：文字を出す
        this.next('pop', this.slideTotalMs);
        this.label.visible = true;
        this.placeLabel(c.popScaleFrom);
      }
    }
    if (this.state === 'pop') {
      // 少し大きい状態から縮み、ほんの少し行きすぎて、ポンと止まる（ease-out back）
      const p = clamp01(this.ms / c.popMs);
      const k = 1 + (c.popOvershoot + 1) * Math.pow(p - 1, 3) + c.popOvershoot * Math.pow(p - 1, 2);
      this.placeLabel(c.popScaleFrom + (1 - c.popScaleFrom) * k);
      if (p >= 1) this.next('hold', c.popMs);
    }
    if (this.state === 'hold' && this.ms >= c.holdMs) this.next('exit', c.holdMs);
    if (this.state === 'exit' && this.ms >= this.slideTotalMs) {
      this.state = 'idle';
      this.view.visible = false;
      const done = this.onDone;
      this.onDone = null;
      if (done) done();
      return;
    }
    this.placeLayers();
  }

  // 次の段階へ。前の段階で余った時間は持ち越す
  next(state, usedMs) {
    this.ms = Math.max(0, this.ms - usedMs);
    this.state = state;
  }
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
