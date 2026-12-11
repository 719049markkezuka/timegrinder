import { CONFIG } from './config.js';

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

    // ボール本体（白で描き、tint で色を変える）
    this.body = new PIXI.Graphics()
      .circle(0, 0, CONFIG.ball.radius)
      .fill(0xffffff);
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

    this.stageIndex = 0;
    this.flashStartTime = null;
    this.setColor(CONFIG.chargeStages[0].color);
  }

  setCenter(x, y) {
    this.centerX = x;
    this.centerY = y;
    this.view.position.set(x, y);
  }

  setColor(color) {
    this.body.tint = color;
    this.glow.tint = color;
  }

  // 光が進んだ距離から段階を求める
  static stageFor(distanceKm) {
    let index = 0;
    CONFIG.chargeStages.forEach((stage, i) => {
      if (distanceKm >= stage.distanceKm) index = i;
    });
    return index;
  }

  // 毎フレーム呼ぶ。now は performance.now()
  update(now, charge) {
    this.updateStage(now, charge.distanceKm);
    this.updateShake(charge);
    this.updateParticles(now, charge);
    this.updateFlash(now);
  }

  updateStage(now, distanceKm) {
    const index = Ball.stageFor(distanceKm);
    if (index === this.stageIndex) return;
    if (index > this.stageIndex) this.flashStartTime = now; // 上がった瞬間だけ光る
    this.stageIndex = index;
    this.setColor(CONFIG.chargeStages[index].color);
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
