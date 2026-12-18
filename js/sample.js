import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { typeText, setType, typeRange } from './gloss.js';
import { Trail } from './trail.js';

// 速さの見本：盤面の下の、速さの見本の枠の画像（config.js の ui.gauge）
// ボールが枠の中央のガラスの管の中を、左端から右端へ、そのホールと同じ速さで動き、右端に着いたら左端からくり返す
// 画面の上の速さ（1秒あたりの px）は、コースのボールと同じ（コースの単位/秒 × コースと同じ倍率 scale）。管の長さには関係しない
// 管の上下の 0〜100 の目盛りは、画像に印刷された飾り
export class Sample {
  constructor() {
    this.view = new PIXI.Container();
    this.frame = new PIXI.Sprite(PIXI.Assets.get(CONFIG.ui.gauge.image)); // 枠の画像
    this.ball = new PIXI.Sprite(); // 選んだボールの画像（コースのボールと同じ直径）
    this.ball.anchor.set(0.5);
    this.caption = typeText('label', 'Speed sample: the same speed as the ball on the course');
    this.trail = new Trail(); // 軌跡の残像（コースのボールと同じ。ボールの下に描く）
    this.view.addChild(this.frame, this.trail.view, this.ball, this.caption);
    this.lastX = null; // 前のフレームの位置（右端から左端に戻ったことを知るため）
    this.speed = 0; // コースの単位/秒
    this.elapsedMs = 0;
    this.rect = null;
    this.scale = 1;
    this.drawnRadius = null;
  }

  // rect：見本の範囲（px）、scale：コースの単位 → px、screenH：文字の大きさを決める画面の高さ
  // 枠の画像は rect の高さに合わせて縮め（幅に収まらないときは幅に合わせ）、横の真ん中に置く
  layout(rect, scale, screenH = THEME.type.baseHeight) {
    this.rect = rect;
    this.scale = scale;
    const tex = this.frame.texture;
    const tube = CONFIG.ui.gauge.tube;
    const s = Math.min(rect.h / tex.height, rect.w / tex.width);
    const fx = rect.x + (rect.w - tex.width * s) / 2;
    const fy = rect.y + (rect.h - tex.height * s) / 2;
    this.frame.scale.set(s);
    this.frame.position.set(fx, fy);
    // 管：ボールはこの左端から右端まで、上下の中央の高さを動く
    this.tube = { x: fx + tube.left * s, w: (tube.right - tube.left) * s, cy: fy + ((tube.top + tube.bottom) / 2) * s };
    setType(this.caption, null, 'label', screenH, rect.w);
    this.caption.position.set(fx, fy - typeRange('label', screenH).max - 4);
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
    // 管の左端から右端まで（px）を、経過時間 × 速さ（px/秒 ＝ コースの単位/秒 × scale）だけ進む。右端に着いたら左端から
    const { x: tx, w: tw, cy } = this.tube;
    const px = ((this.speed * this.scale * this.elapsedMs) / 1000) % Math.max(1, tw);
    this.ball.position.set(tx + px, cy);

    // 軌跡：右端から左端に戻ったら、道すじをいったん切る（右端に置いた残像は、その場で消えていく）
    // 位置は管の左端からのコースの単位
    const x = px / this.scale;
    if (this.lastX !== null && x < this.lastX) this.trail.cut();
    this.lastX = x;
    this.trail.record(x, 0);
    this.trail.draw((ux, uy) => ({ x: tx + ux * this.scale, y: cy + uy * this.scale }), this.scale);
  }
}
