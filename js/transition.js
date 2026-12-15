import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { drawVerticalGradient } from './gloss.js';
import { LogoLetter, measureLetter } from './startScreen.js';

// ホールが切り替わるときの演出（「HOLE 3」や「RESULT」）
// 1. 画面全体を青い背景の別画面に切り替え、中央にロゴと同じカラフルでぷっくりした文字を大きく出す
//    文字は少し大きい状態から縮んで、ポンと止まる
// 2. そのまましばらく見せる
// 3. 青い画面と文字が、ひとかたまりのまま左から右へスライドして画面の外へ抜け、その下から次の画面が現れる
//    （最初はゆっくり、途中で速く、最後はなめらかに止まる）
// 時間はすべて ticker の経過時間（deltaMS）で数える。長さと動き方は config.js、色と大きさは theme.js
export class Transition {
  constructor(renderer) {
    this.renderer = renderer;
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.background = new PIXI.Graphics();
    this.label = new PIXI.Container(); // 文字の全体（ここを縮める）
    this.view.addChild(this.background, this.label);
    // 演出の間は、下の画面のボタンにクリックが届かないように、画面全体でクリックを受け止める
    this.view.eventMode = 'static';
    this.ref = measureLetter(renderer, 'E'); // 文字の上と下は「E」でそろえる（ロゴと同じ）
    this.sizes = {}; // 文字ごとの、色のついている範囲（一度測ったら使い回す）
    this.size = { w: 0, h: 0 };
    this.state = 'idle'; // 'pop'（縮んで止まる）→ 'hold'（見せる）→ 'slide'（抜けていく）→ 'idle'
    this.onDone = null;
  }

  // 演出の最中か（この間はキー入力やクリックを受け付けない）
  get active() {
    return this.state !== 'idle';
  }

  // 演出を始める。text：「HOLE 3」や「RESULT」
  // onCover()：青い画面で覆った直後に呼ぶ（この下に次の画面を用意する）
  // onDone()：スライドが終わって、次の画面がすべて見えたときに呼ぶ
  play(text, { onCover = null, onDone = null } = {}) {
    this.buildLabel(text);
    this.onDone = onDone;
    this.state = 'pop';
    this.ms = 0;
    this.view.x = 0;
    this.view.visible = true;
    this.placeLabel(CONFIG.transition.popScaleFrom);
    if (onCover) onCover();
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

  // 画面の大きさが変わったとき
  layout(width, height) {
    this.size = { w: width, h: height };
    const t = THEME.transition;
    drawVerticalGradient(this.background, width, height, t.top, t.bottom);
    this.view.hitArea = new PIXI.Rectangle(0, 0, width, height);
    if (this.active) this.placeLabel(this.label.scale.x / (this.baseScale || 1));
  }

  // 文字を画面の中央に、scale 倍の大きさで置く（画面の幅に収まらないときは縮める）
  placeLabel(scale) {
    const t = THEME.transition;
    const { w, h } = this.size;
    this.baseScale = Math.min(t.textScale, (w * t.maxWidth) / Math.max(1, this.labelW));
    this.label.scale.set(this.baseScale * scale);
    this.label.position.set(w / 2, h / 2);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    if (!this.active) return;
    const c = CONFIG.transition;
    this.ms += dtMs;

    if (this.state === 'pop') {
      // 少し大きい状態から縮み、ほんの少し行きすぎて、ポンと止まる（ease-out back）
      const p = Math.min(1, this.ms / c.popMs);
      const k = 1 + (c.popOvershoot + 1) * Math.pow(p - 1, 3) + c.popOvershoot * Math.pow(p - 1, 2);
      this.placeLabel(c.popScaleFrom + (1 - c.popScaleFrom) * k);
      if (p >= 1) this.next('hold');
    }
    if (this.state === 'hold' && this.ms >= c.holdMs) this.next('slide');
    if (this.state === 'slide') {
      // 左から右へ、画面の外まで。最初はゆっくり、途中で速く、最後はなめらかに（ease-in-out）
      const p = Math.min(1, this.ms / c.slideMs);
      const n = c.slideEasePower;
      const e = p < 0.5 ? Math.pow(2 * p, n) / 2 : 1 - Math.pow(2 * (1 - p), n) / 2;
      this.view.x = this.size.w * e;
      if (p >= 1) {
        this.state = 'idle';
        this.view.visible = false;
        this.view.x = 0;
        const done = this.onDone;
        this.onDone = null;
        if (done) done();
      }
    }
  }

  // 次の段階へ。前の段階で余った時間は持ち越す
  next(state) {
    const c = CONFIG.transition;
    const used = state === 'hold' ? c.popMs : c.holdMs;
    this.ms = Math.max(0, this.ms - used);
    this.state = state;
  }
}
