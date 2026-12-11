import { CONFIG } from './config.js';
import { stageAt } from './charge.js';

// 2つの色を t（0〜1）の割合で混ぜる
export function mixColor(a, b, t) {
  const ch = (c, shift) => (c >> shift) & 0xff;
  const m = (shift) => Math.round(ch(a, shift) + (ch(b, shift) - ch(a, shift)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

// 段階と段階の中の割合から、今の色を求める（淡い色 → 濃い色）
export function stageColor(index, progress) {
  const stage = CONFIG.chargeStages[index];
  return mixColor(stage.lightColor, stage.deepColor, progress);
}

// 中心が白く、外側ほど color になる放射状グラデーションを、重ねた円で描く
// alphaAt(t) で外側ほど薄くすることもできる（t は 0 = 中心、1 = 外側）
export function drawRadialGradient(g, radius, color, alphaAt = () => 1) {
  const { rings, whiteCore } = CONFIG.gradient;
  g.clear();
  for (let i = rings; i >= 1; i--) {
    const t = i / rings;
    const toColor = Math.max(0, (t - whiteCore) / (1 - whiteCore));
    g.circle(0, 0, radius * t).fill({ color: mixColor(0xffffff, color, toColor), alpha: alphaAt(t) });
  }
}

// ボールの表示とチャージ演出
// 時間は performance.now() と charge.js の値から計算し、フレーム数では数えない
export class Ball {
  constructor() {
    this.view = new PIXI.Container();
    this.centerX = 0;
    this.centerY = 0;

    // 段階が上がった瞬間の光の輪（ボールの後ろ）
    this.glow = new PIXI.Graphics()
      .circle(0, 0, CONFIG.ball.radius * CONFIG.stageFlash.glowRadiusScale)
      .fill(0xffffff);
    this.glow.alpha = 0;
    this.view.addChild(this.glow);

    // ボール本体（中心が白く、外側ほど段階の色の放射状グラデーション）
    this.body = new PIXI.Graphics();
    this.view.addChild(this.body);

    // まわりを回る光の粒
    this.particles = new PIXI.Container();
    for (let i = 0; i < CONFIG.particles.count; i++) {
      const p = new PIXI.Graphics()
        .circle(0, 0, CONFIG.particles.radius)
        .fill(CONFIG.particles.color);
      this.particles.addChild(p);
    }
    this.particles.visible = false;
    this.view.addChild(this.particles);

    this.vx = 0; // 速さ（px/秒）
    this.vy = 0;

    // 操作の状態：'idle'（待機）、'charging'（チャージ）、'aiming'（狙う）、'flying'（飛んでいる）
    // 'goal' はゴールしたあと（R キーでやり直すまで操作できない）
    this.state = 'idle';
    this.homeX = 0; // スタートの位置（チャージ装置の上）
    this.homeY = 0;
    this.glide = null; // ゴールのゲートへ吸い込まれる動き

    this.stageIndex = 0;
    this.color = stageColor(0, 0); // 今の色（段階の中の濃さを含む）
    this.flashStartTime = null;
    this.setColor(this.color);
  }

  setCenter(x, y) {
    this.centerX = x;
    this.centerY = y;
    this.view.position.set(x, y);
  }

  setColor(color) {
    this.color = color;
    drawRadialGradient(this.body, CONFIG.ball.radius, color);
    this.glow.tint = color;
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
    this.updateStage(now, charge.distanceKm);
    this.updateShake(charge);
    this.updateParticles(now, charge);
    this.updateFlash(now);
  }

  // 段階が上がった瞬間は、次の段階の淡い色から始まる
  updateStage(now, distanceKm) {
    const { index, progress } = stageAt(distanceKm);
    if (index > this.stageIndex) this.flashStartTime = now; // 上がった瞬間だけ光る
    this.stageIndex = index;
    const color = stageColor(index, progress);
    if (color !== this.color) this.setColor(color);
  }

  // チャージが進むほど大きく震える。離したら止める
  updateShake(charge) {
    const body = this.body;
    if (!charge.isCharging) {
      body.position.set(0, 0);
      return;
    }
    const { minPx, maxPx, fullAtKm } = CONFIG.shake;
    const progress = Math.min(1, charge.distanceKm / fullAtKm);
    const amount = minPx + (maxPx - minPx) * progress;
    body.position.set(
      (Math.random() * 2 - 1) * amount,
      (Math.random() * 2 - 1) * amount,
    );
  }

  // 押し始めてからの実際の時間で、粒の角度を決める。離したら消す
  updateParticles(now, charge) {
    this.particles.visible = charge.isCharging;
    if (!charge.isCharging) return;

    const { count, orbitRadius, revolutionsPerSec } = CONFIG.particles;
    const seconds = (now - charge.startTime) / 1000;
    const baseAngle = seconds * revolutionsPerSec * Math.PI * 2;
    this.particles.children.forEach((p, i) => {
      const angle = baseAngle + (i / count) * Math.PI * 2;
      p.position.set(Math.cos(angle) * orbitRadius, Math.sin(angle) * orbitRadius);
    });
  }

  // 段階が上がった瞬間から、実際の経過時間で光を弱めていく
  updateFlash(now) {
    const { durationMs, scale, glowAlpha } = CONFIG.stageFlash;
    let t = 1; // 0 = 光り始め、1 = 光り終わり
    if (this.flashStartTime !== null) {
      t = Math.min(1, (now - this.flashStartTime) / durationMs);
      if (t >= 1) this.flashStartTime = null;
    }
    const strength = 1 - t;
    this.body.scale.set(1 + (scale - 1) * strength);
    this.glow.alpha = glowAlpha * strength;
  }
}
