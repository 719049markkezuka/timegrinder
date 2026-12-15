import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { P, INK, PAPER, dotCircle, dotDashedRing, dotRotRect, dotLine, dotTriangle, dotBox, dotFrame } from './pixel.js';

// コース：9ホール分のデータ（スタート、発射の向きと速さ、障害物、ゴール）、描画、ボールの動きと当たり判定
// 描画は白黒のドット絵（js/pixel.js）
//
// データの書き方（位置と大きさは「コースの単位」。コースは横 CONFIG.course.width、縦 CONFIG.course.height）
// - start：{ x, y } ボールのスタートの位置
// - angle：発射の向き（度）。0 = 右、90 = 下、-90 = 上
// - speed：ボールの速さ（コースの単位/秒）。跳ね返っても速さは変わらない
// - 岩：{ type: 'rock', x, y, r }
// - 壁：{ type: 'wall', x1, y1, x2, y2, t }（両はしの位置と太さ）
// - goal：{ x, y, r } ゴールのゲート。どのホールも、決めた向きに発射すれば必ずここに着くように置いてある
export const HOLES = [
  // 1番：まっすぐ右のゲートへ。跳ね返りなし
  {
    start: { x: 110, y: 210 }, angle: 0, speed: 240,
    goal: { x: 1094, y: 210, r: 48 },
    obstacles: [
      { type: 'rock', x: 460, y: 85, r: 45 },
      { type: 'rock', x: 720, y: 335, r: 50 },
      { type: 'rock', x: 300, y: 345, r: 35 },
      { type: 'rock', x: 900, y: 80, r: 35 },
    ],
  },
  // 2番：右の壁で1回跳ね返る
  {
    start: { x: 110, y: 340 }, angle: -20, speed: 300,
    goal: { x: 537, y: 75, r: 46 },
    obstacles: [
      { type: 'wall', x1: 720, y1: 40, x2: 720, y2: 250, t: 24 },
      { type: 'rock', x: 360, y: 110, r: 40 },
      { type: 'rock', x: 980, y: 300, r: 55 },
    ],
  },
  // 3番：下の岩で1回跳ね返る
  {
    start: { x: 100, y: 90 }, angle: 25, speed: 200,
    goal: { x: 249, y: 101, r: 46 },
    obstacles: [
      { type: 'rock', x: 600, y: 330, r: 60 },
      { type: 'wall', x1: 880, y1: 60, x2: 1060, y2: 160, t: 24 },
      { type: 'rock', x: 300, y: 330, r: 40 },
    ],
  },
  // 4番：2回跳ね返る。速い
  {
    start: { x: 100, y: 380 }, angle: -45, speed: 360,
    goal: { x: 446, y: 112, r: 44 },
    obstacles: [
      { type: 'rock', x: 660, y: 200, r: 42 },
      { type: 'wall', x1: 250, y1: 120, x2: 330, y2: 40, t: 22 },
      { type: 'rock', x: 1000, y: 110, r: 40 },
    ],
  },
  // 5番：右から左へ。2回跳ね返る
  {
    start: { x: 1100, y: 210 }, angle: 165, speed: 260,
    goal: { x: 932, y: 324, r: 44 },
    obstacles: [
      { type: 'wall', x1: 500, y1: 60, x2: 500, y2: 200, t: 24 },
      { type: 'rock', x: 800, y: 330, r: 50 },
      { type: 'wall', x1: 180, y1: 300, x2: 340, y2: 380, t: 22 },
      { type: 'rock', x: 250, y: 110, r: 35 },
    ],
  },
  // 6番：4回跳ね返る。いちばん速い
  {
    start: { x: 100, y: 210 }, angle: -60, speed: 420,
    goal: { x: 204, y: 252, r: 42 },
    obstacles: [
      { type: 'wall', x1: 420, y1: 260, x2: 560, y2: 380, t: 22 },
      { type: 'rock', x: 760, y: 150, r: 48 },
      { type: 'wall', x1: 950, y1: 280, x2: 1100, y2: 230, t: 22 },
      { type: 'rock', x: 330, y: 90, r: 30 },
    ],
  },
  // 7番：下から上へ。4回跳ね返る。遅い
  {
    start: { x: 600, y: 380 }, angle: -120, speed: 220,
    goal: { x: 749, y: 274, r: 42 },
    obstacles: [
      { type: 'wall', x1: 420, y1: 60, x2: 560, y2: 20, t: 22 },
      { type: 'rock', x: 300, y: 250, r: 45 },
      { type: 'rock', x: 880, y: 200, r: 55 },
      { type: 'wall', x1: 1000, y1: 380, x2: 1120, y2: 300, t: 22 },
    ],
  },
  // 8番：5回跳ね返る
  {
    start: { x: 100, y: 60 }, angle: 40, speed: 330,
    goal: { x: 1010, y: 248, r: 40 },
    obstacles: [
      { type: 'rock', x: 420, y: 300, r: 45 },
      { type: 'wall', x1: 650, y1: 80, x2: 650, y2: 240, t: 24 },
      { type: 'rock', x: 900, y: 320, r: 40 },
      { type: 'wall', x1: 1000, y1: 60, x2: 1120, y2: 140, t: 22 },
      { type: 'rock', x: 200, y: 300, r: 30 },
    ],
  },
  // 9番：6回跳ね返る
  {
    start: { x: 1100, y: 380 }, angle: -150, speed: 280,
    goal: { x: 388, y: 248, r: 40 },
    obstacles: [
      { type: 'rock', x: 780, y: 180, r: 45 },
      { type: 'wall', x1: 480, y1: 300, x2: 620, y2: 380, t: 22 },
      { type: 'rock', x: 300, y: 150, r: 50 },
      { type: 'wall', x1: 180, y1: 360, x2: 100, y2: 260, t: 22 },
      { type: 'wall', x1: 900, y1: 40, x2: 1040, y2: 60, t: 22 },
    ],
  },
];

export class Course {
  constructor() {
    this.view = new PIXI.Container();
    this.frame = new PIXI.Graphics(); // コースの枠と目盛り
    this.shapes = new PIXI.Graphics(); // 岩と壁
    this.gate = new PIXI.Graphics(); // ゴールのゲート（点線の輪と旗）
    this.flashes = new PIXI.Graphics(); // 当たった障害物を白黒反転して描く
    this.view.addChild(this.frame, this.shapes, this.gate, this.flashes);
    this.gatePhase = null;
    this.holeIndex = 0;
    this.rect = null; // 画面の上のコースの長方形
    this.scale = 1; // コースの単位 → 画面の px
    this.obstacles = [];
    this.goal = null;
    this.expected = null; // 前もって求めた結果：{ steps, seconds, bounces }
  }

  get hole() {
    return HOLES[this.holeIndex];
  }

  // ホールを切り替え、ゴールまでの時間を前もって求める
  loadHole(index) {
    this.holeIndex = index;
    const h = this.hole;
    this.obstacles = h.obstacles.map((o) => {
      if (o.type === 'rock') return { type: 'rock', x: o.x, y: o.y, r: o.r, flashStart: null };
      return {
        type: 'wall',
        x: (o.x1 + o.x2) / 2, y: (o.y1 + o.y2) / 2,
        w: Math.hypot(o.x2 - o.x1, o.y2 - o.y1), h: o.t,
        angle: Math.atan2(o.y2 - o.y1, o.x2 - o.x1),
        flashStart: null,
      };
    });
    this.goal = { ...h.goal };
    this.expected = this.simulate();
    if (this.rect) this.draw();
  }

  // 発射の速さ（コースの単位/秒）と向き
  startBody() {
    const h = this.hole;
    const a = (h.angle * Math.PI) / 180;
    return { x: h.start.x, y: h.start.y, vx: Math.cos(a) * h.speed, vy: Math.sin(a) * h.speed };
  }

  // ボールの道すじを、答え合わせのときと同じ細かい間隔（stepMs）で計算し、ゴールまでの時間を求める
  simulate() {
    const b = this.startBody();
    const { stepMs, maxSimSec } = CONFIG.motion;
    const maxSteps = Math.ceil((maxSimSec * 1000) / stepMs);
    let bounces = 0;
    for (let steps = 1; steps <= maxSteps; steps++) {
      bounces += this.step(b, stepMs / 1000);
      if (this.isInGoal(b.x, b.y)) return { steps, seconds: (steps * stepMs) / 1000, bounces };
    }
    console.warn(`HOLE ${this.holeIndex + 1}：${maxSimSec} 秒以内にゴールに着きません`);
    return { steps: maxSteps, seconds: maxSimSec, bounces };
  }

  // ボール（b：{ x, y, vx, vy }）を dtSec 秒だけ進め、コースの枠と障害物で跳ね返す
  // 跳ね返った回数を返す。onHit(o) は障害物に当たったときに呼ぶ
  step(b, dtSec, onHit = null) {
    const r = CONFIG.ball.radius;
    const { width, height, bounce } = CONFIG.course;
    let hits = 0;
    b.x += b.vx * dtSec;
    b.y += b.vy * dtSec;
    if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx) * bounce; hits++; }
    if (b.x > width - r) { b.x = width - r; b.vx = -Math.abs(b.vx) * bounce; hits++; }
    if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy) * bounce; hits++; }
    if (b.y > height - r) { b.y = height - r; b.vy = -Math.abs(b.vy) * bounce; hits++; }
    return hits + this.collide(b, onHit);
  }

  // ボールが障害物に重なっていたら外へ押し出し、当たった面の向き（法線）で跳ね返す
  collide(b, onHit) {
    const r = CONFIG.ball.radius;
    let hits = 0;
    for (const o of this.obstacles) {
      const n = o.type === 'rock' ? this.rockNormal(o, b, r) : this.wallNormal(o, b, r);
      if (!n) continue;
      b.x += n.x * n.depth;
      b.y += n.y * n.depth;
      const dot = b.vx * n.x + b.vy * n.y;
      if (dot < 0) {
        b.vx = (b.vx - 2 * dot * n.x) * CONFIG.course.bounce;
        b.vy = (b.vy - 2 * dot * n.y) * CONFIG.course.bounce;
        hits++;
        if (onHit) onHit(o);
      }
    }
    return hits;
  }

  // 岩（円）：中心から外へ向かう向き
  rockNormal(o, b, r) {
    const dx = b.x - o.x;
    const dy = b.y - o.y;
    const dist = Math.hypot(dx, dy);
    const depth = o.r + r - dist;
    if (depth <= 0) return null;
    if (dist === 0) return { x: 0, y: -1, depth };
    return { x: dx / dist, y: dy / dist, depth };
  }

  // 壁（回転した長方形）：いちばん近い点から外へ向かう向き
  wallNormal(o, b, r) {
    const cos = Math.cos(o.angle);
    const sin = Math.sin(o.angle);
    const dx = b.x - o.x;
    const dy = b.y - o.y;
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
    const inner = this.goal.r - CONFIG.ball.radius * CONFIG.course.goalInset;
    return Math.hypot(x - this.goal.x, y - this.goal.y) < inner;
  }

  // ---- 描画 ----

  // rect：画面の上のコースの長方形（px）、scale：コースの単位 → px
  layout(rect, scale) {
    this.rect = rect;
    this.scale = scale;
    this.draw();
  }

  // コースの単位の位置を、画面の位置（px）に直す
  toScreen(x, y) {
    return { x: this.rect.x + x * this.scale, y: this.rect.y + y * this.scale };
  }

  // 障害物を画面の位置と大きさに直す
  screenShape(o) {
    const p = this.toScreen(o.x, o.y);
    if (o.type === 'rock') return { type: 'rock', x: p.x, y: p.y, r: o.r * this.scale };
    return { type: 'wall', x: p.x, y: p.y, w: o.w * this.scale, h: o.h * this.scale, angle: o.angle };
  }

  draw() {
    const { x, y, w, h } = this.rect;
    const s = this.scale;

    // 枠（1ドット）と、上下のふちの目盛り。目盛りは速さの見本のレーンと同じ間隔
    const f = this.frame.clear();
    dotFrame(f, x - P, y - P, w + P * 2, h + P * 2, INK, 1);
    const tick = CONFIG.ruler.tickEvery;
    for (let k = 1; k * tick < CONFIG.course.width; k++) {
      const tx = x + k * tick * s;
      const len = k % 5 === 0 ? P * 4 : P * 2;
      dotBox(f, tx, y, P, len, INK);
      dotBox(f, tx, y + h - len, P, len, INK);
    }

    const g = this.shapes.clear();
    for (const o of this.obstacles) this.drawObstacle(g, this.screenShape(o));
    this.gatePhase = null;
  }

  // 障害物をドットで描く。invert = true で白黒を反転（当たった瞬間）
  // 岩：ふち1ドットと、中にまばらな点。壁：黒くぬり、ねじの位置だけ白い点
  drawObstacle(g, o, invert = false) {
    const fg = invert ? PAPER : INK;
    const bg = invert ? INK : PAPER;
    const mod = (n, k) => ((n % k) + k) % k;
    const speckle = (ix, iy) => mod(iy, 2) === 0 && mod(ix + iy, 4) === 0;
    if (o.type === 'rock') {
      dotCircle(g, o.x, o.y, o.r, bg);
      dotCircle(g, o.x, o.y, o.r, fg, { mode: 'ring', thickness: 1, pattern: speckle });
      return;
    }
    // ねじ：壁の長い向きにそって、中心線の上に一定の間隔で白い点
    const alongX = o.w >= o.h;
    const spacing = P * 6;
    const rivet = (ix, iy, lx, ly) => {
      const a = alongX ? lx : ly;
      const c = alongX ? ly : lx;
      return Math.abs(c) < P * 0.75 && Math.abs(mod(a + spacing / 2, spacing) - spacing / 2) < P * 0.75;
    };
    dotRotRect(g, o, bg);
    dotRotRect(g, o, fg, { pattern: (ix, iy, lx, ly) => !rivet(ix, iy, lx, ly) });
  }

  // ゴールのゲート：点線の輪（一定の間隔で点線が入れかわる）、内側の細い輪、旗
  drawGate(phase) {
    const p = this.toScreen(this.goal.x, this.goal.y);
    const r = this.goal.r * this.scale;
    const t = THEME.gate;
    const g = this.gate.clear();
    dotDashedRing(g, p.x, p.y, r, INK, t.dashDots, phase);
    dotCircle(g, p.x, p.y, r - P * 3, INK, { mode: 'ring', thickness: 1 });
    const flag = Math.min(t.flagDots * P, r * 0.8);
    const top = p.y - flag;
    dotLine(g, p.x, top, p.x, p.y + flag * 0.4, INK);
    dotTriangle(g, p.x + P, top, p.x + P + flag, top + flag * 0.3, p.x + P, top + flag * 0.6, INK);
  }

  // 毎フレーム呼ぶ。now は performance.now()
  // ゲートの点線と、当たった障害物の反転を描く
  update(now) {
    if (!this.rect) return;
    const phase = Math.floor(now / THEME.gate.blinkMs) % 2;
    if (phase !== this.gatePhase) {
      this.gatePhase = phase;
      this.drawGate(phase);
    }
    const g = this.flashes.clear();
    for (const o of this.obstacles) {
      if (o.flashStart === null) continue;
      if (now - o.flashStart >= CONFIG.course.hitFlashMs) {
        o.flashStart = null;
        continue;
      }
      this.drawObstacle(g, this.screenShape(o), true);
    }
  }

  // やり直し：反転を消す
  reset() {
    for (const o of this.obstacles) o.flashStart = null;
  }
}
