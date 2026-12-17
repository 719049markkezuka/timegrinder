import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { ImageButton, imageButtonSize, drawVerticalGradient } from './gloss.js';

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
    this.button = new ImageButton(CONFIG.buttons.start, onStart);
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
    this.crackSeed = 1000 + Math.floor(Math.random() * 1e9); // 割れ目の形は、開いたときに1回だけ決める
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
    const b = imageButtonSize(CONFIG.buttons.start);
    this.glow.clear().roundRect(-b.width / 2 - 26, -b.height / 2 - 22, b.width + 52, b.height + 44, 40).fill(t.glowColor);
    if (this.wall) this.buildWall();
    this.apply();
  }

  // ---- 壁 ----

  // 割れ目の線（px）。左の画面外から右の画面外まで
  // - 主な通り道は、画面の真ん中の高さに合わせた壁の横の目地（y0）
  // - ところどころで小さな石の縦の目地に沿って上か下に1段ずれ、少し横に進んでから戻る（階段のような段差）
  // - 何か所かでは目地を外れて、石を斜めに割って横切る
  // - 大きな曲がりの上に、小さく不規則なガタつきを重ねる（点の間隔と振れ幅はランダム。ところどころで急に折れる）
  makeCrack(w, y0, rnd) {
    const c = CONFIG.startScreen.crack;
    const between = ([a, b]) => a + rnd() * (b - a);
    const sign = () => (rnd() < 0.5 ? -1 : 1);

    // 1. 大まかな道すじ（角の点）：目地に沿う横の線、段差、斜めの割れ
    const macro = [{ x: -70, y: y0, kind: 'joint' }];
    let x = -70;
    let level = 0;
    while (x < w + 70) {
      const r = rnd();
      if (level === 0) {
        if (r < 0.55) {
          x += between(c.jointRun);
          macro.push({ x, y: y0, kind: 'joint' });
        } else if (r < 0.8) {
          level = sign() * between(c.stepHeight); // 縦の目地に沿って1段ずれる
          macro.push({ x: x + (rnd() * 2 - 1) * 2, y: y0 + level, kind: 'step' });
        } else {
          level = sign() * between(c.diagonalRise); // 石を斜めに割る
          x += between(c.diagonalRun);
          macro.push({ x, y: y0 + level, kind: 'diagonal' });
        }
      } else {
        x += between(c.levelRun); // ずれた高さで少し横に進む
        macro.push({ x, y: y0 + level, kind: 'joint' });
        level = 0;
        if (rnd() < 0.6) {
          macro.push({ x: x + (rnd() * 2 - 1) * 2, y: y0, kind: 'step' }); // 縦の目地で戻る
        } else {
          x += between(c.diagonalRun);
          macro.push({ x, y: y0, kind: 'diagonal' }); // 斜めに割って戻る
        }
      }
    }

    // 2. 細かい点：角と角の間を、ランダムな間隔で細かく分け、ゆるやかな曲がりと小さなガタつきを足す
    const pts = [{ x: macro[0].x, y: macro[0].y }];
    let wobble = 0; // ガタつき（前の点から少しずつ変わる。同じ形の繰り返しにしない）
    for (let i = 1; i < macro.length; i++) {
      const a = macro[i - 1];
      const b = macro[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      const nx = -dy / len; // 線に直角な向き
      const ny = dx / len;
      const bow = (b.kind === 'step' ? 0.25 : 1) * c.bend * (rnd() * 2 - 1); // この区間の大きな曲がり
      let d = 0;
      while (true) {
        d += between([c.detailMin, c.detailMax]);
        if (d >= len) break;
        const t = d / len;
        wobble = wobble * 0.55 + (rnd() * 2 - 1) * c.jitter;
        let off = bow * Math.sin(Math.PI * t) + wobble;
        if (rnd() < c.kinkChance) off += sign() * c.kink * (0.6 + rnd() * 0.4); // ところどころ急に折れる
        pts.push({ x: a.x + dx * t + nx * off, y: a.y + dy * t + ny * off });
      }
      pts.push({ x: b.x, y: b.y });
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

  // 割れ目のふちの欠け：上下どちらかの側の、小さな三角や不規則な形
  // 欠けた部分は、その側の壁から切り取られ、壁が開くときにかけらとして落ちる
  // 戻り値：{ side（-1 = 上の壁、1 = 下の壁）, from, to（割れ目の点の番号）, apex（欠けの奥の点。1〜2個）}
  makeChips(pts, w, rnd) {
    const c = CONFIG.startScreen.crack;
    const between = ([a, b]) => a + rnd() * (b - a);
    const chips = [];
    const used = [];
    for (let tries = 0; chips.length < c.chips && tries < c.chips * 20; tries++) {
      const from = Math.floor(rnd() * (pts.length - 2));
      if (pts[from].x < 20 || pts[from].x > w - 20) continue; // 画面の中だけ
      // 欠けの幅だけ、割れ目の点を進める
      const width = between(c.chipWidth);
      let to = from + 1;
      while (to < pts.length - 1 && Math.hypot(pts[to].x - pts[from].x, pts[to].y - pts[from].y) < width) to++;
      if (to - from < 2) continue;
      if (Math.abs(pts[to].x - pts[from].x) < width * 0.5) continue; // 縦の段差の上は避ける
      if (used.some(([a, b]) => from <= b + 2 && to >= a - 2)) continue; // ほかの欠けと重ねない
      const side = rnd() < 0.5 ? -1 : 1;
      const a = pts[from];
      const b = pts[to];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      let nx = -dy / len;
      let ny = dx / len;
      if (Math.sign(ny) !== side) {
        nx = -nx;
        ny = -ny;
      }
      // 奥の点：1個なら三角、2個なら不規則な四角
      const apex = [];
      const n = rnd() < 0.55 ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const t = n === 1 ? 0.3 + rnd() * 0.4 : (k === 0 ? 0.15 + rnd() * 0.3 : 0.55 + rnd() * 0.3);
        const depth = between(c.chipDepth) * (n === 2 ? 0.8 + rnd() * 0.4 : 1);
        apex.push({ x: a.x + dx * t + nx * depth, y: a.y + dy * t + ny * depth });
      }
      chips.push({ side, from, to, apex });
      used.push([from, to]);
    }
    chips.sort((p, q) => p.from - q.from);
    return chips;
  }

  // 片側の壁のふちの線：割れ目の線のうち、その側の欠けの部分を、欠けの奥の点を通るように回り込む
  // 欠けの形は、このふちの線と割れ目の線の間（すき間も重なりもない）
  edgeLine(pts, chips, side) {
    const out = [];
    let i = 0;
    for (const chip of chips) {
      if (chip.side !== side) continue;
      while (i <= chip.from) out.push(pts[i++]);
      out.push(...chip.apex);
      i = chip.to;
    }
    while (i < pts.length) out.push(pts[i++]);
    return out;
  }

  // 割れ目から上下に枝分かれする細いひび（短く、細かく折れ曲がる）
  makeBranches(pts, w, rnd) {
    const c = CONFIG.startScreen.crack;
    const between = ([a, b]) => a + rnd() * (b - a);
    const branches = [];
    for (let tries = 0; branches.length < c.branches && tries < c.branches * 20; tries++) {
      const p = pts[Math.floor(rnd() * pts.length)];
      if (p.x < 30 || p.x > w - 30) continue;
      const side = rnd() < 0.5 ? -1 : 1;
      const length = between(c.branchLength);
      let angle = (side < 0 ? -Math.PI / 2 : Math.PI / 2) + (rnd() * 2 - 1) * 0.9;
      const line = [{ x: p.x, y: p.y }];
      let d = 0;
      let q = { x: p.x, y: p.y };
      while (d < length) {
        const s = between([c.detailMin, c.detailMax]);
        angle += (rnd() * 2 - 1) * 0.5;
        q = { x: q.x + Math.cos(angle) * s, y: q.y + Math.sin(angle) * s };
        line.push(q);
        d += s;
      }
      branches.push({ side, x: p.x, line });
    }
    return branches;
  }

  // 壁を作る：同じ壁の画像を、上と下それぞれ割れ目の線で作ったマスクで切り取る。欠けの部分は別のかけらにする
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

    // 壁の画像の横の目地を、画面の真ん中の高さに合わせる。上下と左右がすき間なく覆われる大きさにする
    const joints = c.crack.joints.map((j) => (j / c.crack.imageSize) * tex.height);
    const joint = joints.reduce((best, j) => (Math.min(j, tex.height - j) > Math.min(best, tex.height - best) ? j : best));
    const room = Math.min(joint, tex.height - joint); // 目地から画像の上か下の端までの短いほう
    const scale = Math.max((w + m * 2) / tex.width, (h / 2 + m) / room);
    const y0 = h / 2;
    const placeSprite = (sprite) => {
      sprite.anchor.set(0.5, joint / tex.height);
      sprite.scale.set(scale);
      sprite.position.set(w / 2, y0);
    };

    // 割れ目の形は、スタート画面を開いたときの seed で決まる（開くたびに変わらない）
    const rnd = makeRandom(this.crackSeed);
    const pts = this.makeCrack(w, y0, rnd);
    const chips = this.makeChips(pts, w, rnd);
    const branches = this.makeBranches(pts, w, rnd);
    this.crackPts = pts;

    const strokeLine = (g, line, dy, width, color, alpha = 1) => {
      g.moveTo(line[0].x, line[0].y + dy);
      for (const p of line) g.lineTo(p.x, p.y + dy);
      g.stroke({ width, color, alpha, join: 'round', cap: 'round' });
    };

    // 上の壁と下の壁
    const halves = [-1, 1].map((side) => {
      const half = new PIXI.Container();
      const sprite = new PIXI.Sprite(tex);
      placeSprite(sprite);
      const line = this.edgeLine(pts, chips, side);
      const outer = side < 0 ? -m - 10 : h + m + 10;
      const poly = [-m - 80, outer, w + m + 80, outer];
      for (let i = line.length - 1; i >= 0; i--) poly.push(line[i].x, line[i].y);
      const mask = new PIXI.Graphics().poly(poly).fill(0xffffff);
      sprite.mask = mask;
      // 割れたふち：細く暗い影の線と、その内側（石の側）に細く明るい線。開き始めてから見せる
      const edge = new PIXI.Graphics();
      strokeLine(edge, line, 0, t.edgeWidth, t.edgeColor);
      strokeLine(edge, line, side * (t.edgeWidth * 0.5 + t.edgeLightGap), t.edgeLightWidth, t.edgeLight, t.edgeLightAlpha);
      edge.visible = false;
      // 枝分かれした細いひび（その側の壁に付いて動く）
      const cracks = branches.filter((b) => b.side === side).map((b) => {
        const g = new PIXI.Graphics();
        strokeLine(g, b.line, 0, t.branchWidth, t.crackColor, 0.9);
        g.visible = false;
        g.branchX = b.x;
        return g;
      });
      half.addChild(sprite, mask, ...cracks, edge);
      half.edge = edge;
      half.cracks = cracks;
      return half;
    });

    // 欠けたかけら：割れ目の線と、その側のふちの線の間の形。開き始めたら落ちる
    const pieces = chips.map((chip) => {
      const piece = new PIXI.Container();
      const sprite = new PIXI.Sprite(tex);
      placeSprite(sprite);
      const shape = [pts[chip.from], ...chip.apex, ...pts.slice(chip.from + 1, chip.to + 1).reverse()];
      const flat = shape.flatMap((p) => [p.x, p.y]);
      const mask = new PIXI.Graphics().poly(flat).fill(0xffffff);
      sprite.mask = mask;
      const edge = new PIXI.Graphics().poly(flat).stroke({ width: 1.5, color: t.edgeColor, alpha: 0.8 });
      edge.visible = false;
      // 回転は、かけらの真ん中を中心にする
      const cx = shape.reduce((s, p) => s + p.x, 0) / shape.length;
      const cy = shape.reduce((s, p) => s + p.y, 0) / shape.length;
      piece.pivot.set(cx, cy);
      piece.position.set(cx, cy);
      piece.addChild(sprite, mask, edge);
      piece.edge = edge;
      piece.fall = { vx: (rnd() * 2 - 1) * 70, vy: chip.side < 0 ? 40 : 0, vr: (rnd() * 2 - 1) * 5, started: false };
      return piece;
    });

    this.wall = { top: halves[0], bottom: halves[1], pieces };
    this.wallLayer.addChild(halves[0], halves[1], ...pieces, this.crack);
  }

  destroyWall() {
    if (this.wall && !this.wall.pending) {
      this.wall.top.destroy({ children: true });
      this.wall.bottom.destroy({ children: true });
      for (const p of this.wall.pieces) p.destroy({ children: true });
    }
    this.wall = null;
    this.crack.clear();
  }

  // 欠けたかけらを落とす（開き始めてから。dtMs は ticker.deltaMS）
  updatePieces(dtMs) {
    if (!this.wall || this.wall.pending || this.ms < this.timeline.steps[0].start) return;
    const dt = dtMs / 1000;
    for (const p of this.wall.pieces) {
      p.edge.visible = true;
      p.fall.vy += THEME.startScreen.gravity * dt;
      p.x += p.fall.vx * dt;
      p.y += p.fall.vy * dt;
      p.rotation += p.fall.vr * dt;
    }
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
        // ひびは「ガン」の瞬間に入り、真ん中から左右へ走る。枝分かれした細いひびも、ひびが届いたところから見せる
        const grow = Math.min(1, Math.max(0, (ms - c.crackAtMs) / c.crackGrowMs));
        const reach = ms >= c.crackAtMs ? grow * (w / 2 + 80) : -1;
        for (const half of [this.wall.top, this.wall.bottom]) {
          for (const g of half.cracks) g.visible = Math.abs(g.branchX - w / 2) <= reach;
        }
        this.drawCrack(split ? 0 : grow, ms >= c.crackAtMs && !split);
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
    line(t.crackWidth * 0.5 + 1, t.edgeLightWidth, t.crackLight, 0.6); // 下側の明るいふち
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
    this.updatePieces(dtMs);
    this.apply();
    this.button.update(dtMs);
  }
}
