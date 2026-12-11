import { CONFIG } from './config.js';
import { THEME } from './theme.js';

// コース：9ホール分の障害物とゴールとパーのデータ、描画、当たり判定
// スタートはどのホールも、チャージ装置の上（窓の下の中央）
//
// データの書き方
// - 位置（x, y）は窓の中の割合（0 = 左・上、1 = 右・下）
// - 大きさ（r, w, h, t）は窓の短いほうの辺に対する割合
// - 岩：{ type: 'rock', x, y, r }
// - 壁：{ type: 'wall', x, y, w, h, angle }（中心・幅・高さ・角度（度））
//       または { type: 'wall', x1, y1, x2, y2, t }（両はしの位置と太さ）
// - 動く障害物：move: { dx, dy, periodSec }
//       窓の割合で dx, dy だけ、periodSec 秒の周期で行ったり来たりする
export const HOLES = [
  // 1番 パー4：正面の岩をよけて、右奥のゲートへ
  {
    par: 4,
    goal: { x: 0.8, y: 0.15, r: 0.075 },
    obstacles: [
      { type: 'rock', x: 0.5, y: 0.52, r: 0.09 },
      { type: 'rock', x: 0.22, y: 0.34, r: 0.07 },
      { type: 'rock', x: 0.7, y: 0.62, r: 0.055 },
      { type: 'wall', x: 0.66, y: 0.32, w: 0.42, h: 0.05, angle: -18 },
      { type: 'wall', x: 0.12, y: 0.68, w: 0.05, h: 0.38, angle: 12 },
      { type: 'wall', x: 0.9, y: 0.48, w: 0.3, h: 0.045, angle: 35 },
    ],
  },
  // 2番 パー3：まっすぐ奥のゲート。左右に岩が2つだけ
  {
    par: 3,
    goal: { x: 0.5, y: 0.2, r: 0.085 },
    obstacles: [
      { type: 'rock', x: 0.28, y: 0.45, r: 0.06 },
      { type: 'rock', x: 0.73, y: 0.42, r: 0.055 },
    ],
  },
  // 3番 パー5：2枚の長い壁のあいだを、右→左と曲がって左奥のゲートへ
  {
    par: 5,
    goal: { x: 0.08, y: 0.15, r: 0.075 },
    obstacles: [
      { type: 'wall', x1: 0, y1: 0.66, x2: 0.62, y2: 0.66, t: 0.05 },
      { type: 'wall', x1: 0.32, y1: 0.3, x2: 1, y2: 0.3, t: 0.05 },
      { type: 'rock', x: 0.85, y: 0.78, r: 0.05 },
      { type: 'rock', x: 0.5, y: 0.48, r: 0.035 },
      { type: 'rock', x: 0.42, y: 0.15, r: 0.06 },
    ],
  },
  // 4番 パー4：左奥のゲートの手前を、斜めの壁がふさぐ
  {
    par: 4,
    goal: { x: 0.25, y: 0.15, r: 0.07 },
    obstacles: [
      { type: 'wall', x1: 0.16, y1: 0.46, x2: 0.52, y2: 0.38, t: 0.05 },
      { type: 'rock', x: 0.66, y: 0.34, r: 0.07 },
      { type: 'rock', x: 0.12, y: 0.62, r: 0.05 },
      { type: 'wall', x1: 0.08, y1: 0.06, x2: 0.12, y2: 0.36, t: 0.04 },
      { type: 'rock', x: 0.42, y: 0.18, r: 0.045 },
    ],
  },
  // 5番 パー4：右奥のゲートへの道を大きな岩がふさぐ。ゲートの左右にも壁
  {
    par: 4,
    goal: { x: 0.82, y: 0.2, r: 0.07 },
    obstacles: [
      { type: 'rock', x: 0.66, y: 0.5, r: 0.11 },
      { type: 'wall', x1: 0.86, y1: 0.42, x2: 1, y2: 0.52, t: 0.045 },
      { type: 'wall', x1: 0.68, y1: 0.08, x2: 0.66, y2: 0.34, t: 0.045 },
      { type: 'rock', x: 0.35, y: 0.3, r: 0.06 },
      { type: 'rock', x: 0.92, y: 0.75, r: 0.05 },
    ],
  },
  // 6番 パー3：少し右のゲート。小さめのゲートの奥に壁
  {
    par: 3,
    goal: { x: 0.62, y: 0.34, r: 0.068 },
    obstacles: [
      { type: 'rock', x: 0.44, y: 0.55, r: 0.045 },
      { type: 'wall', x1: 0.7, y1: 0.16, x2: 0.86, y2: 0.28, t: 0.045 },
      { type: 'rock', x: 0.3, y: 0.25, r: 0.06 },
    ],
  },
  // 7番 パー4：右奥のゲートの下に棚のような壁。上から回り込む
  {
    par: 4,
    goal: { x: 0.9, y: 0.15, r: 0.065 },
    obstacles: [
      { type: 'wall', x1: 0.62, y1: 0.31, x2: 1, y2: 0.31, t: 0.05 },
      { type: 'rock', x: 0.45, y: 0.5, r: 0.07 },
      { type: 'rock', x: 0.75, y: 0.55, r: 0.08 },
      { type: 'rock', x: 0.25, y: 0.35, r: 0.06 },
      { type: 'wall', x1: 0.56, y1: 0.04, x2: 0.6, y2: 0.2, t: 0.04 },
    ],
  },
  // 8番 パー5：3段の通路を左→右→左と進む。いちばん上の通路で岩が左右に動く
  {
    par: 5,
    goal: { x: 0.08, y: 0.14, r: 0.065 },
    obstacles: [
      { type: 'wall', x1: 0.26, y1: 0.68, x2: 1, y2: 0.68, t: 0.05 },
      { type: 'wall', x1: 0, y1: 0.38, x2: 0.72, y2: 0.38, t: 0.05 },
      { type: 'rock', x: 0.5, y: 0.53, r: 0.03 },
      { type: 'rock', x: 0.45, y: 0.2, r: 0.065, move: { dx: 0.22, dy: 0, periodSec: 6 } },
      { type: 'rock', x: 0.88, y: 0.8, r: 0.045 },
    ],
  },
  // 9番 パー4：真上のゲート。正面の壁を回り込み、V字の壁のあいだへ入れる
  {
    par: 4,
    goal: { x: 0.5, y: 0.12, r: 0.06 },
    obstacles: [
      { type: 'wall', x1: 0.36, y1: 0.47, x2: 0.64, y2: 0.47, t: 0.05 },
      { type: 'rock', x: 0.22, y: 0.3, r: 0.07 },
      { type: 'rock', x: 0.78, y: 0.3, r: 0.07 },
      { type: 'wall', x1: 0.37, y1: 0.26, x2: 0.44, y2: 0.06, t: 0.04 },
      { type: 'wall', x1: 0.63, y1: 0.26, x2: 0.56, y2: 0.06, t: 0.04 },
    ],
  },
];

export class Course {
  constructor() {
    this.view = new PIXI.Container();
    this.shapes = new PIXI.Graphics(); // 止まっている岩と壁
    this.movers = new PIXI.Graphics(); // 動く障害物（毎フレーム描き直す）
    this.gateBody = new PIXI.Graphics(); // ゲートの輪（太い輪郭線つき）
    this.lights = new PIXI.Graphics(); // ゲートの光と、当たったときの光（加算合成）
    this.lights.blendMode = 'add';
    this.view.addChild(this.shapes, this.movers, this.gateBody, this.lights);
    this.holeIndex = 0;
    this.bounds = null;
    this.obstacles = [];
    this.goal = null;
    this.timeSec = 0; // 動く障害物のための経過時間（deltaMS で足していく）
  }

  get hole() {
    return HOLES[this.holeIndex];
  }

  get par() {
    return this.hole.par;
  }

  // ホールを切り替える
  loadHole(index) {
    this.holeIndex = index;
    this.timeSec = 0;
    this.obstacles = [];
    if (this.bounds) this.layout(this.bounds);
  }

  // 窓の範囲（bounds）に合わせて、データを画面の位置と大きさに直して描く
  layout(bounds) {
    this.bounds = bounds;
    const w = bounds.right - bounds.left;
    const h = bounds.bottom - bounds.top;
    const unit = Math.min(w, h);
    const px = (x) => bounds.left + x * w;
    const py = (y) => bounds.top + y * h;

    const old = this.obstacles;
    this.obstacles = this.hole.obstacles.map((o, i) => {
      const flashStart = old[i]?.flashStart ?? null;
      const move = o.move ? { dx: o.move.dx * w, dy: o.move.dy * h, periodSec: o.move.periodSec } : null;
      let shape;
      if (o.type === 'rock') {
        shape = { x: px(o.x), y: py(o.y), r: o.r * unit };
      } else if (o.x1 !== undefined) {
        // 両はしの位置から、中心・長さ・角度を求める
        const x1 = px(o.x1); const y1 = py(o.y1);
        const x2 = px(o.x2); const y2 = py(o.y2);
        shape = {
          x: (x1 + x2) / 2, y: (y1 + y2) / 2,
          w: Math.hypot(x2 - x1, y2 - y1), h: o.t * unit,
          angle: Math.atan2(y2 - y1, x2 - x1),
        };
      } else {
        shape = { x: px(o.x), y: py(o.y), w: o.w * unit, h: o.h * unit, angle: (o.angle * Math.PI) / 180 };
      }
      return { type: o.type, ...shape, baseX: shape.x, baseY: shape.y, vx: 0, vy: 0, move, flashStart };
    });
    const goal = this.hole.goal;
    this.goal = { x: px(goal.x), y: py(goal.y), r: goal.r * unit };
    this.moveObstacles(0);

    const g = this.shapes.clear();
    for (const o of this.obstacles) if (!o.move) this.drawObstacle(g, o);
    this.drawGateBody();
  }

  // 動く障害物を、経過時間から位置と速さを計算して動かす
  moveObstacles(dtSec) {
    this.timeSec += dtSec;
    for (const o of this.obstacles) {
      if (!o.move) continue;
      const w = (Math.PI * 2) / o.move.periodSec;
      const s = Math.sin(this.timeSec * w);
      const c = Math.cos(this.timeSec * w);
      o.x = o.baseX + o.move.dx * s;
      o.y = o.baseY + o.move.dy * s;
      o.vx = o.move.dx * w * c; // px/秒
      o.vy = o.move.dy * w * c;
    }
  }

  // 障害物：彩度の高い色、太い濃い輪郭線、上側のつや、下側の影（色は theme.js）
  drawObstacle(g, o) {
    const t = THEME.course;
    const lw = t.outlineWidth;
    if (o.type === 'rock') {
      // テラコッタの岩：影、つや、くぼみ、太い輪郭線
      g.circle(o.x, o.y + lw, o.r).fill(t.rockOutline);
      g.circle(o.x, o.y, o.r).fill(t.rock);
      g.circle(o.x + o.r * 0.2, o.y + o.r * 0.22, o.r * 0.78).fill({ color: t.rockShadow, alpha: 0.55 });
      g.circle(o.x - o.r * 0.32, o.y - o.r * 0.36, o.r * 0.32).fill({ color: t.rockLight, alpha: 0.75 });
      g.circle(o.x - o.r * 0.4, o.y - o.r * 0.44, o.r * 0.12).fill({ color: 0xffffff, alpha: 0.55 });
      g.circle(o.x + o.r * 0.3, o.y + o.r * 0.3, o.r * 0.17).fill({ color: t.rockShadow, alpha: 0.9 });
      g.circle(o.x + o.r * 0.05, o.y + o.r * 0.55, o.r * 0.1).fill({ color: t.rockShadow, alpha: 0.9 });
      g.circle(o.x, o.y, o.r).stroke({ width: o.move ? lw + 1 : lw, color: o.move ? t.mover : t.rockOutline });
      return;
    }
    // 明るい青の金属の壁：下側の影、上側のつや、ねじ、太い輪郭線
    const pts = this.wallCorners(o).flatMap((p) => [p.x, p.y]);
    const long = Math.max(o.w, o.h);
    const alongX = o.w >= o.h;
    const thick = Math.min(o.w, o.h);
    g.poly(pts.map((v, i) => (i % 2 === 1 ? v + lw : v))).fill(t.wallOutline);
    g.poly(pts).fill(t.wall);
    // つや：長い辺にそった明るい帯
    const a1 = this.toWorld(o, alongX ? -o.w / 2 + 4 : -thick * 0.18, alongX ? -thick * 0.18 : -o.h / 2 + 4);
    const b1 = this.toWorld(o, alongX ? o.w / 2 - 4 : -thick * 0.18, alongX ? -thick * 0.18 : o.h / 2 - 4);
    g.moveTo(a1.x, a1.y).lineTo(b1.x, b1.y).stroke({ width: thick * 0.28, color: t.wallLight, alpha: 0.7, cap: 'round' });
    const a2 = this.toWorld(o, alongX ? -o.w / 2 + 2 : thick * 0.3, alongX ? thick * 0.3 : -o.h / 2 + 2);
    const b2 = this.toWorld(o, alongX ? o.w / 2 - 2 : thick * 0.3, alongX ? thick * 0.3 : o.h / 2 - 2);
    g.moveTo(a2.x, a2.y).lineTo(b2.x, b2.y).stroke({ width: thick * 0.25, color: t.wallShadow, alpha: 0.8 });
    for (const k of [-0.42, 0, 0.42]) {
      const p = this.toWorld(o, alongX ? k * long : 0, alongX ? 0 : k * long);
      g.circle(p.x, p.y, 2.5).fill(t.wallOutline);
    }
    g.poly(pts).stroke({ width: o.move ? lw + 1 : lw, color: o.move ? t.mover : t.wallOutline });
  }

  // ゴールのゲートの輪：太い濃い輪郭線とミントの輪
  drawGateBody() {
    const t = THEME.course;
    const { x, y, r } = this.goal;
    const g = this.gateBody.clear();
    g.circle(x, y + 3, r).stroke({ width: 10, color: THEME.metal.outline });
    g.circle(x, y, r).stroke({ width: 10, color: THEME.metal.outline });
    g.circle(x, y, r).stroke({ width: 6, color: t.gate });
    g.circle(x, y - 1.5, r).stroke({ width: 2, color: 0xffffff, alpha: 0.7 });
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
      // 動く障害物は、障害物から見た速さで反射してから、障害物の速さを足す
      const rvx = ball.vx - o.vx;
      const rvy = ball.vy - o.vy;
      const dot = rvx * n.x + rvy * n.y;
      if (dot < 0) {
        ball.vx = (rvx - 2 * dot * n.x) * CONFIG.course.bounce + o.vx;
        ball.vy = (rvy - 2 * dot * n.y) * CONFIG.course.bounce + o.vy;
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

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  // 動く障害物を動かし、ゲートの光と、当たった障害物の光を描く
  update(now, dtMs) {
    const c = CONFIG.course;
    this.moveObstacles(dtMs / 1000);
    const m = this.movers.clear();
    for (const o of this.obstacles) if (o.move) this.drawObstacle(m, o);

    const g = this.lights.clear();

    // ゲート：ゆっくり脈打つ光と、輪のまわりを回る4つのきらめき
    if (this.goal) {
      const t = THEME.course;
      const { x, y, r } = this.goal;
      const pulse = 0.5 + 0.5 * Math.sin((now / 1000) * Math.PI * 2 * c.gatePulsePerSec);
      g.circle(x, y, r * 0.9).fill({ color: t.gate, alpha: 0.1 + 0.08 * pulse });
      g.circle(x, y, r + 8).stroke({ width: 16, color: t.gate, alpha: 0.18 + 0.12 * pulse });
      for (let i = 0; i < 4; i++) {
        const a = (now / 1000) * c.gateSpinPerSec * Math.PI * 2 + (i * Math.PI) / 2;
        const sx = x + Math.cos(a) * r;
        const sy = y + Math.sin(a) * r;
        const s = 6 + 3 * pulse;
        g.moveTo(sx - s, sy).lineTo(sx + s, sy).stroke({ width: 2, color: t.sparkle, alpha: 0.95 });
        g.moveTo(sx, sy - s).lineTo(sx, sy + s).stroke({ width: 2, color: t.sparkle, alpha: 0.95 });
        g.circle(sx, sy, 2.5).fill({ color: t.sparkle, alpha: 1 });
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
        g.circle(o.x, o.y, o.r + 4).fill({ color: THEME.course.hit, alpha: 0.35 * alpha });
        g.circle(o.x, o.y, o.r + 2).stroke({ width: 4, color: THEME.course.hit, alpha: 0.9 * alpha });
      } else {
        const pts = this.wallCorners(o).flatMap((p) => [p.x, p.y]);
        g.poly(pts).fill({ color: THEME.course.hit, alpha: 0.35 * alpha });
        g.poly(pts).stroke({ width: 4, color: THEME.course.hit, alpha: 0.9 * alpha });
      }
    }
  }

  // やり直し：光を消す
  reset() {
    for (const o of this.obstacles) o.flashStart = null;
  }
}
