import { CONFIG } from './config.js';
import { Score } from './score.js';
import { THEME, roundText, monoText, drawGlossyPanel } from './theme.js';

// 宇宙船のコックピット：窓の外の宇宙と惑星、窓、装置、計器盤とモニター
// 配置の大きさは config.js、色や線の太さ、文字は theme.js
// 時間はすべて performance.now() と ticker の deltaMS から計算し、フレーム数では数えない
const TAU = Math.PI * 2;
const C = CONFIG.cockpit;
const T = THEME;

// 同じ並びを毎回作るための、決まった順の乱数
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class Cockpit {
  // renderer は、重なりの多い絵を一度だけ画像にして軽くするために使う
  constructor(renderer) {
    this.renderer = renderer;
    // 奥：窓の外の宇宙、惑星、装置（ボールや演出より後ろ）
    this.back = new PIXI.Container();
    this.space = new PIXI.Sprite(); // 放射状のグラデーションと星（一度だけ画像にしたもの）
    this.twinkles = new PIXI.Graphics(); // 瞬く星ときらめき（加算合成）
    this.twinkles.blendMode = 'add';
    this.planet = new PIXI.Container();
    this.device = new PIXI.Graphics();
    this.deviceGlow = new PIXI.Graphics();
    this.deviceGlow.blendMode = 'add';
    this.back.addChild(this.space, this.twinkles, this.planet, this.device, this.deviceGlow);

    // 手前：窓の枠、柱、計器盤、モニター（ボールや演出より前）
    this.front = new PIXI.Container();
    this.frame = new PIXI.Sprite(); // 窓の枠と柱（一度だけ画像にしたもの）
    this.panel = new PIXI.Sprite(); // 計器盤とモニター（一度だけ画像にしたもの）
    this.lights = new PIXI.Graphics(); // ランプとゲージの光（加算合成）
    this.lights.blendMode = 'add';
    this.front.addChild(this.frame, this.panel, this.lights);

    // モニターの文字：項目名は太く丸い字、数字は幅のそろう字
    this.rows = ['経過時間', '光の距離', '地球周回'].map((label) => {
      const labelText = new PIXI.Text({ text: label, style: roundText(T.size.label, T.text.label) });
      const valueText = new PIXI.Text({ text: '', style: monoText(T.size.value) });
      this.front.addChild(labelText, valueText);
      return { labelText, valueText };
    });
    this.stageLabel = new PIXI.Text({ text: '段階', style: roundText(T.size.label, T.text.label) });
    this.stageLabel.anchor.set(0.5);
    this.stageValue = new PIXI.Text({ text: '1', style: monoText(T.size.stageValue) });
    this.stageValue.anchor.set(0.5);
    this.front.addChild(this.stageLabel, this.stageValue);

    // 前のショットと縮尺
    this.shotText = new PIXI.Text({ text: '前のショット：まだありません', style: roundText(T.size.info, T.text.cyan) });
    this.shotText.anchor.set(0.5, 0);
    const d = CONFIG.shot.scaleDenominator.toLocaleString('ja-JP');
    this.scaleText = new PIXI.Text({
      text: `縮尺 1/${d}（光の距離 ${d} km → ボールの速さ 1 px/秒）`,
      style: roundText(T.size.info, T.text.cyan),
    });
    this.scaleText.anchor.set(0.5, 0);
    this.front.addChild(this.shotText, this.scaleText);

    // ホール番号、パー、打数（モニターの右上）
    this.strokesText = new PIXI.Text({ text: '', style: roundText(T.size.holeInfo, T.text.yellow) });
    this.strokesText.anchor.set(1, 0);
    this.front.addChild(this.strokesText);

    // HOLE の始まりやゴールの知らせ（モニターの数字の上に重ねる）
    this.goalView = new PIXI.Container();
    this.goalBack = new PIXI.Graphics();
    this.goalTitle = new PIXI.Text({ text: 'GOAL', style: roundText(T.size.banner, T.text.yellow) });
    this.goalTitle.anchor.set(0.5);
    this.goalDetail = new PIXI.Text({ text: '', style: roundText(T.size.bannerDetail, T.text.white, { align: 'center' }) });
    this.goalDetail.anchor.set(0.5);
    this.goalView.addChild(this.goalBack, this.goalTitle, this.goalDetail);
    this.goalView.visible = false;
    this.front.addChild(this.goalView);

    // 9ホール分のスコアカード（窓の中央に重ねる）
    this.scorecard = new PIXI.Container();
    this.scorecard.visible = false;
    this.front.addChild(this.scorecard);

    this.lamps = [];
    this.stars = [];
    this.sparkles = [];
    this.gauge = null;
    this.planetParts = null;
    this.planetMs = 0; // 惑星の回転のための経過時間（deltaMS で足していく）
  }

  // 画面の大きさから配置を決める。ボールが動ける範囲（窓の中）と、装置の上の位置を返す
  layout(width, height) {
    const f = C.frameWidth;
    const winBottom = Math.round(height * C.windowHeightRatio);
    this.width = width;
    this.height = height;
    this.bounds = { left: f, top: f, right: width - f, bottom: winBottom - f };

    this.drawSpace();
    this.buildPlanet();
    this.drawFrame(winBottom);
    this.placeDevice();
    this.drawPanel(winBottom);
    return { bounds: this.bounds, home: this.home };
  }

  // ---- 窓の外 ----

  // 中心の明るい青紫から、外側の深い紫へ広がる放射状のグラデーションと、小さな星
  drawSpace() {
    const s = T.space;
    const { left, top, right, bottom } = this.bounds;
    const w = right - left;
    const h = bottom - top;
    const cx = left + w / 2;
    const cy = top + h * s.centerY;
    const maxR = Math.hypot(w, h) * 0.6;
    const g = new PIXI.Graphics();

    g.rect(0, 0, this.width, bottom + 2).fill(s.outer);
    // 左側に明るい紫をにじませる
    for (let i = s.rings; i >= 1; i--) {
      const t = i / s.rings;
      g.circle(left + w * 0.15, top + h * 0.2, maxR * 0.7 * t).fill({ color: s.side, alpha: 0.035 * (1 - t) });
    }
    // 中心ほど明るい青紫を重ねる
    for (let i = s.rings; i >= 1; i--) {
      const t = i / s.rings;
      g.circle(cx, cy, maxR * t).fill({ color: s.inner, alpha: 0.05 * (1 - t) + 0.004 });
    }

    // 星：決まった並びで散らし、一部は瞬かせる
    const rand = seeded(7);
    this.stars = [];
    for (let i = 0; i < s.starCount; i++) {
      const x = left + rand() * w;
      const y = top + rand() * h;
      const r = rand() < 0.85 ? 0.7 + rand() * 0.7 : 1.6;
      if (rand() < s.twinkleRatio) {
        const p = s.twinklePeriodMs;
        this.stars.push({ x, y, r: r + 0.4, period: p.min + rand() * (p.max - p.min), phase: rand() });
      } else {
        g.circle(x, y, r).fill({ color: 0xffffff, alpha: 0.35 + rand() * 0.5 });
      }
    }
    this.sparkles = [];
    for (let i = 0; i < s.sparkleCount; i++) {
      this.sparkles.push({
        x: left + w * (0.08 + rand() * 0.84),
        y: top + h * (0.06 + rand() * 0.5),
        size: 5 + rand() * 5,
        period: 2500 + rand() * 3000,
        phase: rand(),
      });
    }

    // 円を何重にも重ねた絵は毎フレーム描くと重いので、一度だけ画像にする
    this.bake(this.space, g, new PIXI.Rectangle(0, 0, this.width, bottom + 2));
  }

  // Graphics を一度だけ画像にして、Sprite に貼る（前の画像は捨てる）
  bake(sprite, graphics, frame) {
    const old = sprite.texture;
    sprite.texture = this.renderer.generateTexture({ target: graphics, frame, antialias: true });
    sprite.position.set(frame.x, frame.y);
    if (old && old !== PIXI.Texture.EMPTY) old.destroy(true);
    graphics.destroy();
  }

  // 惑星の中心から見た四角い範囲
  squareAround(size) {
    return new PIXI.Rectangle(-size, -size, size * 2, size * 2);
  }

  // 窓の左下の端に、一部だけ見える惑星（海、陸、雲、光と影、大気の光）
  buildPlanet() {
    const p = T.planet;
    const { left, top, bottom } = this.bounds;
    const R = (bottom - top) * p.radiusRatio;
    const cx = left + R * p.offsetX;
    const cy = bottom + R * p.offsetY;

    // 前の惑星を片づける（同じ画像を2枚で使っているので、画像は1回だけ捨てる）
    const textures = new Set();
    const collect = (c) => {
      if (c instanceof PIXI.Sprite && c.texture !== PIXI.Texture.EMPTY) textures.add(c.texture);
      c.children?.forEach(collect);
    };
    this.planet.children.forEach(collect);
    if (this.planetParts) this.planetParts.holder.children.forEach(collect);
    this.planet.removeChildren().forEach((c) => c.destroy({ children: true }));
    if (this.planetParts) this.planetParts.holder.destroy({ children: true });
    textures.forEach((t) => t.destroy(true));
    this.planet.position.set(cx, cy);

    // 大気の光：輪郭のまわりに薄い青をにじませる（外へ行くほど薄い輪を重ねる）
    // ぼかしのフィルターは毎フレーム重いので、輪を重ねてにじみを表す
    const atmosphere = new PIXI.Graphics();
    const layers = p.atmosphereLayers;
    for (let i = 0; i < layers; i++) {
      const t = i / layers;
      atmosphere.circle(0, 0, R + 2 + t * p.atmosphereWidth * 2)
        .stroke({ width: (p.atmosphereWidth * 2) / layers + 1, color: p.atmosphere, alpha: 0.5 * (1 - t) ** 2 });
    }
    const atmosphereSprite = new PIXI.Sprite();
    this.bake(atmosphereSprite, atmosphere, this.squareAround(R + p.atmosphereWidth * 2 + 6));
    atmosphereSprite.blendMode = 'add';

    // 球の中身（丸く切り抜く）
    const body = new PIXI.Container();
    const mask = new PIXI.Graphics().circle(0, 0, R).fill(0xffffff);
    body.mask = mask;

    const ocean = new PIXI.Graphics();
    ocean.circle(0, 0, R).fill(p.ocean);
    ocean.circle(R * 0.25, R * 0.25, R * 0.8).fill({ color: p.oceanDeep, alpha: 0.35 });

    // 陸と雲は横に長い帯に描き、横に流して回っているように見せる
    const stripW = R * 4;
    const land = this.makeStrip(stripW, R, 11, (g, rand, x0) => {
      for (let i = 0; i < 9; i++) {
        const x = x0 + rand() * stripW;
        const y = (rand() * 1.6 - 0.8) * R;
        const size = R * (0.1 + rand() * 0.16);
        this.blob(g, x, y, size, rand, p.land, p.landDark);
        // 大陸のまわりに小さな島
        if (rand() < 0.6) this.blob(g, x + size * 1.6, y + size * (rand() - 0.5), size * 0.35, rand, p.land, p.landDark);
      }
    });
    const clouds = this.makeStrip(stripW, R, 23, (g, rand, x0) => {
      for (let i = 0; i < 14; i++) {
        const x = x0 + rand() * stripW;
        const y = (rand() * 1.8 - 0.9) * R;
        const len = R * (0.2 + rand() * 0.4);
        g.ellipse(x, y, len, R * (0.03 + rand() * 0.04)).fill({ color: p.cloud, alpha: p.cloudAlpha * (0.5 + rand() * 0.5) });
      }
    });

    // 光の当たる側（窓の中心の方向、右上）を明るく、反対側を暗くする
    // 明るい側の円を少しずつ大きくしながら暗い層を重ね、境目をなめらかにする
    const shade = new PIXI.Graphics();
    const lx = R * p.lightX;
    const ly = -R * p.lightY;
    for (let i = 0; i < p.shadeLayers; i++) {
      const t = i / (p.shadeLayers - 1);
      shade.circle(0, 0, R * 1.2).fill({ color: 0x050018, alpha: p.shadeAlpha / p.shadeLayers });
      shade.circle(lx, ly, R * (0.85 + t * p.shadeSoftness)).cut();
    }
    for (let i = 0; i < 8; i++) {
      const t = i / 8;
      shade.circle(lx * 0.8, ly * 0.8, R * 0.6 * (1 - t)).fill({ color: 0xffffff, alpha: 0.03 });
    }
    // 影とつやは動かないので、一度だけ画像にする
    const shadeSprite = new PIXI.Sprite();
    this.bake(shadeSprite, shade, this.squareAround(R));

    body.addChild(ocean, land.view, clouds.view, shadeSprite);

    // 丸く切り抜く処理は重いので、毎フレームではなく、ときどき画像に描き直して、その画像を表示する
    const size = Math.ceil(R * 2) + 2;
    const holder = new PIXI.Container();
    const inner = new PIXI.Container();
    inner.position.set(size / 2, size / 2);
    inner.addChild(body, mask);
    holder.addChild(inner);
    const target = PIXI.RenderTexture.create({ width: size, height: size, antialias: true });
    const bodySprite = new PIXI.Sprite(target);
    bodySprite.anchor.set(0.5);

    this.planet.addChild(atmosphereSprite, bodySprite);
    this.planetParts = { land, clouds, stripW, holder, target, sinceRedrawMs: 0 };
    this.animate(0);
    this.renderPlanet();
  }

  // 横に流す帯：同じ絵を2枚並べ、つなぎ目が見えないようにする
  makeStrip(stripW, R, seed, draw) {
    // 帯の絵を左右にもずらして3回描き、はしで切れた形が反対のはしにつながるようにしてから、
    // 帯1枚分を一度だけ画像にする。その画像を2枚並べて横に流す
    const g = new PIXI.Graphics();
    for (const shift of [-stripW, 0, stripW]) {
      const part = new PIXI.Graphics();
      draw(part, seeded(seed), 0);
      part.x = shift;
      g.addChild(part);
    }
    const holder = new PIXI.Container();
    holder.addChild(g);
    const texture = this.renderer.generateTexture({
      target: holder,
      frame: new PIXI.Rectangle(0, -R * 1.2, stripW, R * 2.4),
      antialias: true,
    });
    holder.destroy({ children: true });
    const view = new PIXI.Container();
    for (const copy of [0, 1]) {
      const sprite = new PIXI.Sprite(texture);
      sprite.position.set(copy * stripW, -R * 1.2);
      view.addChild(sprite);
    }
    view.x = -R * 2;
    return { view, baseX: -R * 2 };
  }


  // 丸みのある陸の形
  blob(g, x, y, size, rand, color, dark) {
    const pts = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const r = size * (0.65 + rand() * 0.5);
      pts.push(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 0.8);
    }
    g.poly(pts).fill(color);
    g.circle(x + size * 0.25, y + size * 0.2, size * 0.35).fill({ color: dark, alpha: 0.6 });
  }

  // ---- 窓の枠と柱 ----

  drawFrame(winBottom) {
    const m = T.metal;
    const { width } = this;
    const f = C.frameWidth;
    const b = C.cornerBevel;
    const { left, top, right, bottom } = this.bounds;
    const g = new PIXI.Graphics();

    // 枠：上・左・右・下
    g.rect(0, 0, width, top).fill(m.base);
    g.rect(0, 0, left, winBottom).fill(m.base);
    g.rect(right, 0, width - right, winBottom).fill(m.base);
    g.rect(0, bottom, width, winBottom - bottom).fill(m.base);
    g.poly([left, top, left + b, top, left, top + b]).fill(m.base);
    g.poly([right, top, right - b, top, right, top + b]).fill(m.base);
    // 枠の上側のつやと、下側の影
    g.rect(0, 0, width, 5).fill({ color: 0xffffff, alpha: T.gloss.alpha });
    g.rect(0, bottom + (winBottom - bottom) * 0.55, width, (winBottom - bottom) * 0.45).fill({ color: m.dark, alpha: 0.7 });

    // 窓のふち：太い濃い輪郭線と、内側の明るい線
    const edge = () => g.moveTo(left + b, top).lineTo(right - b, top).lineTo(right, top + b).lineTo(right, bottom)
      .lineTo(left, bottom).lineTo(left, top + b).closePath();
    edge().stroke({ width: T.gloss.outline + 2, color: m.outline });
    edge().stroke({ width: 2, color: m.light, alpha: 0.9 });
    g.rect(1, 1, width - 2, winBottom - 2).stroke({ width: T.gloss.outline, color: m.outline });

    // 枠のねじ
    for (const x of [f / 2, width - f / 2]) {
      for (let y = f * 3; y < bottom - f; y += 90) {
        g.circle(x, y, 3.5).fill(m.dark);
        g.circle(x - 0.8, y - 0.8, 2).fill(m.light);
      }
    }

    // 斜めの柱：太い輪郭線、光の当たる側の明るい線、影の側の暗い線
    const half = C.pillarWidth / 2;
    for (const side of [-1, 1]) {
      const topX = width / 2 + side * (width / 2 - width * C.pillarTopX);
      const botX = width / 2 + side * (width / 2 - width * C.pillarBottomX);
      const pts = [topX - half, top, topX + half, top, botX + half, bottom, botX - half, bottom];
      g.poly(pts).fill(m.base);
      g.moveTo(topX - half * side * 0.4, top).lineTo(botX - half * side * 0.4, bottom)
        .stroke({ width: 3, color: m.light, alpha: 0.8 });
      g.moveTo(topX + half * side * 0.6, top).lineTo(botX + half * side * 0.6, bottom)
        .stroke({ width: 4, color: m.dark, alpha: 0.8 });
      g.poly(pts).stroke({ width: 3, color: m.outline });
    }

    // 動かない絵なので、一度だけ画像にする
    this.bake(this.frame, g, new PIXI.Rectangle(0, 0, width, winBottom + 2));
  }

  // ---- チャージ装置 ----

  placeDevice() {
    const d = C.device;
    const dt = T.device;
    const cx = (this.bounds.left + this.bounds.right) / 2;
    const ringY = this.bounds.bottom - d.height;
    this.deviceRing = { x: cx, y: ringY };
    this.home = { x: cx, y: ringY - CONFIG.ball.radius - 2 };

    const g = this.device.clear();
    const bottom = this.bounds.bottom;
    const base = [
      cx - d.baseTopWidth / 2, ringY,
      cx + d.baseTopWidth / 2, ringY,
      cx + d.baseBottomWidth / 2, bottom,
      cx - d.baseBottomWidth / 2, bottom,
    ];
    // 台座：本体、右側の影、左側のつや、太い輪郭線
    g.poly(base).fill(dt.base);
    g.poly([cx, ringY, cx + d.baseTopWidth / 2, ringY, cx + d.baseBottomWidth / 2, bottom, cx, bottom])
      .fill({ color: dt.dark, alpha: 0.5 });
    g.poly([cx - d.baseTopWidth / 2 + 6, ringY + 4, cx - d.baseTopWidth / 2 + 16, ringY + 4,
      cx - d.baseBottomWidth / 2 + 20, bottom - 4, cx - d.baseBottomWidth / 2 + 8, bottom - 4])
      .fill({ color: 0xffffff, alpha: T.gloss.alpha });
    g.poly(base).stroke({ width: 3, color: T.metal.outline });
    // 輪の金属
    g.ellipse(cx, ringY + 3, d.ringRadiusX + 7, d.ringRadiusY + 4).fill(dt.dark);
    g.ellipse(cx, ringY, d.ringRadiusX + 7, d.ringRadiusY + 4).fill(dt.base);
    g.ellipse(cx, ringY - 1, d.ringRadiusX + 3, d.ringRadiusY + 1).stroke({ width: 2, color: dt.light, alpha: 0.9 });
    g.ellipse(cx, ringY, d.ringRadiusX + 7, d.ringRadiusY + 4).stroke({ width: 3, color: T.metal.outline });
  }

  // ---- 計器盤とモニター ----

  drawPanel(winBottom) {
    const m = T.metal;
    const mo = T.monitor;
    const { width, height } = this;
    const cm = C.monitor;
    const g = new PIXI.Graphics();
    const panelH = height - winBottom;

    // 盤の面：上のふちに厚みとつや、細い線の模様
    g.rect(0, winBottom, width, panelH).fill(m.panel);
    g.rect(0, winBottom, width, 16).fill(m.base);
    g.rect(0, winBottom, width, 5).fill({ color: 0xffffff, alpha: T.gloss.alpha });
    g.rect(0, winBottom + 16, width, 6).fill({ color: m.dark, alpha: 0.8 });
    g.moveTo(0, winBottom + 16).lineTo(width, winBottom + 16).stroke({ width: 3, color: m.outline });
    for (let y = winBottom + 30; y < height; y += 14) {
      g.moveTo(0, y).lineTo(width, y).stroke({ width: 1, color: m.line, alpha: 0.25 });
    }

    // モニター：立体的な外わくと、彩度の高い紺の画面
    const mw = Math.min(cm.maxWidth, width * cm.widthRatio);
    const mh = Math.max(90, Math.min(cm.maxHeight, panelH - 72));
    const mx = (width - mw) / 2;
    const my = winBottom + 22;
    this.monitorRect = { x: mx, y: my, w: mw, h: mh };

    drawGlossyPanel(g, mx - 12, my - 12, mw + 24, mh + 24,
      { fill: mo.bezel, light: mo.bezelLight, dark: mo.bezelDark, outline: m.outline });
    g.roundRect(mx, my, mw, mh, 10).fill(mo.screen);
    g.roundRect(mx, my, mw, mh * 0.35, 10).fill({ color: 0xffffff, alpha: 0.05 });
    g.roundRect(mx, my, mw, mh, 10).stroke({ width: 3, color: m.outline });

    // モニターの左側：3つの数字
    const gaugeSize = mh;
    const textW = mw - gaugeSize;
    this.rows.forEach(({ labelText, valueText }, i) => {
      const rowY = my + 10 + i * ((mh - 14) / 3);
      labelText.position.set(mx + 16, rowY);
      valueText.position.set(mx + 16, rowY + T.size.label + 4);
      if (i > 0) {
        g.moveTo(mx + 12, rowY - 4).lineTo(mx + textW - 8, rowY - 4)
          .stroke({ width: 2, color: mo.screenLine, alpha: 0.2 });
      }
    });
    // ホール番号と知らせの位置
    this.strokesText.position.set(mx + textW - 12, my + 8);
    this.goalBack.clear().roundRect(mx + 3, my + 3, textW - 6, mh - 6, 8).fill(mo.screen);
    this.goalTitle.position.set(mx + textW / 2, my + mh * 0.38);
    this.goalDetail.position.set(mx + textW / 2, my + mh * 0.76);

    // 区切りの縦線
    g.moveTo(mx + textW, my + 10).lineTo(mx + textW, my + mh - 10).stroke({ width: 2, color: mo.screenLine, alpha: 0.3 });

    // モニターの右側：円形のゲージ
    const gx = mx + textW + gaugeSize / 2;
    const gy = my + mh / 2;
    const gr = gaugeSize * 0.32;
    this.gauge = { x: gx, y: gy, r: gr };
    this.stageLabel.position.set(gx, gy - gr * 0.42);
    this.stageValue.position.set(gx, gy + gr * 0.08);
    g.circle(gx, gy, gr + 14).fill({ color: 0x000000, alpha: 0.18 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const r1 = gr + 9;
      const r2 = gr + (i % 3 === 0 ? 16 : 12);
      g.moveTo(gx + Math.cos(a) * r1, gy + Math.sin(a) * r1)
        .lineTo(gx + Math.cos(a) * r2, gy + Math.sin(a) * r2)
        .stroke({ width: i % 3 === 0 ? 3 : 2, color: mo.screenLine, alpha: 0.5, cap: 'round' });
    }
    g.circle(gx, gy, gr).stroke({ width: 8, color: m.outline, alpha: 0.6 });
    g.circle(gx, gy, gr).stroke({ width: 4, color: mo.screenLine, alpha: 0.15 });

    // ランプの列（モニターの左右）と、立体的なスイッチ
    this.lamps = [];
    const l = C.lamps;
    const rand = seeded(3);
    for (const side of [-1, 1]) {
      const innerX = side < 0 ? mx - 40 : mx + mw + 40;
      const outerX = side < 0 ? 30 : width - 30;
      const count = Math.max(0, Math.floor(Math.abs(innerX - outerX) / l.spacing));
      for (let row = 0; row < l.rows; row++) {
        const y = my + 8 + row * l.spacing;
        for (let i = 0; i < count; i++) {
          const x = innerX + side * i * l.spacing; // モニターから外側へ並べる
          g.circle(x, y + 1.5, l.radius + 3).fill(m.outline);
          g.circle(x, y, l.radius + 2.5).fill(T.lamps.housing);
          this.lamps.push({
            x, y,
            color: T.lamps.colors[Math.floor(rand() * T.lamps.colors.length)],
            periodMs: l.periodMs.min + rand() * (l.periodMs.max - l.periodMs.min),
            phase: rand(),
            duty: 0.25 + rand() * 0.6,
          });
        }
      }
      const lineY = my + 8 + l.rows * l.spacing + 6;
      const x1 = Math.min(innerX, outerX);
      const x2 = Math.max(innerX, outerX);
      for (let k = 0; k < 3; k++) {
        const y = lineY + k * 8;
        if (y > height - 30) break;
        g.moveTo(x1, y).lineTo(x2, y).stroke({ width: 2, color: m.line, alpha: 0.35, cap: 'round' });
      }
      for (let k = 0; k < 5; k++) {
        const sx = x1 + k * ((x2 - x1) / 5) + 4;
        const sy = lineY + 32;
        if (sy > height - 32) break;
        const color = T.lamps.switches[k % T.lamps.switches.length];
        drawGlossyPanel(g, sx, sy, 30, 16, { fill: color, light: 0xffffff, dark: m.dark, outline: m.outline },
          { radius: 6, depth: 4, outline: 3, glossAlpha: 0.35 });
      }
    }

    // 前のショットと縮尺（モニターの下）
    this.shotText.position.set(width / 2, my + mh + 18);
    this.scaleText.position.set(width / 2, my + mh + 18 + T.size.info + 8);

    // 動かない絵なので、一度だけ画像にする
    this.bake(this.panel, g, new PIXI.Rectangle(0, winBottom - 2, width, panelH + 2));
  }

  // ---- 文字の表示 ----

  // モニターの右上：ホール番号、パー、打数
  setHoleInfo(holeNumber, par, strokes) {
    this.strokesText.text = `HOLE ${holeNumber}  PAR ${par}  打数 ${strokes}`;
  }

  // モニターの数字の上に、大きな文字の知らせを重ねる（HOLE の始まりやゴール）
  showBanner(title, detail) {
    this.goalTitle.text = title;
    this.goalDetail.text = detail;
    // 長い言葉でもモニターからはみ出さないように縮める
    const maxW = this.monitorRect.w - this.monitorRect.h - 24;
    this.goalTitle.scale.set(1);
    if (this.goalTitle.width > maxW) this.goalTitle.scale.set(maxW / this.goalTitle.width);
    this.goalView.visible = true;
  }

  hideBanner() {
    this.goalView.visible = false;
  }

  // 9ホール分のスコアカード。score は score.js の Score
  showScorecard(score) {
    const sc = this.scorecard;
    sc.removeChildren().forEach((c) => c.destroy());
    const { left, top, right, bottom } = this.bounds;
    const holes = score.pars.length;
    const cols = holes + 2; // 見出し + 9ホール + 合計
    const cardW = Math.min(right - left - 40, 780);
    const cellW = (cardW - 32) / (cols + 0.6);
    const firstW = cellW * 1.6;
    const rowH = 36;
    const cardH = rowH * 4 + 120;
    const x0 = (left + right) / 2 - cardW / 2;
    const y0 = (top + bottom) / 2 - cardH / 2;

    const g = new PIXI.Graphics();
    drawGlossyPanel(g, x0, y0, cardW, cardH,
      { fill: T.monitor.bezel, light: T.monitor.bezelLight, dark: T.monitor.bezelDark, outline: T.metal.outline },
      { radius: 22, depth: 10, outline: 5 });
    g.roundRect(x0 + 14, y0 + 54, cardW - 28, rowH * 4 + 16, 12).fill(T.monitor.screen);
    g.roundRect(x0 + 14, y0 + 54, cardW - 28, rowH * 4 + 16, 12).stroke({ width: 3, color: T.metal.outline });
    sc.addChild(g);

    const title = new PIXI.Text({ text: 'SCORECARD', style: roundText(T.size.cardTitle, T.text.yellow) });
    title.anchor.set(0.5, 0);
    title.position.set(x0 + cardW / 2, y0 + 10);
    sc.addChild(title);

    const tableY = y0 + 62;
    const colX = (i) => (i === 0 ? x0 + 24 : x0 + 16 + firstW + (i - 1) * cellW);
    const cell = (text, col, row, fill) => {
      const style = col === 0 || row === 0 ? roundText(T.size.cardCell, fill) : monoText(T.size.cardCell, fill);
      const t = new PIXI.Text({ text, style });
      t.anchor.set(col === 0 ? 0 : 0.5, 0.5);
      t.position.set(col === 0 ? colX(0) : colX(col) + cellW / 2, tableY + row * rowH + rowH / 2);
      sc.addChild(t);
    };

    const totalDiff = score.totalStrokes - score.totalPar;
    const rows = [
      ['HOLE', ...score.pars.map((_, i) => String(i + 1)), '合計'],
      ['PAR', ...score.pars.map(String), String(score.totalPar)],
      ['打数', ...score.results.map((r) => (r === null ? '-' : String(r))), String(score.totalStrokes)],
      ['差', ...score.results.map((r, i) => (r === null ? '-' : Score.formatDiff(r - score.pars[i]))), Score.formatDiff(totalDiff)],
    ];
    rows.forEach((cells, row) => {
      cells.forEach((text, col) => {
        const fill = row === 0 || col === 0 ? T.text.cyan : col === cols - 1 ? T.text.yellow : T.text.white;
        cell(text, col, row, fill);
      });
      if (row > 0) {
        g.moveTo(x0 + 22, tableY + row * rowH).lineTo(x0 + cardW - 22, tableY + row * rowH)
          .stroke({ width: 2, color: T.monitor.screenLine, alpha: 0.2 });
      }
    });
    g.moveTo(colX(cols - 1), tableY).lineTo(colX(cols - 1), tableY + rowH * 4)
      .stroke({ width: 2, color: T.monitor.screenLine, alpha: 0.35 });

    const foot = new PIXI.Text({ text: 'R キーで 1番ホールから始める', style: roundText(T.size.info + 1, T.text.white) });
    foot.anchor.set(0.5, 1);
    foot.position.set(x0 + cardW / 2, y0 + cardH - 12);
    sc.addChild(foot);
    sc.visible = true;
  }

  hideScorecard() {
    this.scorecard.visible = false;
  }

  resetLastShot() {
    this.shotText.text = '前のショット：まだありません';
  }

  setLastShot(distanceKm, stageNumber) {
    const km = Math.floor(distanceKm).toLocaleString('ja-JP');
    this.shotText.text = `前のショット：${km} km（段階${stageNumber}）`;
  }

  // ---- 毎フレームの更新 ----

  // 毎フレーム呼ぶ。now は performance.now()、mode は ball.effectMode
  // onDevice は、ボールがチャージ装置の上にいるか（いるときだけ装置が段階の色で光る）
  update(now, charge, mode, color, onDevice = true) {
    // 数字は charge.js の値から
    this.rows[0].valueText.text = `${charge.elapsedSeconds.toFixed(2)} 秒`;
    this.rows[1].valueText.text = `${Math.floor(charge.distanceKm).toLocaleString('ja-JP')} km`;
    this.rows[2].valueText.text = `${charge.earthLaps.toFixed(2)} 周`;

    const { index, progress } = charge.stage;
    this.stageValue.text = String(index + 1);

    // チャージ中は段階の色で強く、狙っている間は少し弱く光る
    const glow = mode === 'charging' ? 1 : mode === 'aiming' ? 0.6 : 0;
    const lit = glow > 0 ? color : T.monitor.accent;

    const g = this.lights.clear();
    this.drawGauge(g, index, progress, lit, glow);
    this.drawLamps(g, now, lit, glow);
    this.drawDeviceGlow(now, onDevice ? lit : T.device.ring, onDevice ? glow : 0);
    this.drawTwinkles(now);
  }

  // 惑星をゆっくり回す。dtMs は ticker.deltaMS
  animate(dtMs) {
    const parts = this.planetParts;
    if (!parts) return;
    this.planetMs += dtMs;
    const s = this.planetMs / 1000;
    parts.land.view.x = parts.land.baseX - ((s * T.planet.landSpeed) % parts.stripW);
    parts.clouds.view.x = parts.clouds.baseX - ((s * T.planet.cloudSpeed) % parts.stripW);
    // 決まった時間ごとに、惑星の画像を描き直す
    parts.sinceRedrawMs += dtMs;
    if (parts.sinceRedrawMs >= T.planet.redrawMs) {
      parts.sinceRedrawMs = 0;
      this.renderPlanet();
    }
  }

  renderPlanet() {
    const { holder, target } = this.planetParts;
    this.renderer.render({ container: holder, target, clear: true });
  }

  // 瞬く星と、4本の光の筋のあるきらめき
  drawTwinkles(now) {
    const g = this.twinkles.clear();
    for (const st of this.stars) {
      const a = 0.5 + 0.5 * Math.sin(((now / st.period) + st.phase) * TAU);
      g.circle(st.x, st.y, st.r).fill({ color: 0xffffff, alpha: 0.15 + 0.85 * a });
    }
    for (const sp of this.sparkles) {
      const a = Math.max(0, Math.sin(((now / sp.period) + sp.phase) * TAU));
      if (a <= 0.02) continue;
      const s = sp.size * (0.6 + 0.4 * a);
      g.moveTo(sp.x - s, sp.y).lineTo(sp.x + s, sp.y).stroke({ width: 1.5, color: 0xffffff, alpha: a });
      g.moveTo(sp.x, sp.y - s).lineTo(sp.x, sp.y + s).stroke({ width: 1.5, color: 0xffffff, alpha: a });
      g.circle(sp.x, sp.y, 2).fill({ color: 0xffffff, alpha: a });
    }
  }

  // 次の段階までの進み具合を示す円形のゲージと、段階の印
  drawGauge(g, index, progress, color, glow) {
    if (!this.gauge) return;
    const { x, y, r } = this.gauge;
    const start = -Math.PI / 2;
    const end = start + TAU * progress;
    if (progress > 0) {
      g.moveTo(x + Math.cos(start) * r, y + Math.sin(start) * r)
        .arc(x, y, r, start, end)
        .stroke({ width: 14, color, alpha: 0.2 + 0.2 * glow, cap: 'round' });
      g.moveTo(x + Math.cos(start) * r, y + Math.sin(start) * r)
        .arc(x, y, r, start, end)
        .stroke({ width: 6, color, alpha: 0.75 + 0.25 * glow, cap: 'round' });
      g.circle(x + Math.cos(end) * r, y + Math.sin(end) * r, 4).fill({ color: 0xffffff, alpha: 0.9 });
    }
    // 段階の印（3つ）
    const count = CONFIG.chargeStages.length;
    for (let i = 0; i < count; i++) {
      const px = x + (i - (count - 1) / 2) * 14;
      const py = y + r * 0.62;
      const on = i <= index;
      g.circle(px, py, 4).fill({ color: on ? color : T.monitor.accent, alpha: on ? 0.6 + 0.4 * glow : 0.2 });
    }
  }

  // ランプ：それぞれの周期で時々点滅する。チャージ中は段階の色で速く点滅する
  drawLamps(g, now, color, glow) {
    const l = C.lamps;
    const speed = 1 + (l.chargingSpeed - 1) * glow;
    for (const lamp of this.lamps) {
      const t = ((now * speed) / lamp.periodMs + lamp.phase) % 1;
      const on = t < lamp.duty;
      const c = glow > 0 ? color : lamp.color;
      if (on) {
        g.circle(lamp.x, lamp.y, l.radius * 2.6).fill({ color: c, alpha: 0.25 + 0.15 * glow });
        g.circle(lamp.x, lamp.y, l.radius).fill({ color: c, alpha: 1 });
        g.circle(lamp.x - 1, lamp.y - 1, l.radius * 0.4).fill({ color: 0xffffff, alpha: 0.8 });
      } else {
        g.circle(lamp.x, lamp.y, l.radius).fill({ color: c, alpha: 0.18 });
      }
    }
  }

  // 装置の輪の光。チャージ中は段階の色で脈打つ
  drawDeviceGlow(now, color, glow) {
    const d = C.device;
    const { x, y } = this.deviceRing;
    const g = this.deviceGlow.clear();
    const pulse = 0.5 + 0.5 * Math.sin((now / 1000) * TAU * (0.6 + 1.4 * glow));
    const a = 0.35 + glow * (0.35 + 0.3 * pulse);
    g.ellipse(x, y, d.ringRadiusX + 12, d.ringRadiusY + 6).stroke({ width: 10, color, alpha: a * 0.35 });
    g.ellipse(x, y, d.ringRadiusX, d.ringRadiusY).stroke({ width: 4, color, alpha: a + 0.25 });
    g.ellipse(x, y, d.ringRadiusX * 0.6, d.ringRadiusY * 0.6).fill({ color, alpha: a * 0.45 });
  }
}
