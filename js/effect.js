import { CONFIG } from './config.js';
import { stageAt } from './charge.js';
import { THEME } from './theme.js';
import { P, INK, snap, dotDashedRing } from './pixel.js';

// チャージの演出：まわりからドットの粒がボールへ集まってくる
// 発射やキャンセルの瞬間は外へはじけ、段階が上がった瞬間は点線の輪が広がる
// 動きは ticker の経過時間（deltaMS）で計算し、フレーム数では数えない
const TAU = Math.PI * 2;

const lerp = (range, t) => range.min + (range.max - range.min) * t;
const randomIn = (range) => lerp(range, Math.random());

export class Effect {
  constructor() {
    this.view = new PIXI.Container();
    this.dots = new PIXI.Graphics(); // 粒（毎フレーム描き直す）
    this.rings = new PIXI.Graphics(); // 段階が上がったときの輪
    this.view.addChild(this.rings, this.dots);

    this.items = []; // 粒：{ x, y, vx, vy, inward, msLeft }
    this.ringsLive = []; // 輪：{ ms }
    this.debt = 0; // まだ生まれていない粒の数（端数）
    this.wasActive = false;
    this.stageIndex = 0;
  }

  // 演出の中心（ボールの位置）。格子にそろえる
  setCenter(x, y) {
    this.view.position.set(snap(x), snap(y));
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  // mode：'charging'（チャージ中）、'aiming'（狙っている）、'off'（それ以外）
  update(dtMs, mode, distanceKm) {
    const fx = THEME.fx;
    const dt = dtMs / 1000;
    const active = mode !== 'off';
    const progress = Math.min(1, distanceKm / CONFIG.shake.fullAtKm);
    const level = mode === 'aiming' ? fx.aimingLevel : 1;

    // 発射やキャンセルの瞬間：集まっていた粒を外へはじけさせる
    if (this.wasActive && !active) this.burst();
    this.wasActive = active;

    // 段階が上がった瞬間：点線の輪を広げる
    const { index } = stageAt(distanceKm);
    if (mode === 'charging' && index > this.stageIndex) this.ringsLive.push({ ms: 0 });
    this.stageIndex = active ? index : 0;

    // 粒を生む：チャージが進むほど多く、速く
    if (active) {
      this.debt += lerp(fx.perSec, progress) * level * dt;
      while (this.debt >= 1 && this.items.length < fx.maxDots) {
        this.debt -= 1;
        const a = Math.random() * TAU;
        const r = fx.spawnRadius * (0.75 + 0.25 * Math.random());
        this.items.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, inward: true, msLeft: Infinity });
      }
      if (this.debt >= 1) this.debt = 0;
    } else {
      this.debt = 0;
    }

    // 粒を動かす：集まる粒は中心へ、はじけた粒は外へ
    const inwardSpeed = lerp(fx.inwardSpeed, progress) * level;
    const stopAt = CONFIG.ball.radius + P;
    this.items = this.items.filter((d) => {
      if (d.inward) {
        const dist = Math.hypot(d.x, d.y);
        if (dist <= stopAt) return false; // ボールに吸い込まれた
        const step = Math.min(dist - stopAt + 0.01, inwardSpeed * dt);
        d.x -= (d.x / dist) * step;
        d.y -= (d.y / dist) * step;
        return true;
      }
      d.msLeft -= dtMs;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      return d.msLeft > 0;
    });

    // 粒を描く：1粒 = 1ドット。格子にそろえるので、カクッと動く
    const g = this.dots.clear();
    for (const d of this.items) g.rect(snap(d.x), snap(d.y), P, P);
    if (this.items.length > 0) g.fill(INK);

    // 段階が上がったときの輪：点線の輪がドット単位で広がって消える
    const rg = this.rings.clear();
    this.ringsLive = this.ringsLive.filter((ring) => {
      ring.ms += dtMs;
      const t = ring.ms / fx.ringMs;
      if (t >= 1) return false;
      const r = snap(CONFIG.ball.radius + P * 2 + fx.ringGrow * t);
      dotDashedRing(rg, 0, 0, r, INK, 2, 0);
      return true;
    });
  }

  // 集まっていた粒を外へ飛ばし、ばらばらの時間で消す
  burst() {
    const fx = THEME.fx;
    for (const d of this.items) {
      let a = Math.atan2(d.y, d.x);
      if (!Number.isFinite(a)) a = Math.random() * TAU;
      const speed = randomIn(fx.burstSpeed);
      d.inward = false;
      d.vx = Math.cos(a) * speed;
      d.vy = Math.sin(a) * speed;
      d.msLeft = fx.burstMs * (0.4 + 0.6 * Math.random());
    }
    // ボールのまわりから、輪のように粒を飛ばす
    const count = 24;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      const r = CONFIG.ball.radius + P;
      const speed = randomIn(fx.burstSpeed);
      this.items.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        inward: false, msLeft: fx.burstMs * (0.5 + 0.5 * Math.random()),
      });
    }
  }
}
