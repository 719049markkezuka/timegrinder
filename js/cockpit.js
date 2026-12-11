import { CONFIG } from './config.js';
import { Score } from './score.js';

// 宇宙船のコックピット：窓、窓の外の装置、計器盤とモニター
// 時間はすべて performance.now() から計算し、フレーム数では数えない
const TAU = Math.PI * 2;
const C = CONFIG.cockpit;

// モニターの光る等幅の文字
function glowStyle(fontSize, fill = C.monitor.textColor) {
  return {
    fontFamily: C.monitor.fontFamily,
    fontWeight: '300',
    fontSize,
    fill,
    letterSpacing: 1,
    dropShadow: {
      color: C.monitor.glowColor,
      blur: C.monitor.glowBlur,
      distance: 0,
      alpha: 0.9,
    },
  };
}

export class Cockpit {
  constructor() {
    // 奥：窓の外の宇宙と装置（ボールや演出より後ろ）
    this.back = new PIXI.Container();
    this.space = new PIXI.Graphics();
    this.device = new PIXI.Graphics();
    this.deviceGlow = new PIXI.Graphics();
    this.deviceGlow.blendMode = 'add';
    this.back.addChild(this.space, this.device, this.deviceGlow);

    // 手前：窓の枠、柱、計器盤、モニター（ボールや演出より前）
    this.front = new PIXI.Container();
    this.frame = new PIXI.Graphics();
    this.panel = new PIXI.Graphics();
    this.lights = new PIXI.Graphics(); // ランプとゲージの光（加算合成）
    this.lights.blendMode = 'add';
    this.front.addChild(this.frame, this.panel, this.lights);

    // モニターの文字
    this.rows = ['経過時間', '光の距離', '地球周回'].map((label) => {
      const labelText = new PIXI.Text({ text: label, style: glowStyle(C.monitor.labelSize, C.accent) });
      labelText.alpha = 0.7;
      const valueText = new PIXI.Text({ text: '', style: glowStyle(C.monitor.valueSize) });
      this.front.addChild(labelText, valueText);
      return { labelText, valueText };
    });
    this.stageLabel = new PIXI.Text({ text: '段階', style: glowStyle(C.monitor.labelSize, C.accent) });
    this.stageLabel.anchor.set(0.5);
    this.stageLabel.alpha = 0.7;
    this.stageValue = new PIXI.Text({ text: '1', style: glowStyle(C.monitor.valueSize + 6) });
    this.stageValue.anchor.set(0.5);
    this.front.addChild(this.stageLabel, this.stageValue);

    // 前のショットと縮尺
    const infoStyle = glowStyle(C.infoSize, C.accent);
    this.shotText = new PIXI.Text({ text: '前のショット：まだありません', style: infoStyle });
    this.shotText.anchor.set(0.5, 0);
    this.shotText.alpha = 0.8;
    const d = CONFIG.shot.scaleDenominator.toLocaleString('ja-JP');
    this.scaleText = new PIXI.Text({
      text: `縮尺 1/${d}（光の距離 ${d} km → ボールの速さ 1 px/秒）`,
      style: infoStyle,
    });
    this.scaleText.anchor.set(0.5, 0);
    this.scaleText.alpha = 0.8;
    this.front.addChild(this.shotText, this.scaleText);

    // 打った回数（モニターの右上）
    this.strokesText = new PIXI.Text({ text: '', style: glowStyle(C.monitor.labelSize + 2) });
    this.strokesText.anchor.set(1, 0);
    this.front.addChild(this.strokesText);

    // ゴールしたときの表示（モニターの数字の上に重ねる）
    this.goalView = new PIXI.Container();
    this.goalBack = new PIXI.Graphics();
    this.goalTitle = new PIXI.Text({ text: 'GOAL', style: glowStyle(C.monitor.valueSize + 18, CONFIG.course.gateColor) });
    this.goalTitle.anchor.set(0.5);
    this.goalDetail = new PIXI.Text({ text: '', style: { ...glowStyle(C.monitor.labelSize + 2), align: 'center' } });
    this.goalDetail.anchor.set(0.5);
    this.goalView.addChild(this.goalBack, this.goalTitle, this.goalDetail);
    this.goalView.visible = false;
    this.front.addChild(this.goalView);

    // 9ホール分のスコアカード（窓の中央に重ねる）
    this.scorecard = new PIXI.Container();
    this.scorecard.visible = false;
    this.front.addChild(this.scorecard);

    this.lamps = [];
    this.gauge = null;
  }

  // 画面の大きさから配置を決める。ボールが動ける範囲（窓の中）と、装置の上の位置を返す
  layout(width, height) {
    const f = C.frameWidth;
    const winBottom = Math.round(height * C.windowHeightRatio);
    this.width = width;
    this.height = height;
    this.bounds = { left: f, top: f, right: width - f, bottom: winBottom - f };

    this.drawSpace();
    this.drawFrame(winBottom);
    this.placeDevice();
    this.drawPanel(winBottom);
    return { bounds: this.bounds, home: this.home };
  }

  // 窓の外：暗い宇宙と星（コースはあとで作るので空けておく）
  drawSpace() {
    const { left, top, right, bottom } = this.bounds;
    const g = this.space.clear();
    g.rect(left, top, right - left, bottom - top).fill(C.spaceColor);
    for (let i = 0; i < C.starCount; i++) {
      const x = left + Math.random() * (right - left);
      const y = top + Math.random() * (bottom - top);
      const r = Math.random() < 0.9 ? 0.6 + Math.random() * 0.6 : 1.4;
      g.circle(x, y, r).fill({ color: 0xffffff, alpha: 0.25 + Math.random() * 0.55 });
    }
  }

  // 窓の太い金属の枠と、斜めの柱
  drawFrame(winBottom) {
    const { width } = this;
    const f = C.frameWidth;
    const b = C.cornerBevel;
    const { left, top, right, bottom } = this.bounds;
    const g = this.frame.clear();

    // 枠：上・左・右・下（窓のふち）
    g.rect(0, 0, width, top).fill(C.metal);
    g.rect(0, 0, left, winBottom).fill(C.metal);
    g.rect(right, 0, width - right, winBottom).fill(C.metal);
    g.rect(0, bottom, width, winBottom - bottom).fill(C.metal);
    // 上の角を斜めに切る
    g.poly([left, top, left + b, top, left, top + b]).fill(C.metal);
    g.poly([right, top, right - b, top, right, top + b]).fill(C.metal);

    // 窓のふちの光る線
    g.moveTo(left + b, top).lineTo(right - b, top).lineTo(right, top + b).lineTo(right, bottom)
      .lineTo(left, bottom).lineTo(left, top + b).closePath()
      .stroke({ width: 2, color: C.metalLight });
    // 枠の外側の暗い線
    g.rect(1, 1, width - 2, winBottom - 2).stroke({ width: 2, color: C.metalDark });

    // 枠のねじ
    for (const x of [f / 2, width - f / 2]) {
      for (let y = f * 3; y < bottom - f; y += 90) g.circle(x, y, 2.5).fill(C.metalLight);
    }

    // 斜めの柱（左右対称）
    const half = C.pillarWidth / 2;
    for (const side of [-1, 1]) {
      const topX = width / 2 + side * (width / 2 - width * C.pillarTopX);
      const botX = width / 2 + side * (width / 2 - width * C.pillarBottomX);
      g.poly([topX - half, top, topX + half, top, botX + half, bottom, botX - half, bottom]).fill(C.metal);
      g.moveTo(topX - half * side, top).lineTo(botX - half * side, bottom)
        .stroke({ width: 1.5, color: C.metalLight });
    }
  }

  // 窓の外、手前の下に置く装置。ボールはこの輪の上に乗る
  placeDevice() {
    const d = C.device;
    const cx = (this.bounds.left + this.bounds.right) / 2;
    const ringY = this.bounds.bottom - d.height;
    this.deviceRing = { x: cx, y: ringY };
    this.home = { x: cx, y: ringY - CONFIG.ball.radius - 2 };

    const g = this.device.clear();
    const bottom = this.bounds.bottom;
    // 台座
    g.poly([
      cx - d.baseTopWidth / 2, ringY,
      cx + d.baseTopWidth / 2, ringY,
      cx + d.baseBottomWidth / 2, bottom,
      cx - d.baseBottomWidth / 2, bottom,
    ]).fill(C.metal);
    g.poly([
      cx - d.baseTopWidth / 2, ringY,
      cx + d.baseTopWidth / 2, ringY,
      cx + d.baseTopWidth / 2 + 6, ringY + 10,
      cx - d.baseTopWidth / 2 - 6, ringY + 10,
    ]).fill(C.metalLight);
    for (let i = 1; i <= 3; i++) {
      const y = ringY + (bottom - ringY) * (i / 4);
      const w = d.baseTopWidth + (d.baseBottomWidth - d.baseTopWidth) * (i / 4);
      g.moveTo(cx - w / 2 + 6, y).lineTo(cx + w / 2 - 6, y).stroke({ width: 1, color: C.lineColor });
    }
    // 輪の金属
    g.ellipse(cx, ringY, d.ringRadiusX + 6, d.ringRadiusY + 3).fill(C.metalDark);
    g.ellipse(cx, ringY, d.ringRadiusX + 6, d.ringRadiusY + 3).stroke({ width: 2, color: C.metalLight });
  }

  // 計器盤：細い線の模様、ランプの列、モニター
  drawPanel(winBottom) {
    const { width, height } = this;
    const m = C.monitor;
    const g = this.panel.clear();
    const panelH = height - winBottom;

    // 盤の面（奥から手前へ少しずつ明るく）
    g.rect(0, winBottom, width, panelH).fill(C.metalDark);
    g.poly([0, winBottom + 14, width, winBottom + 14, width, height, 0, height]).fill(C.metal);
    g.moveTo(0, winBottom + 14).lineTo(width, winBottom + 14).stroke({ width: 2, color: C.metalLight });
    for (let y = winBottom + 26; y < height; y += 12) {
      g.moveTo(0, y).lineTo(width, y).stroke({ width: 1, color: C.lineColor, alpha: 0.25 });
    }

    // モニター
    const mw = Math.min(m.maxWidth, width * m.widthRatio);
    const mh = Math.max(90, Math.min(m.maxHeight, panelH - 72));
    const mx = (width - mw) / 2;
    const my = winBottom + 22;
    this.monitorRect = { x: mx, y: my, w: mw, h: mh };

    g.roundRect(mx - 10, my - 10, mw + 20, mh + 20, 10).fill(C.metalDark);
    g.roundRect(mx - 10, my - 10, mw + 20, mh + 20, 10).stroke({ width: 2, color: C.metalLight });
    g.roundRect(mx, my, mw, mh, 6).fill(m.screenColor);
    g.roundRect(mx, my, mw, mh, 6).stroke({ width: 1, color: C.accent, alpha: 0.45 });
    for (let y = my + 3; y < my + mh; y += 3) {
      g.moveTo(mx + 2, y).lineTo(mx + mw - 2, y).stroke({ width: 1, color: C.accent, alpha: 0.04 });
    }

    // モニターの左側：3つの数字
    const gaugeSize = mh;
    const textW = mw - gaugeSize;
    this.rows.forEach(({ labelText, valueText }, i) => {
      const rowY = my + 12 + i * ((mh - 16) / 3);
      labelText.position.set(mx + 16, rowY);
      valueText.position.set(mx + 16, rowY + m.labelSize + 2);
      g.moveTo(mx + 12, rowY - 4).lineTo(mx + textW - 8, rowY - 4)
        .stroke({ width: 1, color: C.accent, alpha: i === 0 ? 0 : 0.18 });
    });
    // 打った回数とゴールの表示の位置
    this.strokesText.position.set(mx + textW - 12, my + 10);
    this.goalBack.clear().roundRect(mx + 2, my + 2, textW - 4, mh - 4, 5).fill(m.screenColor);
    this.goalTitle.position.set(mx + textW / 2, my + mh * 0.36);
    this.goalDetail.position.set(mx + textW / 2, my + mh * 0.74);

    // 区切りの縦線
    g.moveTo(mx + textW, my + 10).lineTo(mx + textW, my + mh - 10).stroke({ width: 1, color: C.accent, alpha: 0.25 });

    // モニターの右側：円形のゲージ
    const gx = mx + textW + gaugeSize / 2;
    const gy = my + mh / 2;
    const gr = gaugeSize * 0.34;
    this.gauge = { x: gx, y: gy, r: gr };
    this.stageLabel.position.set(gx, gy - gr * 0.38);
    this.stageValue.position.set(gx, gy + gr * 0.1);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * TAU;
      const r1 = gr + 9;
      const r2 = gr + (i % 3 === 0 ? 15 : 12);
      g.moveTo(gx + Math.cos(a) * r1, gy + Math.sin(a) * r1)
        .lineTo(gx + Math.cos(a) * r2, gy + Math.sin(a) * r2)
        .stroke({ width: 1, color: C.accent, alpha: 0.35 });
    }
    g.circle(gx, gy, gr).stroke({ width: 6, color: C.accent, alpha: 0.12 });
    g.circle(gx, gy, gr - 9).stroke({ width: 1, color: C.accent, alpha: 0.2 });

    // ランプの列（モニターの左右）
    this.lamps = [];
    const l = C.lamps;
    for (const side of [-1, 1]) {
      const innerX = side < 0 ? mx - 34 : mx + mw + 34;
      const outerX = side < 0 ? 30 : width - 30;
      const count = Math.max(0, Math.floor(Math.abs(innerX - outerX) / l.spacing));
      for (let row = 0; row < l.rows; row++) {
        const y = my + 8 + row * l.spacing;
        for (let i = 0; i < count; i++) {
          const x = innerX + side * i * l.spacing; // モニターから外側へ並べる
          g.circle(x, y, l.radius + 2).fill(C.metalDark);
          g.circle(x, y, l.radius + 2).stroke({ width: 1, color: C.lineColor });
          this.lamps.push({
            x, y,
            color: l.colors[Math.floor(Math.random() * l.colors.length)],
            periodMs: l.periodMs.min + Math.random() * (l.periodMs.max - l.periodMs.min),
            phase: Math.random(),
            duty: 0.25 + Math.random() * 0.6,
          });
        }
      }
      // ランプの下の細い線の模様
      const lineY = my + 8 + l.rows * l.spacing + 6;
      const x1 = Math.min(innerX, outerX);
      const x2 = Math.max(innerX, outerX);
      for (let k = 0; k < 4; k++) {
        const y = lineY + k * 8;
        if (y > height - 30) break;
        g.moveTo(x1, y).lineTo(x2 - k * 18 * (side < 0 ? 0 : 1), y).stroke({ width: 1, color: C.accent, alpha: 0.12 + 0.04 * k });
      }
      // 小さな四角いスイッチ
      for (let k = 0; k < 5; k++) {
        const sx = x1 + k * ((x2 - x1) / 5) + 4;
        const sy = lineY + 40;
        if (sy > height - 28) break;
        g.roundRect(sx, sy, 22, 12, 3).fill(C.metalDark);
        g.roundRect(sx, sy, 22, 12, 3).stroke({ width: 1, color: C.lineColor });
      }
    }

    // 前のショットと縮尺（モニターの下）
    this.shotText.position.set(width / 2, my + mh + 14);
    this.scaleText.position.set(width / 2, my + mh + 14 + C.infoSize + 6);
  }

  // モニターの右上：ホール番号、パー、打数
  setHoleInfo(holeNumber, par, strokes) {
    this.strokesText.text = `HOLE ${holeNumber}  PAR ${par}  打数 ${strokes}`;
  }

  // モニターの数字の上に、大きな文字の知らせを重ねる（HOLE の始まりやゴール）
  showBanner(title, detail) {
    this.goalTitle.text = title;
    this.goalDetail.text = detail;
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
    const cardW = Math.min(right - left - 40, 760);
    const cellW = (cardW - 24) / (cols + 0.6); // 左右の余白 12px ずつを引く
    const firstW = cellW * 1.6;
    const rowH = 34;
    const cardH = rowH * 4 + 110;
    const x0 = (left + right) / 2 - cardW / 2;
    const y0 = (top + bottom) / 2 - cardH / 2;

    const g = new PIXI.Graphics();
    g.roundRect(x0, y0, cardW, cardH, 10).fill({ color: C.monitor.screenColor, alpha: 0.94 });
    g.roundRect(x0, y0, cardW, cardH, 10).stroke({ width: 2, color: C.accent, alpha: 0.6 });
    sc.addChild(g);

    const title = new PIXI.Text({ text: 'SCORECARD', style: glowStyle(C.monitor.valueSize + 4, CONFIG.course.gateColor) });
    title.anchor.set(0.5, 0);
    title.position.set(x0 + cardW / 2, y0 + 14);
    sc.addChild(title);

    const tableY = y0 + 60;
    const colX = (i) => (i === 0 ? x0 + 12 : x0 + 12 + firstW + (i - 1) * cellW);
    const cell = (text, col, row, fill = C.monitor.textColor) => {
      const t = new PIXI.Text({ text, style: glowStyle(C.monitor.labelSize + 4, fill) });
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
    rows.forEach((cols, row) => {
      cols.forEach((text, col) => cell(text, col, row, row === 0 || col === 0 ? C.accent : C.monitor.textColor));
      if (row > 0) {
        g.moveTo(x0 + 10, tableY + row * rowH).lineTo(x0 + cardW - 10, tableY + row * rowH)
          .stroke({ width: 1, color: C.accent, alpha: 0.2 });
      }
    });
    g.moveTo(colX(cols - 1), tableY).lineTo(colX(cols - 1), tableY + rowH * 4).stroke({ width: 1, color: C.accent, alpha: 0.3 });

    const foot = new PIXI.Text({ text: 'R キーで 1番ホールから始める', style: glowStyle(C.monitor.labelSize + 2, C.accent) });
    foot.anchor.set(0.5, 1);
    foot.position.set(x0 + cardW / 2, y0 + cardH - 14);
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
    const lit = glow > 0 ? color : C.accent;

    const g = this.lights.clear();
    this.drawGauge(g, index, progress, lit, glow);
    this.drawLamps(g, now, lit, glow);
    this.drawDeviceGlow(now, onDevice ? lit : C.accent, onDevice ? glow : 0);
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
        .stroke({ width: 12, color, alpha: 0.15 + 0.15 * glow });
      g.moveTo(x + Math.cos(start) * r, y + Math.sin(start) * r)
        .arc(x, y, r, start, end)
        .stroke({ width: 4, color, alpha: 0.6 + 0.4 * glow });
      g.circle(x + Math.cos(end) * r, y + Math.sin(end) * r, 3).fill({ color: 0xffffff, alpha: 0.8 });
    }
    // 段階の印（3つ）
    const count = CONFIG.chargeStages.length;
    for (let i = 0; i < count; i++) {
      const px = x + (i - (count - 1) / 2) * 12;
      const py = y + r * 0.62;
      const on = i <= index;
      g.circle(px, py, 3).fill({ color: on ? color : C.accent, alpha: on ? 0.5 + 0.5 * glow : 0.15 });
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
        g.circle(lamp.x, lamp.y, l.radius * 2.4).fill({ color: c, alpha: 0.18 + 0.15 * glow });
        g.circle(lamp.x, lamp.y, l.radius).fill({ color: c, alpha: 0.85 });
      } else {
        g.circle(lamp.x, lamp.y, l.radius).fill({ color: c, alpha: 0.12 });
      }
    }
  }

  // 装置の輪の光。チャージ中は段階の色で脈打つ
  drawDeviceGlow(now, color, glow) {
    const d = C.device;
    const { x, y } = this.deviceRing;
    const g = this.deviceGlow.clear();
    const pulse = 0.5 + 0.5 * Math.sin((now / 1000) * TAU * (0.6 + 1.4 * glow));
    const a = 0.25 + glow * (0.35 + 0.3 * pulse);
    g.ellipse(x, y, d.ringRadiusX + 10, d.ringRadiusY + 5).stroke({ width: 8, color, alpha: a * 0.35 });
    g.ellipse(x, y, d.ringRadiusX, d.ringRadiusY).stroke({ width: 3, color, alpha: a + 0.2 });
    g.ellipse(x, y, d.ringRadiusX * 0.6, d.ringRadiusY * 0.6).fill({ color, alpha: a * 0.4 });
  }
}
