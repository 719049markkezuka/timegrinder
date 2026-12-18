import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { drawBoard } from './gloss.js';

// コース：9ホール分のデータ（スタート、発射の向きと速さ、障害物、ゴール）、描画、ボールの動きと当たり判定
// 描画は、角の丸い濃い紺の盤面に、灰色の床の画像を1マスずつ敷き詰め、障害物のマスに色のブロックの画像を貼る
// 色は障害物の形で決める（config.js の blocks.shapeColors）。データの color は使わない
//
// データの書き方（位置と大きさは「コースの単位」。コースは横 CONFIG.course.width、縦 CONFIG.course.height）
// - start：{ x, y } ボールのスタートの位置（マス目の中心）
// - angle：発射の向き（度）。0 = 右、90 = 下、-90 = 上
// - speed：ボールの速さ（コースの単位/秒）。跳ね返っても速さは変わらない
// - ブロック：{ c, r, w, h, color } マス目の列 c・行 r から、横 w マス・縦 h マスの長方形
//   color は前の見た目の名前の名残（今は使わない。色は形で決める）
// - goal：{ x, y, r } ゴールの輪。どのホールも、決めた向きに発射すれば必ずここに着くように置いてある
// 障害物の形（横 cols マス × 縦 rows マスの長方形）から色を決める（config.js の blocks.shapeColors）
// 同じ形なら、どのホールでも同じ色になる。今のコースの障害物は長方形だけなので、L字と T字の色は使わない
export function shapeColor(cols, rows) {
  const t = CONFIG.blocks.shapeColors;
  if (cols === 1 && rows === 1) return t.single;
  if (rows === 1) return t.horizontal;
  if (cols === 1) return t.vertical;
  if (cols === 2 && rows === 2) return t.square2;
  const key = `${cols}x${rows}`;
  if (t.others[key]) return t.others[key];
  // others にない形：形の大きさから、決まった色を選ぶ
  return t.otherColors[(cols * 7 + rows * 13) % t.otherColors.length];
}

// 決まった順の乱数（同じ seed なら毎回同じ値）。床の並びに使う
function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const HOLES = [
  // 1番：まっすぐ右のゴールへ。跳ね返りなし
  {
    start: { x: 90, y: 210 }, angle: 0, speed: 240,
    goal: { x: 1071, y: 210, r: 46 },
    obstacles: [
      { c: 5, r: 0, w: 2, h: 2, color: 'cyan' },
      { c: 9, r: 5, w: 3, h: 1, color: 'red' },
      { c: 13, r: 1, w: 1, h: 2, color: 'blue' },
      { c: 3, r: 5, w: 1, h: 2, color: 'yellow' },
    ],
  },
  // 2番：1回跳ね返る
  {
    start: { x: 90, y: 330 }, angle: -20, speed: 300,
    goal: { x: 555, y: 55, r: 46 },
    obstacles: [
      { c: 12, r: 0, w: 1, h: 4, color: 'blue' },
      { c: 5, r: 1, w: 2, h: 1, color: 'cyan' },
      { c: 16, r: 5, w: 2, h: 2, color: 'red' },
    ],
  },
  // 3番：1回跳ね返る。遅い
  {
    start: { x: 90, y: 90 }, angle: 30, speed: 200,
    goal: { x: 376, y: 352, r: 46 },
    obstacles: [
      { c: 8, r: 5, w: 4, h: 2, color: 'red' },
      { c: 15, r: 0, w: 2, h: 2, color: 'yellow' },
      { c: 4, r: 5, w: 1, h: 2, color: 'cyan' },
    ],
  },
  // 4番：2回跳ね返る。速い
  {
    start: { x: 90, y: 390 }, angle: -45, speed: 360,
    goal: { x: 684, y: 76, r: 44 },
    obstacles: [
      { c: 10, r: 3, w: 2, h: 1, color: 'blue' },
      { c: 4, r: 0, w: 2, h: 1, color: 'yellow' },
      { c: 16, r: 1, w: 1, h: 3, color: 'cyan' },
    ],
  },
  // 5番：右から左へ。2回跳ね返る
  {
    start: { x: 1110, y: 210 }, angle: 160, speed: 260,
    goal: { x: 836, y: 176, r: 44 },
    obstacles: [
      { c: 8, r: 0, w: 1, h: 3, color: 'red' },
      { c: 12, r: 5, w: 3, h: 1, color: 'cyan' },
      { c: 3, r: 4, w: 2, h: 2, color: 'blue' },
      { c: 4, r: 1, w: 1, h: 1, color: 'yellow' },
    ],
  },
  // 6番：4回跳ね返る。いちばん速い
  {
    start: { x: 90, y: 210 }, angle: -45, speed: 420,
    goal: { x: 368, y: 172, r: 42 },
    obstacles: [
      { c: 7, r: 4, w: 2, h: 3, color: 'blue' },
      { c: 12, r: 2, w: 2, h: 1, color: 'red' },
      { c: 16, r: 4, w: 3, h: 1, color: 'yellow' },
      { c: 5, r: 0, w: 1, h: 2, color: 'cyan' },
    ],
  },
  // 7番：下から上へ。4回跳ね返る
  {
    start: { x: 630, y: 390 }, angle: -115, speed: 220,
    goal: { x: 155, y: 172, r: 42 },
    obstacles: [
      { c: 7, r: 0, w: 3, h: 1, color: 'yellow' },
      { c: 4, r: 3, w: 2, h: 2, color: 'red' },
      { c: 14, r: 2, w: 2, h: 2, color: 'cyan' },
      { c: 17, r: 5, w: 2, h: 1, color: 'blue' },
    ],
  },
  // 8番：5回跳ね返る
  {
    start: { x: 90, y: 30 }, angle: 35, speed: 330,
    goal: { x: 124, y: 362, r: 40 },
    obstacles: [
      { c: 6, r: 4, w: 2, h: 2, color: 'red' },
      { c: 10, r: 1, w: 1, h: 3, color: 'blue' },
      { c: 15, r: 5, w: 2, h: 1, color: 'cyan' },
      { c: 17, r: 0, w: 2, h: 1, color: 'yellow' },
      { c: 3, r: 5, w: 1, h: 1, color: 'blue' },
    ],
  },
  // 9番：6回跳ね返る
  {
    start: { x: 1110, y: 390 }, angle: -150, speed: 280,
    goal: { x: 1117, y: 188, r: 40 },
    obstacles: [
      { c: 12, r: 2, w: 2, h: 2, color: 'cyan' },
      { c: 8, r: 5, w: 2, h: 2, color: 'red' },
      { c: 4, r: 2, w: 2, h: 1, color: 'yellow' },
      { c: 1, r: 5, w: 2, h: 1, color: 'blue' },
      { c: 15, r: 0, w: 3, h: 1, color: 'blue' },
    ],
  },
];

export class Course {
  constructor() {
    this.view = new PIXI.Container();
    this.board = new PIXI.Graphics(); // 盤面
    this.floor = new PIXI.Container(); // 灰色の床（1マスずつの画像）
    this.blockShadow = new PIXI.Graphics(); // 色のブロックの下の、右下にずらした影
    const bi = THEME.blockImage;
    const shadowBlur = new PIXI.BlurFilter({ strength: bi.shadowBlur });
    shadowBlur.padding = bi.shadowBlur * 4;
    this.blockShadow.filters = [shadowBlur];
    this.blockShadow.alpha = bi.shadowAlpha;
    this.blocks = new PIXI.Container(); // 色のブロック（1マスずつの画像）
    this.blockEdges = new PIXI.Graphics(); // 障害物全体のふち（上と左は明るく、下と右は暗く）
    this.startRing = new PIXI.Graphics(); // スタートの緑の輪（障害物ではない）
    this.startFlash = new PIXI.Graphics(); // 発射の瞬間に、スタートの輪を一瞬明るくする
    this.startFlash.alpha = 0;
    this.startFlashMs = null; // 発射してからの時間（光っていないときは null）
    this.goalGlow = new PIXI.Graphics(); // ゴールのにじむ光
    this.goalGlow.filters = [new PIXI.BlurFilter({ strength: THEME.goal.glowBlur })];
    this.goalRing = new PIXI.Graphics(); // ゴールの輪
    this.flashes = new PIXI.Graphics(); // 当たったブロックを一瞬明るくする
    // 奥から：盤面 → 床 → ブロックの影 → 色のブロック → ふち → 当たったときの光 → スタートの輪 → ゴールの輪（ボールはさらに手前の別の Container）
    this.view.addChild(this.board, this.floor, this.blockShadow, this.blocks, this.blockEdges, this.flashes, this.startRing, this.startFlash, this.goalGlow, this.goalRing);
    this.timeMs = 0; // ゴールの光のための経過時間（deltaMS の合計）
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
    // ブロック（マス目の長方形）を、当たり判定のための中心・幅・高さ・角度に直す
    const cell = CONFIG.course.cell;
    this.obstacles = h.obstacles.map((o) => {
      const w = (o.w ?? 1) * cell;
      const hh = (o.h ?? 1) * cell;
      return {
        type: 'block', c: o.c, r: o.r, cols: o.w ?? 1, rows: o.h ?? 1, color: o.color,
        x: o.c * cell + w / 2, y: o.r * cell + hh / 2, w, h: hh, angle: 0,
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
      const n = this.wallNormal(o, b, r);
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

  // ブロック（長方形）：いちばん近い点から外へ向かう向き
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

  // マス目1つの大きさ（px）
  get cellPx() {
    return CONFIG.course.cell * this.scale;
  }

  draw() {
    const { x, y, w, h } = this.rect;
    const pad = THEME.board.padding;

    // 盤面
    const g = this.board.clear();
    drawBoard(g, x - pad, y - pad, w + pad * 2, h + pad * 2);
    if (!this.goal) return; // まだホールを読み込んでいない

    // 床：すべてのマスに、灰色の床の画像を敷き詰める
    this.drawFloor();

    // スタート：緑の輪。入力中のボールは、この輪の中央に止まっている
    this.drawStart();

    // 障害物：色のブロックの画像を1マス1枚ずつ。下に影、まわりにふち
    this.clearLayer(this.blocks);
    this.blockShadow.clear();
    this.blockEdges.clear();
    for (const o of this.obstacles) this.drawObstacle(o);
    this.drawGoal();
  }

  // 画像を並べた Container を空にする（画像そのものは使い回すので消さない）
  clearLayer(layer) {
    layer.removeChildren().forEach((s) => s.destroy());
  }

  // 1マス分の画像を置く
  addCell(layer, path, col, row) {
    const cp = this.cellPx;
    const s = new PIXI.Sprite(PIXI.Assets.get(path));
    s.position.set(this.rect.x + col * cp, this.rect.y + row * cp);
    s.setSize(cp, cp);
    layer.addChild(s);
    return s;
  }

  // 床：1マスごとに floor-1〜9 から選ぶ。左と上のマスと同じ画像は選ばない
  // 選び方はホールごとに決まった並び（乱数の種を固定）なので、やり直しても変わらない
  drawFloor() {
    const { width, height, cell } = CONFIG.course;
    const cols = Math.round(width / cell);
    const rows = Math.round(height / cell);
    const list = CONFIG.blocks.floor;
    const rnd = makeRandom(CONFIG.blocks.floorSeed + (this.holeIndex + 1) * 1009);
    const picks = [];
    this.clearLayer(this.floor);
    for (let row = 0; row < rows; row++) {
      picks[row] = [];
      for (let col = 0; col < cols; col++) {
        const avoid = [picks[row][col - 1], picks[row - 1]?.[col]];
        const choices = list.map((_, i) => i).filter((i) => !avoid.includes(i));
        const pick = choices[Math.floor(rnd() * choices.length)];
        picks[row][col] = pick;
        const s = this.addCell(this.floor, list[pick], col, row);
        s.tint = THEME.blockImage.floorTint; // 少し暗くして、奥にあるように見せる
      }
    }
  }

  // スタート：緑の輪。ブロックと同じ質感（下にずらした暗い影、面、左上のつや）
  // 輪の真ん中を (0, 0) にして描き、位置はスタートに合わせる（発射のときに真ん中から広げるため）
  drawStart() {
    const t = THEME.start;
    const colors = THEME.blocks[t.color];
    const p = this.toScreen(this.hole.start.x, this.hole.start.y);
    const r = t.radius * this.scale;
    const rw = r * t.ringWidth;
    const mid = r - rw / 2;
    const g = this.startRing.clear();
    g.circle(rw * 0.15, rw * 0.2, mid).stroke({ width: rw, color: colors.dark });
    g.circle(0, 0, mid).stroke({ width: rw * 0.8, color: colors.face });
    const a0 = Math.PI * 1.05;
    g.moveTo(Math.cos(a0) * mid, Math.sin(a0) * mid)
      .arc(0, 0, mid, a0, Math.PI * 1.6)
      .stroke({ width: rw * 0.3, color: colors.light, cap: 'round' });
    this.startRing.position.set(p.x, p.y);
    this.startFlash.clear().circle(0, 0, mid).stroke({ width: rw * 1.2, color: t.flashColor });
    this.startFlash.position.set(p.x, p.y);
  }

  // 発射の瞬間に呼ぶ：スタートの輪が一瞬だけ明るく光って、少し広がる
  flashStart() {
    this.startFlashMs = 0;
  }

  // 障害物1つ：その形の色のブロックの画像を、すべてのマスに1枚ずつ貼る
  // 下に右下へずらした濃い影、全体のふちに上と左は明るく、下と右は暗い細い線を付けて、盛り上がって見せる
  drawObstacle(o) {
    const bi = THEME.blockImage;
    const cp = this.cellPx;
    const path = CONFIG.blocks.color[shapeColor(o.cols, o.rows)];
    const x = this.rect.x + o.c * cp;
    const y = this.rect.y + o.r * cp;
    const w = o.cols * cp;
    const h = o.rows * cp;
    const off = cp * bi.shadowOffset;
    this.blockShadow.rect(x + off, y + off, w, h).fill(bi.shadowColor);
    for (let i = 0; i < o.cols; i++) {
      for (let j = 0; j < o.rows; j++) this.addCell(this.blocks, path, o.c + i, o.r + j);
    }
    const lw = bi.edgeWidth;
    const e = this.blockEdges;
    e.moveTo(x + lw / 2, y + h - lw / 2).lineTo(x + lw / 2, y + lw / 2).lineTo(x + w - lw / 2, y + lw / 2)
      .stroke({ width: lw, color: bi.edgeLight, alpha: bi.edgeLightAlpha });
    e.moveTo(x + w - lw / 2, y + lw / 2).lineTo(x + w - lw / 2, y + h - lw / 2).lineTo(x + lw / 2, y + h - lw / 2)
      .stroke({ width: lw, color: bi.edgeDark, alpha: bi.edgeDarkAlpha });
  }

  // ゴール：白と黒のチェッカー模様の輪
  // 円周に沿って同じ大きさの区画に分け、太さ方向にも列に分けて、列ごとに白黒をずらす（市松模様）
  // 外側と内側のふちに細い濃い縁取り。輪の大きさと位置、ゴールの判定は今までと同じ
  drawGoal() {
    const t = THEME.goal;
    const p = this.toScreen(this.goal.x, this.goal.y);
    const r = this.goal.r * this.scale;
    const rw = r * t.ringWidth;
    const outer = r;
    const inner = r - rw;
    const g = this.goalRing.clear();
    // 下の影：輪の形のまま、少し右下にずらす
    g.circle(p.x + rw * 0.15, p.y + rw * 0.2, (outer + inner) / 2).stroke({ width: rw, color: t.shadow });
    // 区画：segments × rows の、輪の一部（扇形の帯）
    const rowW = rw / t.rows;
    const segA = (Math.PI * 2) / t.segments;
    const steps = 6; // 1区画の弧を何本の線で近づけるか
    for (let row = 0; row < t.rows; row++) {
      const r0 = inner + rowW * row;
      const r1 = r0 + rowW;
      for (let k = 0; k < t.segments; k++) {
        const a0 = -Math.PI / 2 + segA * k;
        const pts = [];
        for (let i = 0; i <= steps; i++) {
          const a = a0 + (segA * i) / steps;
          pts.push(p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1);
        }
        for (let i = steps; i >= 0; i--) {
          const a = a0 + (segA * i) / steps;
          pts.push(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0);
        }
        g.poly(pts).fill((k + row) % 2 === 0 ? t.checkerLight : t.checkerDark);
      }
    }
    // 外側と内側のふちの縁取り
    g.circle(p.x, p.y, outer).stroke({ width: t.edgeWidth, color: t.edge });
    g.circle(p.x, p.y, inner).stroke({ width: t.edgeWidth, color: t.edge });
    const glow = this.goalGlow.clear();
    glow.circle(p.x, p.y, r * 1.05).fill(t.glow);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS、now は performance.now()
  // ゴールをゆっくり光らせ、当たったブロックを一瞬明るくする
  update(dtMs, now) {
    if (!this.rect) return;
    const t = THEME.goal;
    this.timeMs += dtMs;
    const wave = 0.5 - 0.5 * Math.cos((this.timeMs / t.periodMs) * Math.PI * 2);
    this.goalGlow.alpha = t.glowAlpha.min + (t.glowAlpha.max - t.glowAlpha.min) * wave;

    // 発射の瞬間：スタートの輪が明るく光って少し広がり、元に戻る（時間は deltaMS で数える）
    if (this.startFlashMs !== null) {
      const s = THEME.start;
      this.startFlashMs += dtMs;
      const k = Math.min(1, this.startFlashMs / s.flashMs);
      const grow = 1 + (s.flashScale - 1) * Math.sin(Math.PI * k);
      this.startRing.scale.set(grow);
      this.startFlash.scale.set(grow);
      this.startFlash.alpha = s.flashAlpha * (1 - k);
      if (k >= 1) this.startFlashMs = null;
    }

    const g = this.flashes.clear();
    const cp = this.cellPx;
    for (const o of this.obstacles) {
      if (o.flashStart === null) continue;
      const k = (now - o.flashStart) / CONFIG.course.hitFlashMs;
      if (k >= 1) {
        o.flashStart = null;
        continue;
      }
      g.roundRect(this.rect.x + o.c * cp, this.rect.y + o.r * cp, o.cols * cp, o.rows * cp, THEME.block.radius)
        .fill({ color: 0xffffff, alpha: 0.45 * (1 - k) });
    }
  }

  // やり直し：光を消す
  reset() {
    for (const o of this.obstacles) o.flashStart = null;
    this.startFlashMs = null;
    this.startFlash.alpha = 0;
    this.startRing.scale.set(1);
    this.startFlash.scale.set(1);
  }
}
