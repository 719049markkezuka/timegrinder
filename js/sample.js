import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { P, INK, snap, dotBox, dotFrame, dotCircle } from './pixel.js';

// 速さの見本：障害物のない横長のレーン
// ボールが左から右へ、そのホールと同じ速さで動き、右端に着いたら左端からくり返す
// コースと同じ倍率（scale）で描くので、画面の上の速さ（1秒あたりのドット数）がコースのボールと同じになる
// レーンの目盛りは、コースのふちの目盛りと同じ間隔
export class Sample {
  constructor() {
    this.view = new PIXI.Container();
    this.frame = new PIXI.Graphics();
    this.ball = new PIXI.Graphics();
    this.caption = new PIXI.Text({
      text: '',
      style: { fontFamily: THEME.font.family, fontSize: THEME.size.info, fill: INK },
    });
    this.view.addChild(this.frame, this.ball, this.caption);
    this.speed = 0; // コースの単位/秒
    this.elapsedMs = 0;
    this.rect = null;
    this.scale = 1;
    this.drawnRadius = null;
  }

  // rect：レーンの長方形（px）、scale：コースの単位 → px
  layout(rect, scale) {
    this.rect = rect;
    this.scale = scale;
    const g = this.frame.clear();
    dotFrame(g, rect.x - P, rect.y - P, rect.w + P * 2, rect.h + P * 2, INK, 1);
    const tick = CONFIG.ruler.tickEvery;
    for (let k = 1; k * tick < CONFIG.course.width; k++) {
      const tx = rect.x + k * tick * scale;
      const len = k % 5 === 0 ? P * 4 : P * 2;
      dotBox(g, tx, rect.y, P, len, INK);
      dotBox(g, tx, rect.y + rect.h - len, P, len, INK);
    }
    this.caption.position.set(rect.x, rect.y - P * 2 - THEME.size.info);
    this.updateCaption();
    this.draw();
  }

  // ホールが変わったとき：そのホールの速さで、左端から動かし直す
  setSpeed(speed) {
    this.speed = speed;
    this.elapsedMs = 0;
    this.updateCaption();
  }

  // 画面の上の速さ（ドット/秒）
  get dotsPerSec() {
    return (this.speed * this.scale) / P;
  }

  updateCaption() {
    this.caption.text = `速さの見本：このホールのボールと同じ速さ（${Math.round(this.dotsPerSec)} ドット/秒）`;
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    this.elapsedMs += dtMs;
    this.draw();
  }

  draw() {
    if (!this.rect) return;
    const r = CONFIG.ball.radius * this.scale;
    if (r !== this.drawnRadius) {
      this.drawnRadius = r;
      dotCircle(this.ball.clear(), 0, 0, r, INK);
    }
    // 左端から右端まで（コースの単位）を、経過時間 × 速さだけ進む。右端に着いたら左端から
    const travel = CONFIG.course.width - CONFIG.ball.radius * 2;
    const x = CONFIG.ball.radius + ((this.speed * this.elapsedMs) / 1000) % travel;
    this.ball.position.set(snap(this.rect.x + x * this.scale), snap(this.rect.y + this.rect.h / 2));
  }
}
