import { CONFIG } from './config.js';
import { stageAt } from './charge.js';
import { THEME } from './theme.js';
import { P, INK, PAPER, snap, dotCircle } from './pixel.js';

// ボール：白黒のドット絵。操作の状態の切り替えと、動き（摩擦、跳ね返り、ゴール）もここ
// 時間は performance.now() と ticker の deltaMS から計算し、フレーム数では数えない
export class Ball {
  constructor() {
    this.view = new PIXI.Container();
    this.body = new PIXI.Graphics();
    this.view.addChild(this.body);
    this.centerX = 0;
    this.centerY = 0;

    this.vx = 0; // 速さ（px/秒）
    this.vy = 0;

    // 操作の状態：'idle'（待機）、'charging'（チャージ）、'aiming'（狙う）、'flying'（飛んでいる）
    // 'goal' はゴールしたあと（R キーでやり直すまで操作できない）
    this.state = 'idle';
    this.homeX = 0; // スタートの位置（スタートの台の上）
    this.homeY = 0;
    this.glide = null; // ゴールのゲートへ吸い込まれる動き

    this.stageIndex = 0;
    this.flashStartTime = null; // 段階が上がった瞬間（白黒を反転させる）
    this.look = null; // 今の描き方（変わったときだけ描き直す）
    this.draw('solid');
  }

  // 当たり判定は細かい位置のまま。表示だけ格子にそろえ、ドット単位でカクッと動かす
  setCenter(x, y) {
    this.centerX = x;
    this.centerY = y;
    this.view.position.set(snap(x), snap(y));
  }

  get isMoving() {
    return this.vx !== 0 || this.vy !== 0;
  }

  // ---- 状態の切り替え ----

  // 待機 → チャージ：スペースキーを押した
  startCharge(now, charge) {
    if (this.state !== 'idle') return false;
    charge.start(now);
    this.state = 'charging';
    return true;
  }

  // チャージ → 狙う：スペースキーを離した。光の距離をその値で確定する
  // 狙っている間はチャージを止めているので、時間はエネルギーに足されない
  confirmCharge(now, charge) {
    if (this.state !== 'charging') return false;
    charge.stop(now);
    this.state = 'aiming';
    return true;
  }

  // 狙う → 飛んでいる：クリックした。確定した光の距離で弾く
  fire(angle, charge) {
    if (this.state !== 'aiming') return false;
    this.launch(angle, charge.distanceKm);
    this.state = this.isMoving ? 'flying' : 'idle';
    return true;
  }

  // 狙う → 待機：Esc。ためた光を取り消す
  cancel(charge) {
    if (this.state !== 'aiming') return false;
    charge.reset();
    this.state = 'idle';
    return true;
  }

  // 演出に渡す状態
  get effectMode() {
    if (this.state === 'charging' || this.state === 'aiming') return this.state;
    return 'off';
  }

  // 光の距離（km）を縮尺で速さ（px/秒）に変える。上限あり
  static speedFor(distanceKm) {
    const { scaleDenominator, maxSpeed } = CONFIG.shot;
    return Math.min(maxSpeed, distanceKm / scaleDenominator);
  }

  // angle（ラジアン）の方向へ、光の距離に比例した速さで弾く
  launch(angle, distanceKm) {
    const speed = Ball.speedFor(distanceKm);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    if (speed < CONFIG.shot.stopSpeed) this.stop();
  }

  stop() {
    this.vx = 0;
    this.vy = 0;
  }

  // スタートの位置（チャージ装置の上）
  setHome(x, y) {
    this.homeX = x;
    this.homeY = y;
  }

  // やり直し：スタートの位置に戻して待機にする
  reset() {
    this.stop();
    this.state = 'idle';
    this.glide = null;
    this.setCenter(this.homeX, this.homeY);
  }

  // 飛んでいる間の動き。dtMs は ticker.deltaMS、now は performance.now()
  // 摩擦で少しずつ減速し、窓の端（bounds）と障害物（course）で跳ね返る
  move(dtMs, bounds, course, now) {
    if (this.state === 'goal') {
      this.moveGlide(dtMs);
      return;
    }
    if (this.state !== 'flying') return;
    const { frictionPerSec, stopSpeed, bounce, maxStepPx } = CONFIG.shot;
    const r = CONFIG.ball.radius;
    const { left, top, right, bottom } = bounds;

    // 速いボールがすり抜けないよう、1回に進む距離が maxStepPx 以下になるまで細かく分ける
    const seconds = dtMs / 1000;
    const travel = Math.hypot(this.vx, this.vy) * seconds;
    const steps = Math.min(2000, Math.max(1, Math.ceil(dtMs / 16), Math.ceil(travel / maxStepPx)));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      const keep = Math.exp(-frictionPerSec * dt);
      this.vx *= keep;
      this.vy *= keep;
      let x = this.centerX + this.vx * dt;
      let y = this.centerY + this.vy * dt;

      // 窓の枠で跳ね返る
      if (x < left + r) { x = left + r; this.vx = Math.abs(this.vx) * bounce; }
      if (x > right - r) { x = right - r; this.vx = -Math.abs(this.vx) * bounce; }
      if (y < top + r) { y = top + r; this.vy = Math.abs(this.vy) * bounce; }
      if (y > bottom - r) { y = bottom - r; this.vy = -Math.abs(this.vy) * bounce; }
      this.setCenter(x, y);

      // 障害物で跳ね返る
      if (course) course.collide(this, now);

      // ゲートに入ったらゴール
      if (course && course.isInGoal(this.centerX, this.centerY)) {
        this.stop();
        this.state = 'goal';
        this.glide = {
          from: { x: this.centerX, y: this.centerY },
          to: { x: course.goal.x, y: course.goal.y },
          ms: 0,
        };
        return;
      }

      // 止まったら、その場所で待機（次のショットはここから打つ）
      if (Math.hypot(this.vx, this.vy) < stopSpeed) {
        this.stop();
        this.state = 'idle';
        return;
      }
    }
  }

  // ゴールしたあと、実際の経過時間でなめらかにゲートの中心へ吸い込まれる
  moveGlide(dtMs) {
    if (!this.glide) return;
    const g = this.glide;
    g.ms += dtMs;
    const t = Math.min(1, g.ms / CONFIG.course.goalGlideMs);
    const ease = t * t * (3 - 2 * t);
    this.setCenter(g.from.x + (g.to.x - g.from.x) * ease, g.from.y + (g.to.y - g.from.y) * ease);
    if (t >= 1) this.glide = null;
  }

  // 画面の大きさが変わったとき、窓（bounds）からはみ出さないように中へ戻す
  keepInside(bounds) {
    const r = CONFIG.ball.radius;
    const { left, top, right, bottom } = bounds;
    this.setCenter(
      Math.min(Math.max(this.centerX, left + r), Math.max(left + r, right - r)),
      Math.min(Math.max(this.centerY, top + r), Math.max(top + r, bottom - r)),
    );
  }

  // 光が進んだ距離から段階を求める
  static stageFor(distanceKm) {
    return stageAt(distanceKm).index;
  }

  // 毎フレーム呼ぶ。now は performance.now()
  update(now, charge) {
    // 段階が上がった瞬間を覚える（段階の切り替えは charge.js の光の距離で決まる）
    const { index } = stageAt(charge.distanceKm);
    if (index > this.stageIndex) this.flashStartTime = now;
    this.stageIndex = index;

    const flashing = this.flashStartTime !== null && now - this.flashStartTime < CONFIG.stageFlash.durationMs;
    if (!flashing) this.flashStartTime = null;

    // チャージ中は、ぬりつぶしとふちだけを交互に点滅させる。チャージが進むほど速く
    let look = 'solid';
    if (flashing) {
      look = 'invert';
    } else if (charge.isCharging) {
      const { slow, fast } = THEME.ball.blinkMs;
      const progress = Math.min(1, charge.distanceKm / CONFIG.shake.fullAtKm);
      const period = slow + (fast - slow) * progress;
      const t = (now - charge.startTime) % period;
      look = t < period / 2 ? 'solid' : 'ring';
    }
    this.draw(look);
    this.updateShake(charge);
  }

  // ボールを描く：'solid'（黒）、'ring'（ふちだけ）、'invert'（白と黒を反転）
  draw(look) {
    if (look === this.look) return;
    this.look = look;
    const r = CONFIG.ball.radius;
    const g = this.body.clear();
    if (look === 'solid') {
      dotCircle(g, 0, 0, r, INK);
    } else if (look === 'ring') {
      dotCircle(g, 0, 0, r, INK, { mode: 'ring', thickness: 1 });
    } else {
      // 反転：ひとまわり大きい黒い円の中に、白い円
      dotCircle(g, 0, 0, r + P * 2, INK);
      dotCircle(g, 0, 0, r - P, PAPER);
    }
  }

  // チャージが進むほど大きく震える。震えもドット単位。離したら止める
  updateShake(charge) {
    if (!charge.isCharging) {
      this.body.position.set(0, 0);
      return;
    }
    const progress = Math.min(1, charge.distanceKm / CONFIG.shake.fullAtKm);
    const amount = Math.round(THEME.ball.shakeDots * progress + 0.4);
    const pick = () => (Math.floor(Math.random() * (amount * 2 + 1)) - amount) * P;
    this.body.position.set(pick(), pick());
  }
}
