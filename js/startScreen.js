import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { BlockButton, drawVerticalGradient } from './gloss.js';

// スタート画面：石の壁が割れて開き、画像のロゴと START ボタンが出てくる
// 1. 壁：画面全体を石の壁で覆う。「ガン」と揺れて、真ん中に横のギザギザのひびが入る
// 2. 壁が割れて開く：ひびを境に上半分と下半分に割れ、「ガ、ガ、ガ」と3回に分けて上下に開く（かけらと砂ぼこりが飛ぶ）
// 3. ロゴ：少し大きい状態から一気に縮んで止まり、強く揺れて衝撃の輪が広がる。そのあとゆっくりふわふわ動く
// 4. START ボタン：小さい状態から弾むように出てきて、まわりに柔らかい光が広がる。押せるのは出たあとから
// 途中でクリックかキーを押すと、最後の状態まで飛ばす
// 画像（config.js の startScreen.logo、wall）は main.js で Assets.load しておく
// 時刻はすべて ticker の経過時間（deltaMS）の合計で数える
//
// 下の LogoLetter と measureLetter は、遊び方の画面、ボール選択の画面、切り替えの演出の見出しで使う

// ロゴの文字の描き方。本体、つや、影、厚みの影は、色以外（書体、大きさ、太さ、縁取りの太さ、余白）をまったく同じにする
// （点数の表示と同じ方法。縁取りの太さがちがうと、PixiJS は文字をずらして描くので、重ねたときにずれる）
function letterStyle(fill, stroke) {
  const t = THEME.title;
  return {
    fontFamily: THEME.font.family,
    fontSize: t.size,
    fontWeight: THEME.font.heavy,
    fill,
    stroke: { color: stroke, width: t.outlineWidth, join: 'round' },
    padding: t.outlineWidth,
  };
}

// 縁取りつきの文字を一度描いて、実際に色のついている範囲を、文字の位置（0, 0）からの px で測る
export function measureLetter(renderer, ch) {
  const t = THEME.title;
  const m = t.outlineWidth * 2 + t.depthOffset;
  const c = new PIXI.Container();
  const text = new PIXI.Text({ text: ch, style: letterStyle(0xffffff, 0xffffff) });
  text.position.set(m, m);
  c.addChild(text);
  const w = Math.ceil(text.width + m * 2);
  const h = Math.ceil(text.height + m * 2);
  const texture = renderer.generateTexture({ target: c, frame: new PIXI.Rectangle(0, 0, w, h), resolution: 1 });
  const { pixels, width, height } = renderer.extract.pixels(texture);
  let minX = width;
  let maxX = -1;
  let minY = height;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  texture.destroy(true);
  c.destroy({ children: true });
  return { left: minX - m, top: minY - m, bottom: maxY - m, width: maxX - minX + 1 };
}

// ロゴの1文字：厚みの影、本体、下側の影、上側のつやを1つの Container にまとめる
// つやと影は、本体と同じ文字をマスクで上と下だけ見せる。傾き、落下、はずみはこの Container にかける
export class LogoLetter extends PIXI.Container {
  constructor(ch, colors, ref, size) {
    super();
    const t = THEME.title;
    const depth = new PIXI.Text({ text: ch, style: letterStyle(t.depth, t.depth) });
    depth.y = t.depthOffset;
    const body = new PIXI.Text({ text: ch, style: letterStyle(colors.face, t.outline) });
    const shade = new PIXI.Text({ text: ch, style: letterStyle(colors.dark, t.outline) });
    const gloss = new PIXI.Text({ text: ch, style: letterStyle(colors.light, t.outline) });
    const glyphH = ref.bottom - ref.top;
    const wide = t.size * 4;
    const glossMask = new PIXI.Graphics().rect(-wide, ref.top - wide, wide * 3, wide + glyphH * t.glossPart).fill(0xffffff);
    const shadeMask = new PIXI.Graphics().rect(-wide, ref.bottom - glyphH * t.shadePart, wide * 3, wide).fill(0xffffff);
    gloss.mask = glossMask;
    shade.mask = shadeMask;
    this.addChild(depth, body, shade, gloss, glossMask, shadeMask);
    // 回転と拡大は、文字の見える部分の真ん中を中心にする
    this.pivot.set(size.left + size.width / 2, (ref.top + ref.bottom) / 2);
    this.letterWidth = size.width;
  }
}


// 決まった順の乱数（同じ seed なら毎回同じ値）。ひびの形と、かけらの飛び方に使う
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

const easeOutCubic = (k) => 1 - (1 - k) ** 3;

// 各段階の時刻（show() からの経過時間、ミリ秒）
function makeTimeline() {
  const c = CONFIG.startScreen;
  const steps = [];
  let t = c.wallMs + c.openDelayMs;
  for (let i = 0; i < c.openSteps.length; i++) {
    steps.push({ start: t, end: t + c.openStepMs[i], from: i > 0 ? c.openSteps[i - 1] : 0, to: c.openSteps[i], last: i === c.openSteps.length - 1 });
    t += c.openStepMs[i] + (c.openPauseMs[i] ?? 0);
  }
  const openEnd = steps[steps.length - 1].end;
  const logoStart = openEnd;
  const logoLand = logoStart + c.logoPopMs;
  const buttonStart = logoStart + c.logoMs;
  const buttonEnd = buttonStart + c.buttonMs;
  // 画面の揺れ：時刻、強さ、長さ
  const shakes = [
    { at: c.crackAtMs, ...c.impactShake },
    ...steps.map((s) => ({ at: s.start, ...c.stepShake })),
    { at: logoLand, ...c.logoShake },
  ];
  return { steps, openEnd, logoStart, logoLand, buttonStart, buttonEnd, shakes };
}

export class StartScreen {
  // onStart：START を押したとき（クリック、Enter、スペース）に呼ぶ
  constructor(renderer, onStart) {
    this.view = new PIXI.Container();
    this.background = new PIXI.Graphics();
    this.stage = new PIXI.Container(); // 揺れるもの（壁、かけら、ロゴ、ボタン）
    this.wallLayer = new PIXI.Container();
    this.crack = new PIXI.Graphics(); // 割れる前のひびの線
    this.particleLayer = new PIXI.Container();
    this.ring = new PIXI.Graphics(); // ロゴのまわりの衝撃の輪
    this.logo = new PIXI.Sprite(PIXI.Assets.get(CONFIG.startScreen.logo));
    this.logo.anchor.set(0.5);
    this.glow = new PIXI.Graphics(); // ボタンのまわりの柔らかい光
    const glowBlur = new PIXI.BlurFilter({ strength: THEME.startScreen.glowBlur });
    glowBlur.padding = THEME.startScreen.glowBlur * 6; // ぼかしが四角く切れないように、まわりに余白をとる
    this.glow.filters = [glowBlur];
    this.buttonWrap = new PIXI.Container(); // ボタンが出てくるときの大きさ（ボタン自身の大きさはマウスを乗せたときに使う）
    this.button = new BlockButton('START', THEME.button.brass, onStart);
    this.buttonWrap.addChild(this.button);
    this.stage.addChild(this.ring, this.logo, this.glow, this.buttonWrap, this.wallLayer, this.particleLayer);
    this.view.addChild(this.background, this.stage);

    // 途中でクリックしたら、最後の状態まで飛ばす
    this.view.eventMode = 'static';
    this.view.on('pointerdown', () => {
      if (!this.ready) this.skip();
    });

    this.timeline = makeTimeline();
    this.size = { w: 0, h: 0 };
    this.wall = null;
    this.particles = [];
    this.seed = 1;
    this.show();
  }

  // スタート画面を出す。壁からもう一度始める
  show() {
    this.view.visible = true;
    this.ms = 0;
    this.button.hovered = false;
    this.button.pressed = false;
    this.random = makeRandom(this.seed++ * 7919);
    this.clearParticles();
    this.buildWall();
    this.apply();
  }

  hide() {
    this.view.visible = false;
    this.destroyWall();
    this.clearParticles();
  }

  get visible() {
    return this.view.visible;
  }

  // ボタンが出て、押せるようになったか
  get ready() {
    return this.ms >= this.timeline.buttonEnd;
  }

  // アニメーションを最後の状態（ロゴとボタンが出た状態）まで飛ばす
  skip() {
    if (this.ready) return;
    this.ms = this.timeline.buttonEnd;
    this.destroyWall();
    this.clearParticles();
    this.apply();
  }

  // 画面の大きさが変わったとき
  layout(width, height) {
    const t = THEME.startScreen;
    this.size = { w: width, h: height };
    drawVerticalGradient(this.background, width, height, t.background.top, t.background.bottom);
    this.view.hitArea = new PIXI.Rectangle(0, 0, width, height);
    const tex = this.logo.texture;
    this.logoBase = Math.min((height * t.logoHeight) / tex.height, (width * t.logoMaxWidth) / tex.width);
    this.logoY = height * t.logoY;
    this.logo.x = width / 2;
    this.buttonWrap.position.set(width / 2, height * t.buttonY);
    this.glow.position.set(width / 2, height * t.buttonY);
    const b = THEME.button.brass;
    this.glow.clear().roundRect(-b.width / 2 - 26, -b.height / 2 - 22, b.width + 52, b.height + 44, 40).fill(t.glowColor);
    if (this.wall) this.buildWall();
    this.apply();
  }

  // ---- 壁 ----

  // ひびの線：左の画面外から右の画面外まで、石のブロックが欠けたような段のついたギザギザ（px）
  makeCrack(w, h) {
    const t = THEME.startScreen;
    const rnd = makeRandom(4242 + Math.round(w) * 3 + Math.round(h));
    const cy = h / 2;
    const pts = [];
    let x = -60;
    let y = cy + (rnd() * 2 - 1) * t.crackAmp * 0.5;
    pts.push({ x, y });
    while (x < w + 60) {
      x += t.crackStep.min + rnd() * (t.crackStep.max - t.crackStep.min);
      const ny = cy + (rnd() * 2 - 1) * t.crackAmp;
      if (rnd() < 0.65) {
        // 段：横に進んでから縦に欠ける
        pts.push({ x, y });
        pts.push({ x: x + (rnd() * 2 - 1) * 4, y: ny });
      } else {
        // 斜めに割れる
        pts.push({ x, y: ny });
      }
      y = ny;
    }
    return pts;
  }

  // ひびの x の位置での y（px）
  crackY(x) {
    const pts = this.crackPts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (x >= Math.min(a.x, b.x) && x <= Math.max(a.x, b.x) && Math.abs(b.x - a.x) > 1e-6) {
        return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
      }
    }
    return this.size.h / 2;
  }

  // 同じ壁の画像を、上と下それぞれギザギザの形のマスクで切り取って、2枚の壁を作る
  buildWall() {
    this.destroyWall();
    const { w, h } = this.size;
    if (!w) {
      this.wall = { pending: true };
      return;
    }
    const t = THEME.startScreen;
    const c = CONFIG.startScreen;
    const m = Math.max(c.impactShake.px, c.logoShake.px, c.stepShake.px) + 4; // 揺れても端が見えないように、少し大きく敷く
    const tex = PIXI.Assets.get(c.wall);
    // 画面の縦横比に合わせて、すき間なく覆う（はみ出した分は切れる）
    const scale = Math.max((w + m * 2) / tex.width, (h + m * 2) / tex.height);
    this.crackPts = this.makeCrack(w, h);
    const halves = ['top', 'bottom'].map((side) => {
      const half = new PIXI.Container();
      const sprite = new PIXI.Sprite(tex);
      sprite.anchor.set(0.5);
      sprite.scale.set(scale);
      sprite.position.set(w / 2, h / 2);
      const mask = new PIXI.Graphics();
      const edgeY = side === 'top' ? -m - 10 : h + m + 10;
      const poly = [-m - 70, edgeY, w + m + 70, edgeY];
      for (let i = this.crackPts.length - 1; i >= 0; i--) poly.push(this.crackPts[i].x, this.crackPts[i].y);
      mask.poly(poly).fill(0xffffff);
      sprite.mask = mask;
      // 割れたふち：濃い線
      const edge = new PIXI.Graphics();
      edge.moveTo(this.crackPts[0].x, this.crackPts[0].y);
      for (const p of this.crackPts) edge.lineTo(p.x, p.y);
      edge.stroke({ width: t.edgeWidth, color: t.edgeColor, join: 'round' });
      edge.visible = false;
      half.addChild(sprite, mask, edge);
      half.edge = edge;
      return half;
    });
    this.wall = { top: halves[0], bottom: halves[1] };
    this.wallLayer.addChild(halves[0], halves[1], this.crack);
  }

  destroyWall() {
    if (this.wall && !this.wall.pending) {
      this.wall.top.destroy({ children: true });
      this.wall.bottom.destroy({ children: true });
    }
    this.wall = null;
    this.crack.clear();
  }

  // ---- かけらと砂ぼこり ----

  // (x, y) のまわりに、かけらと砂ぼこりを count 個ずつ飛ばす。dir：-1 = 上へ、1 = 下へ、0 = どちらにも
  burst(count, at, dir) {
    const t = THEME.startScreen;
    const rnd = this.random;
    for (let i = 0; i < count; i++) {
      const { x, y } = at();
      const d = dir === 0 ? (rnd() < 0.5 ? -1 : 1) : dir;
      // 石のかけら：角ばった小さな多角形
      const g = new PIXI.Graphics();
      const size = t.chipSize.min + rnd() * (t.chipSize.max - t.chipSize.min);
      const n = 4 + Math.floor(rnd() * 3);
      const poly = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + rnd() * 0.6;
        const r = size * (0.55 + rnd() * 0.45);
        poly.push(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.poly(poly).fill(t.chipColors[Math.floor(rnd() * t.chipColors.length)]);
      g.poly(poly).stroke({ width: 1, color: 0x2a2822, alpha: 0.6 });
      g.position.set(x, y);
      this.particleLayer.addChild(g);
      this.particles.push({
        g, vx: (rnd() * 2 - 1) * 260, vy: d * (80 + rnd() * 340) - 120, vr: (rnd() * 2 - 1) * 12,
        life: 600 + rnd() * 500, age: 0, gravity: t.gravity, drag: 0, grow: 0,
      });
      // 砂ぼこり：やわらかい丸。ゆっくり広がって消える
      const dust = new PIXI.Graphics();
      const ds = t.dustSize.min + rnd() * (t.dustSize.max - t.dustSize.min);
      dust.circle(0, 0, ds).fill({ color: t.dustColor, alpha: 0.55 });
      dust.position.set(x + (rnd() * 2 - 1) * 10, y + (rnd() * 2 - 1) * 6);
      this.particleLayer.addChild(dust);
      this.particles.push({
        g: dust, vx: (rnd() * 2 - 1) * 110, vy: d * (20 + rnd() * 90) - 30, vr: 0,
        life: 500 + rnd() * 600, age: 0, gravity: 60, drag: 2.2, grow: 1.4,
      });
    }
  }

  updateParticles(dtMs) {
    const dt = dtMs / 1000;
    let keep = 0;
    for (const p of this.particles) {
      p.age += dtMs;
      if (p.age >= p.life) {
        p.g.destroy();
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.g.x += p.vx * dt;
      p.g.y += p.vy * dt;
      p.g.rotation += p.vr * dt;
      const k = p.age / p.life;
      p.g.alpha = 1 - k * k;
      if (p.grow) p.g.scale.set(1 + p.grow * k);
      this.particles[keep++] = p;
    }
    this.particles.length = keep;
  }

  clearParticles() {
    for (const p of this.particles) p.g.destroy();
    this.particles.length = 0;
  }

  // ---- 時刻ごとの状態 ----

  // ひびのまわりのどこか（開いた上下の壁のふち）
  crackPoint(offset) {
    const x = this.random() * this.size.w;
    return { x, y: this.crackY(x) + offset };
  }

  // 開いた割合（画面の高さに対する、上下それぞれの動いた距離）
  openAt(ms) {
    let pos = 0;
    for (const s of this.timeline.steps) {
      if (ms < s.start) break;
      const k = Math.min(1, (ms - s.start) / (s.end - s.start));
      // 1回目と2回目：少し進んで、引っかかって止まる。3回目：だんだん速く、一気に画面の外へ
      const e = s.last ? k ** 2.2 : easeOutCubic(k);
      pos = s.from + (s.to - s.from) * e;
    }
    return pos;
  }

  // 前のフレームから今までに過ぎた出来事（かけらを飛ばす）
  fireEvents(from, to) {
    const c = CONFIG.startScreen;
    const t = THEME.startScreen;
    const tl = this.timeline;
    const passed = (at) => from < at && at <= to;
    if (!this.wall || this.wall.pending) return;
    if (passed(c.crackAtMs)) this.burst(t.crackChips, () => this.crackPoint(0), 0);
    for (const s of tl.steps) {
      if (!passed(s.start)) continue;
      const pos = s.from * this.size.h;
      this.burst(t.stepChips, () => this.crackPoint(-pos), -1);
      this.burst(t.stepChips, () => this.crackPoint(pos), 1);
    }
  }

  // 画面の揺れ（px）：揺れの出来事ごとに、だんだん弱くなる
  shakeAt(ms) {
    let x = 0;
    let y = 0;
    for (const s of this.timeline.shakes) {
      const k = (ms - s.at) / s.ms;
      if (k < 0 || k >= 1) continue;
      const a = s.px * (1 - k) ** 2;
      x += a * Math.sin(ms * 0.13 + s.at) * Math.cos(ms * 0.047);
      y += a * Math.cos(ms * 0.11 + s.at * 0.7) * Math.sin(ms * 0.061 + 1.3);
    }
    return { x, y };
  }

  // 今の時刻（this.ms）の見た目にする
  apply() {
    const { w, h } = this.size;
    if (!w) return;
    const c = CONFIG.startScreen;
    const t = THEME.startScreen;
    const tl = this.timeline;
    const ms = this.ms;

    // 揺れ
    const sh = this.shakeAt(ms);
    this.stage.position.set(sh.x, sh.y);

    // 壁：ひびが走り、上下に開く。開ききったら壊す
    if (this.wall && !this.wall.pending) {
      if (ms >= tl.openEnd) {
        this.destroyWall();
        this.clearParticles();
      } else {
        const pos = this.openAt(ms) * h;
        this.wall.top.y = -pos;
        this.wall.bottom.y = pos;
        const split = ms >= tl.steps[0].start;
        this.wall.top.edge.visible = split;
        this.wall.bottom.edge.visible = split;
        this.drawCrack(split ? 0 : Math.min(1, Math.max(0, (ms - c.crackAtMs) / c.crackGrowMs)), ms >= c.crackAtMs && !split);
      }
    }

    // ロゴ：少し大きい状態から一気に縮んで止まる。そのあとふわふわ
    this.logo.visible = ms >= tl.logoStart;
    if (this.logo.visible) {
      const k = Math.min(1, (ms - tl.logoStart) / c.logoPopMs);
      const s = c.logoScaleFrom + (1 - c.logoScaleFrom) * k * k;
      this.logo.scale.set(this.logoBase * s);
      this.logo.alpha = Math.min(1, k * 3);
      const floatMs = Math.max(0, ms - tl.logoLand);
      this.logo.y = this.logoY + Math.sin((floatMs / c.floatPeriodMs) * Math.PI * 2) * c.floatPx;
    }

    // 衝撃の輪：ロゴが止まった瞬間から広がって消える
    const rk = (ms - tl.logoLand) / c.ringMs;
    this.ring.clear();
    if (rk >= 0 && rk < 1) {
      const logoH = this.logo.texture.height * this.logoBase;
      const r = logoH * (t.ringFrom + (t.ringTo - t.ringFrom) * easeOutCubic(rk));
      this.ring.circle(w / 2, this.logoY, r).stroke({ width: t.ringWidth * (1 - rk * 0.7), color: t.ringColor, alpha: (1 - rk) * 0.9 });
      this.ring.circle(w / 2, this.logoY, r * 0.94).stroke({ width: t.ringWidth * 2.2 * (1 - rk), color: t.ringColor, alpha: (1 - rk) * 0.25 });
    }

    // START ボタン：小さい状態から、少し大きくなりすぎてから戻る（弾むように）。押せるのは出たあとから
    const bk = (ms - tl.buttonStart) / c.buttonMs;
    this.buttonWrap.visible = bk >= 0;
    if (bk >= 0) {
      const s = bk >= 1 ? 1 : 1 - Math.exp(-5 * bk) * Math.cos(2.5 * Math.PI * bk);
      this.buttonWrap.scale.set(Math.max(0.001, s));
    }
    this.button.eventMode = this.ready ? 'static' : 'none';

    // ボタンのまわりの柔らかい光：ふわっと広がって消える
    const gk = (ms - tl.buttonStart) / c.glowMs;
    this.glow.visible = gk >= 0 && gk < 1;
    if (this.glow.visible) {
      this.glow.scale.set(0.7 + 0.6 * easeOutCubic(gk));
      this.glow.alpha = t.glowAlpha * Math.sin(Math.PI * gk);
    }
  }

  // 割れる前のひび：真ん中から左右へ progress（0〜1）まで走る
  drawCrack(progress, visible) {
    const g = this.crack.clear();
    if (!visible || progress <= 0) return;
    const t = THEME.startScreen;
    const { w } = this.size;
    const reach = progress * (w / 2 + 80);
    const pts = this.crackPts.filter((p) => Math.abs(p.x - w / 2) <= reach);
    if (pts.length < 2) return;
    const line = (dy, width, color, alpha) => {
      g.moveTo(pts[0].x, pts[0].y + dy);
      for (const p of pts) g.lineTo(p.x, p.y + dy);
      g.stroke({ width, color, alpha, join: 'round', cap: 'round' });
    };
    line(t.crackWidth * 0.5, t.crackWidth * 0.6, t.crackLight, 0.6); // 下側の明るいふち
    line(0, t.crackWidth, t.crackColor, 1);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    if (!this.view.visible) return;
    if (this.wall && this.wall.pending && this.size.w) this.buildWall();
    const from = this.ms;
    this.ms += dtMs;
    this.fireEvents(from, this.ms);
    this.updateParticles(dtMs);
    this.apply();
    this.button.update(dtMs);
  }
}
