import { CONFIG } from './config.js';
import { Trail } from './trail.js';

// ボール：選んだボールの画像（js/ballSelect.js で選ぶ）。画像は回転させない。決まった向きへ一定の速さで動き、コースの枠と障害物で跳ね返る
// 位置と速さは「コースの単位」で持ち、描くときだけ画面の px に直す
// 動きは ticker の経過時間（deltaMS）をためて、CONFIG.motion.stepMs ごとに細かく分けて進める
// （ゴールまでの時間を前もって求めるときと同じ計算なので、同じ道すじをたどる）
export class Ball {
  constructor() {
    this.view = new PIXI.Container();
    // 画像の中心をボールの中心にする。表示の直径は、当たり判定と同じ半径（CONFIG.ball.radius）から決める
    this.body = new PIXI.Sprite();
    this.body.anchor.set(0.5);
    // 軌跡（js/trail.js）は、ボールの下（後ろ）に描く
    this.trail = new Trail();
    this.view.addChild(this.trail.view, this.body);
    this.drawnRadius = null;

    this.x = 0; // 位置（コースの単位）
    this.y = 0;
    this.vx = 0; // 速さ（コースの単位/秒）
    this.vy = 0;

    // 'ready'（スタートで止まっている）、'moving'（動いている）、'goal'（ゴールした）
    this.state = 'ready';
    this.simMs = 0; // 動き始めてからの経過時間（deltaMS の合計）
    this.steps = 0; // 進めた回数
    this.glide = null; // ゴールのゲートの中心へ吸い込まれる動き
    this.overshootMs = 0;
  }

  // 選んだボールの画像にする（見た目だけ。動きと当たり判定は変わらない）
  setTexture(texture) {
    this.body.texture = texture;
    this.drawnRadius = null;
  }

  // 選んだボールの軌跡の画像にする
  setTrailTexture(texture) {
    this.trail.setTexture(texture);
  }

  // ホールのスタートに置いて止める
  place(course) {
    const b = course.startBody();
    this.x = b.x;
    this.y = b.y;
    this.vx = b.vx;
    this.vy = b.vy;
    this.state = 'ready';
    this.simMs = 0;
    this.steps = 0;
    this.glide = null;
    this.trail.reset();
  }

  // 動き始める
  launch() {
    if (this.state === 'ready') this.state = 'moving';
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  // ゴールに着いたフレームで true を返す。onHit(o) は障害物に当たったときに呼ぶ
  update(dtMs, course, onHit) {
    this.trail.update(dtMs);
    if (this.state === 'goal') {
      this.moveGlide(dtMs);
      return false;
    }
    if (this.state !== 'moving') return false;
    const { stepMs } = CONFIG.motion;
    this.simMs += dtMs;
    // 1フレームの移動を stepMs ごとに分け、そのたびに当たり判定をする
    while ((this.steps + 1) * stepMs <= this.simMs) {
      this.steps += 1;
      course.step(this, stepMs / 1000, onHit);
      this.trail.record(this.x, this.y); // 残像を置くために位置を渡す（見た目だけ）
      if (course.isInGoal(this.x, this.y)) {
        // このフレームの中で、ゴールに着いたあとに過ぎた時間（ミリ秒）
        this.overshootMs = this.simMs - this.steps * stepMs;
        this.state = 'goal';
        this.glide = { fromX: this.x, fromY: this.y, toX: course.goal.x, toY: course.goal.y, ms: 0 };
        this.trail.stop(); // ゴールしたら、新しい残像は置かない（置いたものは消えるまで残す）
        return true;
      }
    }
    return false;
  }

  // ゴールしたあと、ゲートの中心へなめらかに吸い込まれる（見た目だけ）
  moveGlide(dtMs) {
    if (!this.glide) return;
    const g = this.glide;
    g.ms += dtMs;
    const t = Math.min(1, g.ms / CONFIG.course.goalGlideMs);
    const ease = t * t * (3 - 2 * t);
    this.x = g.fromX + (g.toX - g.fromX) * ease;
    this.y = g.fromY + (g.toY - g.fromY) * ease;
    if (t >= 1) this.glide = null;
  }

  // 画面に描く
  draw(course) {
    const r = CONFIG.ball.radius * course.scale;
    if (r !== this.drawnRadius) {
      this.drawnRadius = r;
      this.body.width = r * 2;
      this.body.height = r * 2;
    }
    const p = course.toScreen(this.x, this.y);
    this.body.position.set(p.x, p.y);
    this.trail.draw((x, y) => course.toScreen(x, y), course.scale);
  }
}
