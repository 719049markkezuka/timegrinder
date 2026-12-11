import { CONFIG } from './config.js';

// コース：障害物とゴールのデータ、描画、当たり判定
// 位置（x, y）は窓の中の割合（0 = 左・上、1 = 右・下）
// 大きさ（r, w, h）は窓の短いほうの辺に対する割合。angle は度
// スタートは、今のチャージ装置の上（窓の下の中央）
export const COURSE = {
  obstacles: [
    { type: 'rock', x: 0.5, y: 0.52, r: 0.09 }, // 正面の大きな岩
    { type: 'rock', x: 0.22, y: 0.34, r: 0.07 }, // 左上の岩
    { type: 'rock', x: 0.7, y: 0.62, r: 0.055 }, // 右下の小さな岩
    { type: 'wall', x: 0.66, y: 0.32, w: 0.42, h: 0.05, angle: -18 }, // ゴールの手前の壁
    { type: 'wall', x: 0.12, y: 0.68, w: 0.05, h: 0.38, angle: 12 }, // 左下の壁
    { type: 'wall', x: 0.9, y: 0.48, w: 0.3, h: 0.045, angle: 35 }, // 右の壁
  ],
  // 窓の奥のほう（上）に置く、光る輪のゲート
  goal: { x: 0.8, y: 0.15, r: 0.075 },
};

export class Course {
  constructor() {
    this.view = new PIXI.Container();
    this.shapes = new PIXI.Graphics(); // 岩と壁
    this.lights = new PIXI.Graphics(); // ゲートの光と、当たったときの光（加算合成）
    this.lights.blendMode = 'add';
    this.view.addChild(this.shapes, this.lights);
    this.obstacles = [];
    this.goal = null;
  }

  // 窓の範囲（bounds）に合わせて、データを画面の位置と大きさに直して描く
  layout(bounds) {
    const w = bounds.right - bounds.left;
    const h = bounds.bottom - bounds.top;
    const unit = Math.min(w, h);
    const px = (x) => bounds.left + x * w;
    const py = (y) => bounds.top + y * h;

    const old = this.obstacles;
    this.obstacles = COURSE.obstacles.map((o, i) => {
      const base = { type: o.type, x: px(o.x), y: py(o.y), flashStart: old[i]?.flashStart ?? null };
      if (o.type === 'rock') return { ...base, r: o.r * unit };
      return { ...base, w: o.w * unit, h: o.h * unit, angle: (o.angle * Math.PI) / 180 };
    });
    this.goal = { x: px(COURSE.goal.x), y: py(COURSE.goal.y), r: COURSE.goal.r * unit };
    this.drawShapes();
  }

  drawShapes() {
    const c = CONFIG.course;
    const g = this.shapes.clear();
    for (const o of this.obstacles) {
      if (o.type === 'rock') {
        // 宇宙に浮かぶ岩：影と、光の当たるふちと、くぼみ
        g.circle(o.x, o.y, o.r).fill(c.rockColor);
        g.circle(o.x + o.r * 0.18, o.y + o.r * 0.18, o.r * 0.8).fill({ color: c.rockShadow, alpha: 0.6 });
        g.circle(o.x, o.y, o.r).stroke({ width: 2, color: c.rockEdge, alpha: 0.8 });
        g.circle(o.x - o.r * 0.35, o.y - o.r * 0.2, o.r * 0.22).fill({ color: c.rockShadow, alpha: 0.8 });
        g.circle(o.x + o.r * 0.3, o.y + o.r * 0.35, o.r * 0.14).fill({ color: c.rockShadow, alpha: 0.8 });
        g.circle(o.x + o.r * 0.1, o.y - o.r * 0.5, o.r * 0.09).fill({ color: c.rockShadow, alpha: 0.8 });
      } else {
        // 金属の壁：回転した長方形と、細い線とねじ
        const pts = this.wallCorners(o);
        g.poly(pts.flatMap((p) => [p.x, p.y])).fill(c.wallColor);
        g.poly(pts.flatMap((p) => [p.x, p.y])).stroke({ width: 2, color: c.wallEdge });
        const long = Math.max(o.w, o.h);
        const alongX = o.w >= o.h;
        for (const k of [-0.4, 0, 0.4]) {
          const p = this.toWorld(o, alongX ? k * long : 0, alongX ? 0 : k * long);
          g.circle(p.x, p.y, 2).fill(c.wallEdge);
        }
        const a = this.toWorld(o, alongX ? -o.w / 2 + 6 : 0, alongX ? 0 : -o.h / 2 + 6);
        const b = this.toWorld(o, alongX ? o.w / 2 - 6 : 0, alongX ? 0 : o.h / 2 - 6);
        g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 1, color: c.wallEdge, alpha: 0.35 });
      }
    }
  }

  // 壁の中の座標（中心からの位置）を、画面の位置に直す
  toWorld(o, lx, ly) {
    const cos = Math.cos(o.angle);
    const sin = Math.sin(o.angle);
    return { x: o.x + lx * cos - ly * sin, y: o.y + lx * sin + ly * cos };
  }

  wallCorners(o) {
    const hw = o.w / 2;
    const hh = o.h / 2;
    return [
      this.toWorld(o, -hw, -hh),
      this.toWorld(o, hw, -hh),
      this.toWorld(o, hw, hh),
      this.toWorld(o, -hw, hh),
    ];
  }

  // ボールが障害物に重なっていたら外へ押し出し、当たった面の向きで跳ね返す
  // ball.js の細かく分けた1回の移動ごとに呼ぶ。now は performance.now()
  collide(ball, now) {
    const r = CONFIG.ball.radius;
    let hit = false;
    for (const o of this.obstacles) {
      const n = o.type === 'rock' ? this.rockNormal(o, ball, r) : this.wallNormal(o, ball, r);
      if (!n) continue;

      // 重なった分だけ外へ押し出す
      ball.setCenter(ball.centerX + n.x * n.depth, ball.centerY + n.y * n.depth);

      // 面に向かって進んでいるときだけ、面の向き（法線）で反射し、少し減速する
      const dot = ball.vx * n.x + ball.vy * n.y;
      if (dot < 0) {
        ball.vx -= 2 * dot * n.x;
        ball.vy -= 2 * dot * n.y;
        ball.vx *= CONFIG.course.bounce;
        ball.vy *= CONFIG.course.bounce;
        o.flashStart = now; // 当たった瞬間に光らせる
        hit = true;
      }
    }
    return hit;
  }

  // 岩（円）：中心から外へ向かう向き
  rockNormal(o, ball, r) {
    const dx = ball.centerX - o.x;
    const dy = ball.centerY - o.y;
    const dist = Math.hypot(dx, dy);
    const depth = o.r + r - dist;
    if (depth <= 0) return null;
    if (dist === 0) return { x: 0, y: -1, depth };
    return { x: dx / dist, y: dy / dist, depth };
  }

  // 壁（回転した長方形）：いちばん近い点から外へ向かう向き
  wallNormal(o, ball, r) {
    const cos = Math.cos(o.angle);
    const sin = Math.sin(o.angle);
    const dx = ball.centerX - o.x;
    const dy = ball.centerY - o.y;
    // 壁の向きにそろえた座標
    const lx = dx * cos + dy * sin;
    const ly = -dx * sin + dy * cos;
    const hw = o.w / 2;
    const hh = o.h / 2;

    let nx;
    let ny;
    let depth;
    if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
      // 中心が壁の中に入ってしまったとき：いちばん近い面から外へ
      const toX = hw - Math.abs(lx);
      const toY = hh - Math.abs(ly);
      if (toX < toY) {
        nx = Math.sign(lx) || 1; ny = 0; depth = toX + r;
      } else {
        nx = 0; ny = Math.sign(ly) || 1; depth = toY + r;
      }
    } else {
      const cx = Math.max(-hw, Math.min(hw, lx));
      const cy = Math.max(-hh, Math.min(hh, ly));
      const ex = lx - cx;
      const ey = ly - cy;
      const dist = Math.hypot(ex, ey);
      depth = r - dist;
      if (depth <= 0) return null;
      nx = ex / dist;
      ny = ey / dist;
    }
    // 画面の向きに戻す
    return { x: nx * cos - ny * sin, y: nx * sin + ny * cos, depth };
  }

  // ボールの中心がゲートの輪の中に入ったらゴール
  isInGoal(x, y) {
    if (!this.goal) return false;
    const inner = this.goal.r - CONFIG.ball.radius * CONFIG.course.goalInset;
    return Math.hypot(x - this.goal.x, y - this.goal.y) < inner;
  }

  // 毎フレーム呼ぶ。ゲートの光と、当たった障害物の光を描く
  update(now) {
    const c = CONFIG.course;
    const g = this.lights.clear();

    // ゲート：ゆっくり脈打つ光の輪
    if (this.goal) {
      const { x, y, r } = this.goal;
      const pulse = 0.5 + 0.5 * Math.sin((now / 1000) * Math.PI * 2 * c.gatePulsePerSec);
      g.circle(x, y, r * 0.9).fill({ color: c.gateColor, alpha: 0.06 + 0.05 * pulse });
      g.circle(x, y, r + 6).stroke({ width: 14, color: c.gateColor, alpha: 0.12 + 0.1 * pulse });
      g.circle(x, y, r).stroke({ width: 4, color: c.gateColor, alpha: 0.8 });
      g.circle(x, y, r).stroke({ width: 1.5, color: 0xffffff, alpha: 0.6 + 0.3 * pulse });
      for (let i = 0; i < 4; i++) {
        const a = (now / 1000) * c.gateSpinPerSec * Math.PI * 2 + (i * Math.PI) / 2;
        g.circle(x + Math.cos(a) * r, y + Math.sin(a) * r, 3).fill({ color: 0xffffff, alpha: 0.9 });
      }
    }

    // 当たった障害物を、実際の経過時間で弱まる光で一瞬光らせる
    for (const o of this.obstacles) {
      if (o.flashStart === null) continue;
      const t = (now - o.flashStart) / c.hitFlashMs;
      if (t >= 1) {
        o.flashStart = null;
        continue;
      }
      const alpha = 1 - t;
      if (o.type === 'rock') {
        g.circle(o.x, o.y, o.r + 4).fill({ color: c.hitColor, alpha: 0.35 * alpha });
        g.circle(o.x, o.y, o.r + 2).stroke({ width: 4, color: c.hitColor, alpha: 0.9 * alpha });
      } else {
        const pts = this.wallCorners(o).flatMap((p) => [p.x, p.y]);
        g.poly(pts).fill({ color: c.hitColor, alpha: 0.35 * alpha });
        g.poly(pts).stroke({ width: 4, color: c.hitColor, alpha: 0.9 * alpha });
      }
    }
  }

  // やり直し：光を消す
  reset() {
    for (const o of this.obstacles) o.flashStart = null;
  }
}
