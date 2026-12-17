import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { drawBoard, labelText, setType, typeRange, TextPlate } from './gloss.js';
import { Trail } from './trail.js';

// 速さの見本：盤面の下の小さめの盤面
// ボールが左から右へ、そのホールと同じ速さで動き、右端に着いたら左端からくり返す
// コースと同じ倍率（scale）で描くので、画面の上の速さがコースのボールと同じになる
// 目盛りは、コースの盤面のマス目と同じ間隔
export class Sample {
  constructor() {
    this.view = new PIXI.Container();
    this.frame = new PIXI.Graphics();
    this.ball = new PIXI.Sprite(); // 選んだボールの画像（コースのボールと同じ直径）
    this.ball.anchor.set(0.5);
    this.caption = labelText('Speed sample: the same speed as the ball on the course');
    this.trail = new Trail(); // 軌跡の残像（コースのボールと同じ。ボールの下に描く）
    this.captionPlate = new TextPlate([this.caption]); // 説明文の後ろの半透明の黒い板
    this.view.addChild(this.frame, this.trail.view, this.ball, this.captionPlate, this.caption);
    this.lastX = null; // 前のフレームの位置（右端から左端に戻ったことを知るため）
    this.speed = 0; // コースの単位/秒
    this.elapsedMs = 0;
    this.rect = null;
    this.scale = 1;
    this.drawnRadius = null;
  }

  // rect：レーンの長方形（px）、scale：コースの単位 → px、screenH：文字の大きさを決める画面の高さ
  layout(rect, scale, screenH = THEME.type.baseHeight) {
    this.rect = rect;
    this.scale = scale;
    const pad = THEME.board.padding;
    const g = this.frame.clear();
    drawBoard(g, rect.x - pad, rect.y - pad, rect.w + pad * 2, rect.h + pad * 2);
    // 目盛り：コースのマス目と同じ間隔で、上と下のふちから短い線
    const cell = CONFIG.course.cell * scale;
    const len = Math.min(10, rect.h * 0.22);
    for (let x = rect.x + cell; x < rect.x + rect.w - 0.5; x += cell) {
      g.moveTo(x, rect.y).lineTo(x, rect.y + len);
      g.moveTo(x, rect.y + rect.h - len).lineTo(x, rect.y + rect.h);
    }
    g.stroke({ width: 2, color: THEME.sample.tick });
    setType(this.caption, null, 'label', screenH, rect.w + pad * 2);
    this.caption.position.set(rect.x - pad, rect.y - pad - typeRange('label', screenH).max - 8);
    this.captionPlate.fit();
    this.draw();
  }

  // 選んだボールの画像にする
  setTexture(texture) {
    this.ball.texture = texture;
    this.drawnRadius = null;
    this.draw();
  }

  // 選んだボールの軌跡の画像にする
  setTrailTexture(texture) {
    this.trail.setTexture(texture);
  }

  // ホールが変わったとき：そのホールの速さで、左端から動かし直す
  setSpeed(speed) {
    this.speed = speed;
    this.elapsedMs = 0;
    this.trail.reset();
    this.lastX = null;
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    this.elapsedMs += dtMs;
    this.trail.update(dtMs);
    this.draw();
  }

  draw() {
    if (!this.rect) return;
    const r = CONFIG.ball.radius * this.scale;
    if (r !== this.drawnRadius) {
      this.drawnRadius = r;
      this.ball.width = r * 2;
      this.ball.height = r * 2;
    }
    // 左端から右端まで（コースの単位）を、経過時間 × 速さだけ進む。右端に着いたら左端から
    const travel = CONFIG.course.width - CONFIG.ball.radius * 2;
    const x = CONFIG.ball.radius + ((this.speed * this.elapsedMs) / 1000) % travel;
    this.ball.position.set(this.rect.x + x * this.scale, this.rect.y + this.rect.h / 2);

    // 軌跡：右端から左端に戻ったら、道すじをいったん切る（右端に置いた残像は、その場で消えていく）
    // 位置はレーンの左端からのコースの単位
    if (this.lastX !== null && x < this.lastX) this.trail.cut();
    this.lastX = x;
    this.trail.record(x, 0);
    const cy = this.rect.y + this.rect.h / 2;
    this.trail.draw((px, py) => ({ x: this.rect.x + px * this.scale, y: cy + py * this.scale }), this.scale);
  }
}
