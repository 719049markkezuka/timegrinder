import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { drawBar, bitmapText, labelText, setType, TextPlate } from './gloss.js';

// 答え合わせの2本のバー（盤面の下の帯の中に出す）
// - 予想のバー（水色）：予想した秒数の分だけ伸びて止まる
// - 実際のバー（赤）：ボールが動いている間伸び、ゴールした瞬間に止まる
// 2本は同じ時間の目盛り（同じ1秒が同じ長さ）。伸び方は ticker の経過時間（deltaMS）で計算する
export class Bars {
  constructor() {
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.g = new PIXI.Graphics();
    this.axisLabels = new PIXI.Container();
    const t = THEME.bars;
    // 左のラベルは Web フォント、右の秒数はビットマップフォント
    this.predName = labelText('Guess', { anchorY: 0.5 });
    this.actualName = labelText('Actual', { anchorY: 0.5 });
    this.predValue = bitmapText('', { anchorX: 1, anchorY: 0.5 });
    this.actualValue = bitmapText('', { anchorX: 1, anchorY: 0.5 });
    this.screenH = THEME.type.baseHeight;
    // 左のラベルと右の秒数の後ろに敷く、半透明の黒い板
    this.namePlate = new TextPlate([this.predName, this.actualName]);
    this.valuePlate = new TextPlate([this.predValue, this.actualValue]);
    this.view.addChild(this.g, this.axisLabels, this.namePlate, this.valuePlate, this.predName, this.actualName, this.predValue, this.actualValue);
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
    this.x0 = rect.x + t.nameWidth;
    this.x1 = rect.x + rect.w - t.valueWidth;
    this.row1 = rect.y;
    this.row2 = rect.y + t.height + t.gap;
    this.axisY = this.row2 + t.height + 4;
    this.predName.position.set(rect.x, this.row1 + t.height / 2);
    this.actualName.position.set(rect.x, this.row2 + t.height / 2);
    this.predValue.position.set(rect.x + rect.w, this.row1 + t.height / 2);
    this.actualValue.position.set(rect.x + rect.w, this.row2 + t.height / 2);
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
      const t = labelText(`${s}`, { anchorX: 0.5 });
      setType(t, null, 'label', this.screenH);
      t.position.set(this.x0 + s * per, this.axisY + 5);
      this.axisLabels.addChild(t);
    }
  }

  draw() {
    const t = THEME.bars;
    const g = this.g.clear();
    const per = this.pxPerSec;
    const w = this.x1 - this.x0;
    const elapsedSec = this.elapsedMs / 1000;

    // 溝
    g.roundRect(this.x0, this.row1, w, t.height, t.radius).fill(t.track);
    g.roundRect(this.x0, this.row2, w, t.height, t.radius).fill(t.track);

    // 予想のバー（水色）と、実際のバー（赤）
    const predSec = Math.min(elapsedSec, this.predicted);
    const actualSec = this.actual ?? elapsedSec;
    if (predSec > 0) drawBar(g, this.x0, this.row1, predSec * per, t.height, t.predicted);
    if (actualSec > 0) drawBar(g, this.x0, this.row2, actualSec * per, t.height, t.actual);

    // 1秒ごとの目盛り
    for (let s = 0; s <= this.maxSec; s += 1) {
      g.moveTo(this.x0 + s * per, this.axisY).lineTo(this.x0 + s * per, this.axisY + 5);
    }
    g.stroke({ width: 2, color: t.tick });

    // 右の数字（秒）：伸びている間は今の秒数、止まったらその秒数
    setType(this.predValue, predSec.toFixed(2), 'subheading', this.screenH, t.valueWidth - 8);
    setType(this.actualValue, actualSec.toFixed(2), 'subheading', this.screenH, t.valueWidth - 8);
    this.namePlate.fit();
    this.valuePlate.fit();
  }
}
