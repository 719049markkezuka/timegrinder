import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { P, INK, snap, dotBox, dotFrame } from './pixel.js';

// 答え合わせの2本のバー（コースの上の帯に出す）
// - 予想のバー：予想した秒数の分だけ伸びて止まる（ふちとななめの縞）
// - 実際のバー：ボールが動いている間伸び、ゴールした瞬間に止まる（ぬりつぶし）
// 2本は同じ時間の目盛り（同じ1秒が同じ長さ）。伸び方は ticker の経過時間（deltaMS）で計算する
function label(value, anchorX = 0, anchorY = 0) {
  const t = new PIXI.Text({ text: value, style: { fontFamily: THEME.font.family, fontSize: THEME.size.info, fill: INK } });
  t.anchor.set(anchorX, anchorY);
  return t;
}

export class Bars {
  constructor() {
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.g = new PIXI.Graphics();
    this.axisLabels = new PIXI.Container();
    this.predName = label('予想', 0, 0.5);
    this.actualName = label('実際', 0, 0.5);
    this.predValue = label('', 1, 0.5);
    this.actualValue = label('', 1, 0.5);
    this.view.addChild(this.g, this.axisLabels, this.predName, this.actualName, this.predValue, this.actualValue);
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

  // rect：コースの上の帯（px）
  layout(rect) {
    this.rect = rect;
    const b = THEME.bars;
    this.x0 = rect.x + b.nameDots * P;
    this.x1 = rect.x + rect.w - b.valueDots * P;
    this.row1 = rect.y + P;
    this.row2 = this.row1 + (b.heightDots + b.gapDots) * P;
    this.axisY = this.row2 + (b.heightDots + b.gapDots) * P;
    const mid = (b.heightDots * P) / 2;
    this.predName.position.set(rect.x, Math.round(this.row1 + mid));
    this.actualName.position.set(rect.x, Math.round(this.row2 + mid));
    this.predValue.position.set(rect.x + rect.w, Math.round(this.row1 + mid));
    this.actualValue.position.set(rect.x + rect.w, Math.round(this.row2 + mid));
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

  // 時間の目盛り：1秒ごとの目盛りと、間隔をあけた秒数の文字
  buildAxis() {
    this.axisLabels.removeChildren().forEach((c) => c.destroy());
    const per = this.pxPerSec;
    const every = [1, 2, 5, 10, 20].find((n) => n * per >= P * 12) ?? 50;
    for (let s = 0; s <= this.maxSec; s += every) {
      const t = label(`${s}`, 0.5, 0);
      t.position.set(Math.round(this.x0 + s * per), this.axisY + P * 3);
      this.axisLabels.addChild(t);
    }
  }

  draw() {
    const g = this.g.clear();
    const h = THEME.bars.heightDots * P;
    const per = this.pxPerSec;
    const elapsedSec = this.elapsedMs / 1000;

    // 予想のバー：ふちと、ななめの縞
    const predSec = Math.min(elapsedSec, this.predicted);
    const pw = snap(predSec * per);
    if (pw >= P) {
      dotFrame(g, this.x0, this.row1, pw, h, INK, 1);
      const ix0 = Math.round(this.x0 / P);
      const iy0 = Math.round(this.row1 / P);
      for (let iy = 1; iy < h / P - 1; iy++) {
        for (let ix = 1; ix < pw / P - 1; ix++) {
          if ((ix + iy) % 3 === 0) g.rect((ix0 + ix) * P, (iy0 + iy) * P, P, P);
        }
      }
      g.fill(INK);
    }

    // 実際のバー：ぬりつぶし
    const actualSec = this.actual ?? elapsedSec;
    const aw = snap(actualSec * per);
    if (aw >= P) dotBox(g, this.x0, this.row2, aw, h, INK);

    // 時間の軸：0秒の縦線と、1秒ごとの目盛り
    dotBox(g, this.x0 - P, this.row1, P, this.axisY - this.row1, INK);
    dotBox(g, this.x0, this.axisY, this.x1 - this.x0, P, INK);
    for (let s = 0; s <= this.maxSec; s += 1) dotBox(g, this.x0 + s * per, this.axisY, P, P * 2, INK);

    // 右の数字：伸びている間は今の秒数、止まったらその秒数
    this.predValue.text = `${predSec.toFixed(2)} 秒`;
    this.actualValue.text = `${actualSec.toFixed(2)} 秒`;
  }
}
