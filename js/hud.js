import { CONFIG } from './config.js';
import { Score } from './score.js';
import { THEME } from './theme.js';
import { P, INK, PAPER, snap, dotBox, dotFrame } from './pixel.js';

// 画面の配置（上の端の文字の帯、入力とバーの帯、コース、速さの見本）と、
// 上の端の文字の表示、予想の入力の表示、ホールの知らせ、スコアカード
const COLUMN_LABELS = ['HOLE', '速さ', '予想', '実際', '差', '点数', '平均点'];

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
    this.lines = new PIXI.Graphics(); // 区切りの線
    this.view.addChild(this.lines);

    // 上の端の表示：小さな見出しと、大きな値
    this.columns = COLUMN_LABELS.map((name) => {
      const labelText = text(name, THEME.size.label);
      const valueText = text('-', THEME.size.value);
      this.view.addChild(labelText, valueText);
      return { labelText, valueText, x: 0, w: 0 };
    });
    this.helpText = text('数字と . で秒数を入れる　Backspace で1文字消す　Enter で送信　R でやり直し', THEME.size.info);
    this.rulerText = text('', THEME.size.info, 1, 0);
    this.view.addChild(this.helpText, this.rulerText);

    // 予想の入力：「ゴールまで何秒？」と、入力中の数字
    this.input = new PIXI.Container();
    this.inputBox = new PIXI.Graphics();
    this.question = text('ゴールまで何秒？', THEME.size.value, 0, 0.5);
    this.entry = text('', THEME.size.value, 0, 0.5);
    this.unit = text('秒', THEME.size.value, 0, 0.5);
    this.hint = text('Enter で送信', THEME.size.info, 0, 0.5);
    this.input.addChild(this.inputBox, this.question, this.entry, this.unit, this.hint);
    this.view.addChild(this.input);
    this.cursorOn = null;

    // ホールの知らせと答え合わせの結果
    this.banner = new PIXI.Container();
    this.banner.visible = false;
    this.view.addChild(this.banner);

    // スコアカード
    this.scorecard = new PIXI.Container();
    this.scorecard.visible = false;
    this.view.addChild(this.scorecard);

    this.areas = null;
  }

  // 画面を上から順に分ける：文字の帯 → 入力とバーの帯 → コース → 速さの見本
  // コースの単位 → px の倍率（scale）は、コースと見本のレーンが画面に収まる大きさにする
  layout(width, height) {
    const m = THEME.hud.marginDots * P;
    const bandH = THEME.hud.heightDots * P;
    const L = THEME.layout;
    const { width: W, height: H } = CONFIG.course;
    const r = CONFIG.ball.radius;

    // 上の端の文字の帯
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
      fitWidth(c.valueText, c.w - P * 2);
      x += c.w;
    });
    const infoY = m + THEME.size.label + THEME.size.value + P * 3;
    this.helpText.position.set(m, infoY);
    this.rulerText.position.set(width - m, infoY);
    fitWidth(this.helpText, usable * 0.68);
    const g = this.lines.clear();
    dotBox(g, 0, bandH - P, width, P, INK);

    // 縦の長さの配分
    const stripH = L.stripDots * P;
    const gap = L.gapDots * P;
    const captionH = THEME.size.info + P * 2;
    const fixedH = bandH + gap + stripH + gap + P * 2 + gap + captionH + P * 2 + P * 4 + m;
    const scale = Math.max(0.2, Math.min((width - m * 2 - P * 2) / W, (height - fixedH) / (H + r * 2)));
    const courseW = snap(W * scale);
    const courseX = snap((width - courseW) / 2);
    const stripY = snap(bandH + gap);
    const courseY = snap(stripY + stripH + gap);
    const courseH = snap(H * scale);
    const laneY = snap(courseY + courseH + P * 2 + gap + captionH);
    const laneH = snap(r * 2 * scale + P * 4);

    this.areas = {
      scale,
      strip: { x: courseX, y: stripY, w: courseW, h: stripH },
      course: { x: courseX, y: courseY, w: courseW, h: courseH },
      lane: { x: courseX, y: laneY, w: courseW, h: laneH },
      below: { x: 0, y: bandH, w: width, h: height - bandH },
    };
    this.rulerText.text = `目盛りの間隔：${Math.round((CONFIG.ruler.tickEvery * scale) / P)} ドット（コースと見本で同じ）`;
    fitWidth(this.rulerText, usable * 0.3);
    this.layoutInput();
    if (this.banner.visible) this.placeCentered(this.banner, this.bannerW, this.bannerH, this.areas.course);
    if (this.scorecard.visible) this.placeCentered(this.scorecard, this.cardW, this.cardH, this.areas.below);
    return this.areas;
  }

  // ---- 上の端の表示 ----

  setValue(i, value) {
    const c = this.columns[i];
    if (c.valueText.text === value) return;
    c.valueText.text = value;
    fitWidth(c.valueText, c.w - P * 2);
  }

  // ホールの番号と、画面の上の速さ（ドット/秒）
  setHole(holeNumber, dotsPerSec) {
    this.setValue(0, String(holeNumber));
    this.setValue(1, `${Math.round(dotsPerSec)} ドット/秒`);
  }

  // 予想と、答え合わせの結果（まだのところは「-」）
  setResult(predicted, result) {
    this.setValue(2, predicted === null ? '-' : `${Score.format(predicted)} 秒`);
    this.setValue(3, result ? `${Score.format(result.actual)} 秒` : '-');
    this.setValue(4, result ? `${Score.formatDiff(result.diff)} 秒` : '-');
    this.setValue(5, result ? `${Score.format(result.points)} 点` : '-');
  }

  setAverage(average) {
    this.setValue(6, average === null ? '-' : `${Score.format(average)} 点`);
  }

  // ---- 予想の入力 ----

  layoutInput() {
    const s = this.areas.strip;
    const cy = Math.round(s.y + s.h / 2);
    const boxW = P * 36;
    const boxH = P * 12;
    this.question.position.set(s.x, cy);
    const boxX = snap(s.x + this.question.width + P * 6);
    this.boxRect = { x: boxX, y: snap(cy - boxH / 2), w: boxW, h: boxH };
    this.entry.position.set(boxX + P * 3, cy);
    this.unit.position.set(boxX + boxW + P * 3, cy);
    this.hint.position.set(boxX + boxW + P * 3 + this.unit.width + P * 6, cy);
    this.cursorOn = null;
  }

  // 入力中の数字を描く。カーソルは実際の時間で点滅する
  showInput(value, now) {
    this.input.visible = true;
    this.entry.text = value;
    const on = Math.floor(now / THEME.input.cursorBlinkMs) % 2 === 0;
    const key = `${value}|${on}`;
    if (key === this.cursorOn) return;
    this.cursorOn = key;
    const b = this.boxRect;
    const g = this.inputBox.clear();
    dotFrame(g, b.x, b.y, b.w, b.h, INK, 1);
    if (on) dotBox(g, this.entry.x + this.entry.width + P, b.y + P * 3, P * 2, b.h - P * 6, INK);
  }

  hideInput() {
    this.input.visible = false;
  }

  // ---- 知らせとスコアカード ----

  // 白い四角に1ドットの枠と、2ドットずらした影
  drawCard(g, w, h) {
    dotBox(g, P * 2, P * 2, w, h, INK);
    dotBox(g, 0, 0, w, h, PAPER);
    dotFrame(g, 0, 0, w, h, INK, 1);
  }

  // area の真ん中に置く。狭い画面では全体を縮める
  placeCentered(container, w, h, area) {
    const s = Math.min(1, (area.w - P * 4) / (w + P * 2), (area.h - P * 4) / (h + P * 2));
    container.scale.set(s);
    container.position.set(snap(area.x + area.w / 2 - (w * s) / 2), snap(area.y + area.h / 2 - (h * s) / 2));
  }

  // 大きな見出しと、説明（コースの真ん中に出す）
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
    this.placeCentered(bn, w, h, this.areas.course);
    bn.visible = true;
  }

  hideBanner() {
    this.banner.visible = false;
  }

  // 9ホールの予想、実際、差、点数の表と、平均点
  showScorecard(score) {
    const sc = this.scorecard;
    sc.removeChildren().forEach((c) => c.destroy());
    const headers = ['HOLE', '予想', '実際', '差', '点数'];
    const widths = [1, 1.5, 1.5, 1.5, 1.7];
    const cardW = P * 180;
    const pad = P * 6;
    const rowH = P * 10;
    const size = THEME.size.cardCell;
    const titleH = THEME.size.cardTitle + P * 4;
    const tableY = pad + titleH;
    const rows = score.results.length + 1;
    const avgY = tableY + rowH * rows + P * 4;
    const cardH = avgY + THEME.size.cardTitle + P * 4 + THEME.size.info + pad;
    const unitW = (cardW - pad * 2) / widths.reduce((a, b) => a + b, 0);
    const colX = [];
    widths.reduce((acc, w, i) => { colX[i] = pad + acc * unitW; return acc + w; }, 0);
    const colW = (i) => widths[i] * unitW;

    const g = new PIXI.Graphics();
    this.drawCard(g, cardW, cardH);
    sc.addChild(g);

    const title = text('SCORECARD', THEME.size.cardTitle, 0.5, 0);
    title.position.set(cardW / 2, pad);
    sc.addChild(title);

    const cell = (value, col, row) => {
      const t = text(value, size, 1, 0.5);
      t.position.set(Math.round(colX[col] + colW(col) - P * 2), Math.round(tableY + row * rowH + rowH / 2));
      fitWidth(t, colW(col) - P * 2);
      sc.addChild(t);
    };
    headers.forEach((h, col) => cell(h, col, 0));
    dotBox(g, pad, tableY + rowH, cardW - pad * 2, P * 2, INK);
    score.results.forEach((r, i) => {
      const row = i + 1;
      cell(String(i + 1), 0, row);
      cell(r ? Score.format(r.predicted) : '-', 1, row);
      cell(r ? Score.format(r.actual) : '-', 2, row);
      cell(r ? Score.formatDiff(r.diff) : '-', 3, row);
      cell(r ? Score.format(r.points) : '-', 4, row);
    });
    dotBox(g, pad, tableY + rowH * rows, cardW - pad * 2, P, INK);

    const avg = score.average;
    const avgText = text(`9ホールの平均点　${avg === null ? '-' : Score.format(avg)} 点`, THEME.size.cardTitle, 0.5, 0);
    avgText.position.set(cardW / 2, avgY);
    sc.addChild(avgText);

    const foot = text('秒の単位：予想、実際、差　／　R キーで 1番ホールから始める', THEME.size.info, 0.5, 1);
    foot.position.set(cardW / 2, cardH - pad);
    fitWidth(foot, cardW - pad * 2);
    sc.addChild(foot);

    this.cardW = cardW;
    this.cardH = cardH;
    this.placeCentered(sc, cardW, cardH, this.areas.below);
    sc.visible = true;
  }

  hideScorecard() {
    this.scorecard.visible = false;
  }
}
