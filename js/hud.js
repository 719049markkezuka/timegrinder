import { CONFIG } from './config.js';
import { Score } from './score.js';
import { THEME } from './theme.js';
import { P, INK, PAPER, snap, dotBox, dotFrame } from './pixel.js';

// 画面の上の端の文字の表示、ホールの始まりとゴールの知らせ、スコアカード
// 文字は DotGothic16。数字は charge.js の値をそのまま表示する
const COLUMN_LABELS = ['HOLE', 'PAR', '打数', '経過時間', '光の距離', '地球周回', '段階'];

function text(value, size, anchorX = 0, anchorY = 0) {
  const t = new PIXI.Text({
    text: value,
    style: { fontFamily: THEME.font.family, fontSize: size, fill: INK, lineHeight: Math.round(size * 1.25), align: 'center' },
  });
  t.anchor.set(anchorX, anchorY);
  return t;
}

// 文字が幅に収まらないときだけ縮める
function fitWidth(t, maxW) {
  t.scale.set(1);
  if (t.width > maxW) t.scale.set(maxW / t.width);
}

export class Hud {
  constructor() {
    this.view = new PIXI.Container();
    this.lines = new PIXI.Graphics(); // 区切りの線と、段階の四角
    this.view.addChild(this.lines);

    // 上の端の表示：小さな見出しと、大きな値
    this.columns = COLUMN_LABELS.map((label) => {
      const labelText = text(label, THEME.size.label);
      const valueText = text('', THEME.size.value);
      this.view.addChild(labelText, valueText);
      return { labelText, valueText, x: 0, w: 0 };
    });
    this.stageBoxes = new PIXI.Graphics(); // 段階：■■□
    this.view.addChild(this.stageBoxes);
    this.stageShown = null;

    // 前のショットと縮尺
    this.shotText = text('', THEME.size.info);
    const d = CONFIG.shot.scaleDenominator.toLocaleString('ja-JP');
    this.scaleText = text(`縮尺 1/${d}（光の距離 ${d} km → ボールの速さ 1 px/秒）`, THEME.size.info, 1, 0);
    this.view.addChild(this.shotText, this.scaleText);

    // ホールの始まりとゴールの知らせ
    this.banner = new PIXI.Container();
    this.banner.visible = false;
    this.view.addChild(this.banner);

    // スコアカード
    this.scorecard = new PIXI.Container();
    this.scorecard.visible = false;
    this.view.addChild(this.scorecard);

    this.bounds = null;
    this.resetLastShot();
  }

  // 上の端の表示を並べ、ボールが動ける範囲（bounds）とスタートの位置（home）を返す
  // 地面の線（scenery.js）の上までがコース
  layout(width, height) {
    const m = THEME.hud.marginDots * P;
    const bandH = THEME.hud.heightDots * P;
    this.width = width;
    this.height = height;

    // 列の幅は、theme.js の割合で分ける
    const weights = THEME.hud.columns;
    const total = weights.reduce((a, b) => a + b, 0);
    const usable = width - m * 2;
    let x = m;
    this.columns.forEach((c, i) => {
      c.x = snap(x);
      c.w = (usable * weights[i]) / total;
      c.labelText.position.set(c.x, m);
      c.valueText.position.set(c.x, m + THEME.size.label + P);
      fitWidth(c.labelText, c.w - P * 2);
      x += c.w;
    });
    this.stageShown = null;

    const infoY = m + THEME.size.label + THEME.size.value + P * 3;
    this.shotText.position.set(m, infoY);
    this.scaleText.position.set(width - m, infoY);
    fitWidth(this.scaleText, Math.max(P, usable / 2 - P * 2));
    fitWidth(this.shotText, Math.max(P, usable / 2 - P * 2));

    // 区切りの線（1ドット）
    const g = this.lines.clear();
    dotBox(g, 0, bandH - P, width, P, INK);

    const groundY = snap(height - THEME.scenery.groundDots * P);
    this.bounds = { left: P * 2, top: bandH + P, right: snap(width) - P * 2, bottom: groundY };
    const home = {
      x: snap(width / 2),
      y: groundY - THEME.scenery.padHeightDots * P - CONFIG.ball.radius,
    };
    if (this.banner.visible) this.placeCentered(this.banner, this.bannerW, this.bannerH);
    return { bounds: this.bounds, home, groundY };
  }

  setHoleInfo(holeNumber, par, strokes) {
    this.setValue(0, String(holeNumber));
    this.setValue(1, String(par));
    this.setValue(2, String(strokes));
  }

  setValue(i, value) {
    const c = this.columns[i];
    if (c.valueText.text === value) return;
    c.valueText.text = value;
    fitWidth(c.valueText, c.w - P * 2);
  }

  resetLastShot() {
    this.shotText.text = '前のショット：まだありません';
  }

  setLastShot(distanceKm, stageNumber) {
    const km = Math.floor(distanceKm).toLocaleString('ja-JP');
    this.shotText.text = `前のショット：${km} km（段階${stageNumber}）`;
  }

  // 毎フレーム呼ぶ。数字は charge.js の値から
  update(now, charge) {
    this.setValue(3, `${charge.elapsedSeconds.toFixed(2)} 秒`);
    this.setValue(4, `${Math.floor(charge.distanceKm).toLocaleString('ja-JP')} km`);
    this.setValue(5, `${charge.earthLaps.toFixed(2)} 周`);
    this.drawStage(charge.stage.index);
  }

  // 段階：届いた段階はぬりつぶした四角、まだの段階はふちだけの四角
  drawStage(index) {
    if (index === this.stageShown) return;
    this.stageShown = index;
    const c = this.columns[6];
    const size = P * 6;
    const y = snap(c.valueText.y + (THEME.size.value - size) / 2);
    const g = this.stageBoxes.clear();
    CONFIG.chargeStages.forEach((_, i) => {
      const x = c.x + i * (size + P * 2);
      if (i <= index) dotBox(g, x, y, size, size, INK);
      else dotFrame(g, x, y, size, size, INK, 1);
    });
  }

  // 白い四角に1ドットの枠と、2ドットずらした影
  drawCard(g, w, h) {
    dotBox(g, P * 2, P * 2, w, h, INK);
    dotBox(g, 0, 0, w, h, PAPER);
    dotFrame(g, 0, 0, w, h, INK, 1);
  }

  // コースの真ん中に置く。狭い画面では全体を縮める
  placeCentered(container, w, h) {
    const b = this.bounds;
    const s = Math.min(1, (b.right - b.left - P * 4) / (w + P * 2), (b.bottom - b.top - P * 4) / (h + P * 2));
    container.scale.set(s);
    container.position.set(snap((b.left + b.right) / 2 - (w * s) / 2), snap((b.top + b.bottom) / 2 - (h * s) / 2));
  }

  // 大きな見出しと、説明
  showBanner(title, detail) {
    const bn = this.banner;
    bn.removeChildren().forEach((c) => c.destroy());
    const pad = P * 6;
    const titleText = text(title, THEME.size.banner, 0.5, 0);
    const detailText = text(detail, THEME.size.bannerDetail, 0.5, 0);
    const w = snap(Math.max(titleText.width, detailText.width) + pad * 2);
    const h = snap(pad + titleText.height + P * 2 + detailText.height + pad);
    titleText.position.set(snap(w / 2), pad);
    detailText.position.set(snap(w / 2), snap(pad + titleText.height + P * 2));
    const g = new PIXI.Graphics();
    this.drawCard(g, w, h);
    bn.addChild(g, titleText, detailText);
    this.bannerW = w;
    this.bannerH = h;
    this.placeCentered(bn, w, h);
    bn.visible = true;
  }

  hideBanner() {
    this.banner.visible = false;
  }

  // 9ホールのパー、打数、差と合計の表
  showScorecard(score) {
    const sc = this.scorecard;
    sc.removeChildren().forEach((c) => c.destroy());
    const holes = score.pars.length;
    const cols = holes + 2; // 見出し + 9ホール + 合計
    const cardW = P * 220;
    const pad = P * 6;
    const cellW = (cardW - pad * 2) / (cols + 0.6);
    const firstW = cellW * 1.6;
    const rowH = P * 12;
    const titleH = THEME.size.cardTitle + P * 4;
    const tableY = pad + titleH;
    const cardH = tableY + rowH * 4 + P * 4 + THEME.size.info + pad;
    const colX = (i) => (i === 0 ? pad : pad + firstW + (i - 1) * cellW);

    const g = new PIXI.Graphics();
    this.drawCard(g, cardW, cardH);
    sc.addChild(g);

    const title = text('SCORECARD', THEME.size.cardTitle, 0.5, 0);
    title.position.set(cardW / 2, pad);
    sc.addChild(title);

    const totalDiff = score.totalStrokes - score.totalPar;
    const rows = [
      ['HOLE', ...score.pars.map((_, i) => String(i + 1)), '合計'],
      ['PAR', ...score.pars.map(String), String(score.totalPar)],
      ['打数', ...score.results.map((r) => (r === null ? '-' : String(r))), String(score.totalStrokes)],
      ['差', ...score.results.map((r, i) => (r === null ? '-' : Score.formatDiff(r - score.pars[i]))), Score.formatDiff(totalDiff)],
    ];
    rows.forEach((cells, row) => {
      cells.forEach((value, col) => {
        const t = text(value, THEME.size.cardCell, col === 0 ? 0 : 0.5, 0.5);
        t.position.set(Math.round(col === 0 ? colX(0) : colX(col) + cellW / 2), Math.round(tableY + row * rowH + rowH / 2));
        fitWidth(t, (col === 0 ? firstW : cellW) - P);
        sc.addChild(t);
      });
      // 行の区切り（見出しの下は太く）
      dotBox(g, pad, tableY + (row + 1) * rowH, cardW - pad * 2, row === 0 ? P * 2 : P, INK);
    });
    // 合計の列の区切り
    dotBox(g, colX(cols - 1), tableY, P, rowH * 4, INK);

    const foot = text('R キーで 1番ホールから始める', THEME.size.info, 0.5, 1);
    foot.position.set(cardW / 2, cardH - pad);
    sc.addChild(foot);

    this.placeCentered(sc, cardW, cardH);
    sc.visible = true;
  }

  hideScorecard() {
    this.scorecard.visible = false;
  }
}
