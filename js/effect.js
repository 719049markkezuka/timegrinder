import { CONFIG } from './config.js';
import { mixColor, drawRadialGradient } from './ball.js';

// 光の渦に吸い込まれるチャージ演出
// 動きは ticker の経過時間（deltaMS）で計算し、フレーム数では数えない
const TAU = Math.PI * 2;

const lerp = (range, t) => range.min + (range.max - range.min) * t;
const randomIn = (range) => lerp(range, Math.random());

export class Effect {
  constructor() {
    this.view = new PIXI.Container();

    // オーラ：内側が明るく、外側ほど色が濃く薄くなる円をぼかし、加算合成で重ねる
    this.auraBaseRadius = CONFIG.vortex.aura.radius.max;
    this.auraColor = null;
    this.aura = new PIXI.Graphics();
    this.aura.filters = [new PIXI.BlurFilter({ strength: CONFIG.vortex.aura.blur })];
    this.aura.blendMode = 'add';
    this.aura.alpha = 0;
    this.view.addChild(this.aura);

    // 筋と粒：毎フレーム描き直す。加算合成で、重なるほど明るくなる
    this.lights = new PIXI.Graphics();
    this.lights.blendMode = 'add';
    this.view.addChild(this.lights);

    this.items = []; // 筋と粒
    this.streakDebt = 0; // まだ生まれていない筋の数（端数）
    this.dotDebt = 0;
    this.wasActive = false;
    this.mix = 1; // 1 = チャージ中の強さ、0 = 狙っているときの弱さ
    this.auraFadeMs = 0; // 離したあとのオーラの残り時間
    this.auraFrom = { scale: 0, alpha: 0 };
  }

  setCenter(x, y) {
    this.view.position.set(x, y);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS、color は今の段階の色
  // mode：'charging'（チャージ中）、'aiming'（狙っている）、'off'（それ以外）
  update(dtMs, mode, distanceKm, color) {
    const dt = dtMs / 1000;
    const v = CONFIG.vortex;
    const progress = Math.min(1, distanceKm / v.fullAtKm);
    const active = mode !== 'off';

    // 狙うときは、実際の経過時間でなめらかに弱める
    const target = mode === 'aiming' ? 0 : 1;
    if (!this.wasActive && active) this.mix = target;
    this.mix += (target - this.mix) * (1 - Math.exp(-dtMs / v.aiming.changeMs));
    const level = v.aiming.level + (1 - v.aiming.level) * this.mix;
    const auraLevel = v.aiming.auraLevel + (1 - v.aiming.auraLevel) * this.mix;

    // 発射やキャンセルの瞬間：渦と粒を外へはじけさせる
    if (this.wasActive && !active) this.burst();
    this.wasActive = active;

    if (active) this.spawn(dt * level, progress);
    this.move(dt, progress, level);
    this.updateAura(dtMs, active, progress, color, auraLevel);
    this.draw(color);
  }

  // 外側の円周から筋と粒を生む。チャージが進むほど多くなる
  spawn(dt, progress) {
    const v = CONFIG.vortex;
    this.streakDebt += lerp(v.streak.perSec, progress) * dt;
    this.dotDebt += lerp(v.dot.perSec, progress) * dt;
    while (this.streakDebt >= 1) {
      this.streakDebt -= 1;
      this.addItem('streak');
    }
    while (this.dotDebt >= 1) {
      this.dotDebt -= 1;
      this.addItem('dot');
    }
  }

  addItem(kind) {
    if (this.items.length >= CONFIG.vortex.maxItems) return;
    this.items.push({
      kind,
      angle: Math.random() * TAU,
      r: CONFIG.vortex.outerRadius * (0.85 + Math.random() * 0.25),
      dr: 0, // 半径の変わる速さ（px/秒）。マイナスは中心向き
      omega: 0, // 回転の速さ（ラジアン/秒）
      bursting: false,
      burstMs: 0,
    });
  }

  burst() {
    const b = CONFIG.vortex.burst;
    for (const item of this.items) {
      item.bursting = true;
      item.burstMs = 0;
      item.dr = randomIn(b.speed);
      item.omega *= 0.3;
    }
    this.streakDebt = 0;
    this.dotDebt = 0;
  }

  move(dt, progress, level = 1) {
    const v = CONFIG.vortex;
    const inward = lerp(v.inwardSpeed, progress) * level;
    const spin = lerp(v.revolutionsPerSec, progress) * TAU * level;

    for (const item of this.items) {
      if (item.bursting) {
        item.burstMs += dt * 1000;
      } else {
        // 内側ほど速く回り、渦を巻きながら中心へ
        item.dr = -inward;
        item.omega = spin * Math.sqrt(v.outerRadius / Math.max(item.r, v.innerRadius));
      }
      item.r += item.dr * dt;
      item.angle += item.omega * dt;
    }

    this.items = this.items.filter((item) =>
      item.bursting ? item.burstMs < v.burst.durationMs : item.r > v.innerRadius,
    );
  }

  // 生まれた直後と中心の近くでは薄く、はじけたあとは時間で消える
  alphaOf(item) {
    const v = CONFIG.vortex;
    const span = v.outerRadius - v.innerRadius;
    const fromCenter = Math.min(1, Math.max(0, (item.r - v.innerRadius) / (span * 0.25)));
    const fromOuter = Math.min(1, Math.max(0, (v.outerRadius * 1.1 - item.r) / (span * 0.2)));
    let a = Math.min(fromCenter, fromOuter);
    if (item.bursting) a = Math.max(0, 1 - item.burstMs / v.burst.durationMs);
    return a;
  }

  // 中心に近いほど白っぽく、外側ほど段階の色を濃くする
  colorAt(point, color) {
    const v = CONFIG.vortex;
    const r = Math.hypot(point.x, point.y);
    const t = Math.min(1, Math.max(0, (r - v.innerRadius) / (v.outerRadius - v.innerRadius)));
    return mixColor(0xffffff, color, Math.sqrt(t));
  }

  // 尾の位置：少し前（ms ミリ秒前）にいた場所
  pointBefore(item, ms) {
    const s = ms / 1000;
    const r = Math.max(0, item.r - item.dr * s);
    const angle = item.angle - item.omega * s;
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  }

  updateAura(dtMs, isCharging, progress, color, auraLevel = 1) {
    const a = CONFIG.vortex.aura;
    if (color !== this.auraColor) {
      this.auraColor = color;
      // 重なった内側ほど明るく、外側は薄く消えていく
      drawRadialGradient(this.aura, this.auraBaseRadius, color, (t) => 0.35 * (1 - t) + 0.08);
    }
    if (isCharging) {
      const radius = lerp(a.radius, progress);
      this.aura.scale.set(radius / this.auraBaseRadius);
      this.aura.alpha = lerp(a.alpha, progress) * auraLevel;
      this.auraFrom = { scale: this.aura.scale.x, alpha: this.aura.alpha };
      this.auraFadeMs = CONFIG.vortex.burst.durationMs;
      return;
    }
    // 離したら、はじけるのと同じ時間で広がりながら消える
    this.auraFadeMs = Math.max(0, this.auraFadeMs - dtMs);
    const t = 1 - this.auraFadeMs / CONFIG.vortex.burst.durationMs;
    this.aura.scale.set(this.auraFrom.scale * (1 + 0.5 * t));
    this.aura.alpha = this.auraFrom.alpha * (1 - t);
  }

  draw(color) {
    const g = this.lights;
    const { streak, dot } = CONFIG.vortex;
    g.clear();

    for (const item of this.items) {
      const alpha = this.alphaOf(item);
      if (alpha <= 0) continue;
      const head = this.pointBefore(item, 0);

      if (item.kind === 'dot') {
        g.circle(head.x, head.y, dot.radius).fill({ color: this.colorAt(head, color), alpha: dot.alpha * alpha });
        continue;
      }

      // 尾：頭から後ろへ、だんだん細く薄くなる
      let prev = head;
      for (let i = 1; i <= streak.segments; i++) {
        const k = i / streak.segments;
        const next = this.pointBefore(item, streak.tailMs * k);
        const fade = 1 - (i - 1) / streak.segments;
        g.moveTo(prev.x, prev.y)
          .lineTo(next.x, next.y)
          .stroke({ width: streak.width * fade, color: this.colorAt(prev, color), alpha: streak.alpha * alpha * fade, cap: 'round' });
        prev = next;
      }
      // 頭の白い芯（重なると白っぽく光る）
      const neck = this.pointBefore(item, streak.tailMs * 0.4);
      g.moveTo(head.x, head.y)
        .lineTo(neck.x, neck.y)
        .stroke({ width: streak.coreWidth, color: 0xffffff, alpha: streak.coreAlpha * alpha, cap: 'round' });
    }
  }
}
