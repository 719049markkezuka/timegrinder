import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { typeText, setType, typeRange } from './gloss.js';

// 答え合わせの2本のバー（盤面の下の帯の中に出す）
// - 予想のバー（青、config.js の ui.bars.guess の画像）：予想した秒数の分だけ伸びて止まる
// - 実際のバー（赤、ui.bars.actual の画像）：ボールが動いている間伸び、ゴールした瞬間に止まる
// バーの画像は伸び縮みさせない。2本とも最大の長さで置いておき、左から見える範囲（マスク）を広げて「伸びる」ように見せる
// 2本は同じ時間の目盛り（同じ1秒が同じ長さ）。伸び方は ticker の経過時間（deltaMS）で計算する
export class Bars {
  constructor() {
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.g = new PIXI.Graphics(); // バーの管の暗い溝と、時間の目盛り
    const b = CONFIG.ui.bars;
    this.predBar = new PIXI.Sprite(PIXI.Assets.get(b.guess));
    this.actualBar = new PIXI.Sprite(PIXI.Assets.get(b.actual));
    this.predMask = new PIXI.Graphics();
    this.actualMask = new PIXI.Graphics();
    this.predBar.mask = this.predMask;
    this.actualBar.mask = this.actualMask;
    this.axisLabels = new PIXI.Container();
    const t = THEME.bars;
    // 左のラベル（最小ラベル）と、右の秒数（中見出し）
    this.predName = typeText('label', 'GUESS', { anchorY: 0.5 });
    this.actualName = typeText('label', 'ACTUAL', { anchorY: 0.5 });
    this.predValue = typeText('subheading', '', { anchorX: 1, anchorY: 0.5 });
    this.actualValue = typeText('subheading', '', { anchorX: 1, anchorY: 0.5 });
    this.screenH = THEME.type.baseHeight;
    this.view.addChild(this.g, this.predBar, this.actualBar, this.predMask, this.actualMask, this.axisLabels, this.predName, this.actualName, this.predValue, this.actualValue);
    this.rect = null;
    this.reset();
  }

  reset() {
    this.predicted = 0;
    this.actual = null; // ゴールしたら実際の秒数が入る
    this.elapsedMs = 0;
    this.maxSec = 1;
    this.view.visible = false;
  }

  // rect：バーを置く範囲（px）、screenH：文字の大きさを決める画面の高さ
  layout(rect, screenH = THEME.type.baseHeight) {
    this.rect = rect;
    this.screenH = screenH;
    const t = THEME.bars;
    setType(this.predName, null, 'label', screenH, t.nameWidth - 8);
    setType(this.actualName, null, 'label', screenH, t.nameWidth - 8);
    // バーの画像の大きさ：左のラベルと右の秒数のあいだに収まり、2本と目盛りが rect の高さに収まる倍率（縦横の比はそのまま）
    const tube = CONFIG.ui.bars.tube;
    const tex = this.predBar.texture;
    const axisH = typeRange('label', screenH).max + 10;
    const tubeLen = tube.right - tube.left;
    const s = Math.max(0.01, Math.min((rect.w - t.nameWidth - t.valueWidth) / tubeLen, (rect.h - axisH - t.gap) / (tex.height * 2)));
    this.barScale = s;
    this.x0 = rect.x + t.nameWidth; // 0 秒の位置（管の左端）
    this.x1 = this.x0 + tubeLen * s; // いちばん長い時間の位置（管の右端）
    this.row1 = rect.y;
    this.row2 = rect.y + tex.height * s + t.gap;
    this.tubeTop = tube.top * s;
    this.tubeH = (tube.bottom - tube.top) * s;
    this.axisY = this.row2 + tube.bottom * s + 4;
    for (const [bar, y] of [[this.predBar, this.row1], [this.actualBar, this.row2]]) {
      bar.scale.set(s);
      bar.position.set(this.x0 - tube.left * s, y);
    }
    const mid1 = this.row1 + this.tubeTop + this.tubeH / 2;
    const mid2 = this.row2 + this.tubeTop + this.tubeH / 2;
    this.predName.position.set(rect.x, mid1);
    this.actualName.position.set(rect.x, mid2);
    this.predValue.position.set(this.x1 + t.valueWidth, mid1);
    this.actualValue.position.set(this.x1 + t.valueWidth, mid2);
    if (this.view.visible) {
      this.buildAxis();
      this.draw();
    }
  }

  // 送信した瞬間に呼ぶ。predicted：予想（秒）、expected：前もって求めたゴールまでの時間（秒）
  // バーの右端は、予想と実際の長いほうより少し長い時間にする
  start(predicted, expected) {
    this.reset();
    this.predicted = predicted;
    this.maxSec = Math.max(predicted, expected, 0.1) * CONFIG.bars.headroom;
    this.view.visible = true;
    this.buildAxis();
    this.draw();
  }

  // ゴールした瞬間に呼ぶ。actual：発射からゴールまでを performance.now() で測った秒数
  stopActual(actual) {
    this.actual = actual;
    if (actual > this.maxSec) {
      this.maxSec = actual * CONFIG.bars.headroom;
      this.buildAxis();
    }
    this.draw();
  }

  // 2本とも止まったか
  get done() {
    return this.actual !== null && this.elapsedMs >= this.predicted * 1000;
  }

  update(dtMs) {
    if (!this.view.visible) return;
    this.elapsedMs += dtMs;
    this.draw();
  }

  get pxPerSec() {
    return (this.x1 - this.x0) / this.maxSec;
  }

  // 時間の目盛りの数字：間隔をあけて秒数を書く
  buildAxis() {
    this.axisLabels.removeChildren().forEach((c) => c.destroy());
    const per = this.pxPerSec;
    const every = [1, 2, 5, 10, 20].find((n) => n * per >= 36) ?? 50;
    for (let s = 0; s <= this.maxSec; s += every) {
      const t = typeText('label', `${s}`, { anchorX: 0.5 });
      setType(t, null, 'label', this.screenH);
      t.position.set(this.x0 + s * per, this.axisY + 5);
      this.axisLabels.addChild(t);
    }
  }

  // バーの画像を、管の左端から len px の所まで見せる（左の丸い端も含めて、画像の左端から見せる）
  showBar(bar, mask, rowY, len) {
    bar.visible = len > 0;
    mask.clear();
    if (len <= 0) return;
    const h = bar.texture.height * this.barScale;
    mask.rect(bar.x, rowY, this.x0 + len - bar.x, h).fill(0xffffff);
  }

  draw() {
    const t = THEME.bars;
    const g = this.g.clear();
    const per = this.pxPerSec;
    const w = this.x1 - this.x0;
    const elapsedSec = this.elapsedMs / 1000;

    // 溝：管の、まだ伸びていない部分を暗く見せる
    const r = this.tubeH / 2;
    g.roundRect(this.x0, this.row1 + this.tubeTop, w, this.tubeH, r).fill({ color: t.track, alpha: t.trackAlpha });
    g.roundRect(this.x0, this.row2 + this.tubeTop, w, this.tubeH, r).fill({ color: t.track, alpha: t.trackAlpha });

    // 予想のバー（青）と、実際のバー（赤）：画像の左から、秒数の分だけ見せる（マスク）
    const predSec = Math.min(elapsedSec, this.predicted);
    const actualSec = this.actual ?? elapsedSec;
    this.showBar(this.predBar, this.predMask, this.row1, predSec * per);
    this.showBar(this.actualBar, this.actualMask, this.row2, actualSec * per);

    // 1秒ごとの目盛り
    for (let s = 0; s <= this.maxSec; s += 1) {
      g.moveTo(this.x0 + s * per, this.axisY).lineTo(this.x0 + s * per, this.axisY + 5);
    }
    g.stroke({ width: 2, color: t.tick });

    // 右の数字（秒）：伸びている間は今の秒数、止まったらその秒数
    setType(this.predValue, predSec.toFixed(2), 'subheading', this.screenH, t.valueWidth - 8);
    setType(this.actualValue, actualSec.toFixed(2), 'subheading', this.screenH, t.valueWidth - 8);
  }
}
