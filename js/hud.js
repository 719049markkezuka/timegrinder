import { CONFIG } from './config.js';
import { Score } from './score.js';
import { THEME } from './theme.js';
import { bitmapText, labelText, setType, typeRange, drawBand, drawBoard, BlockButton, TextPlate } from './gloss.js';

// 画面の配置（上の表示 → コースの盤面 → 帯 → 速さの見本の盤面）と、
// 上の表示（ホール番号と平均点のバッジ）、盤面の下の帯（入力、答え合わせ、予想・実際・差）、スコアカード
// 大きな文字（ホール番号、数字）はビットマップフォント、小さな文字（ラベル、案内）は Web フォント（js/gloss.js）

const HINT = 'Type the time with numbers and "."  ·  Backspace to delete  ·  Enter to submit  ·  R to retry';
const QUESTION = 'How many seconds to the goal?';

// 「ラベル 数字 s」を横に並べる（予想、実際、差）。left：左の端、y：縦の真ん中、maxW：幅の上限
// 幅に収まらないときは、文字の大きさの範囲で小さくしてから、全体を縮める
function layoutPairs(row, pairs, screenH, maxW) {
  row.removeChildren().forEach((c) => c.destroy());
  row.scale.set(1);
  const gap = THEME.band.gap;
  let x = 0;
  for (const p of pairs) {
    const label = labelText(p.label, { anchorY: 0.5 });
    setType(label, null, 'label', screenH);
    const value = bitmapText(p.value, { anchorY: 0.5 });
    setType(value, null, 'subheading', screenH);
    const unit = labelText('s', { anchorY: 0.5 });
    setType(unit, null, 'label', screenH);
    label.x = x;
    value.x = label.x + label.width + gap / 2;
    unit.x = value.x + value.width + gap / 4;
    row.addChild(label, value, unit);
    x = unit.x + unit.width + gap * 2;
  }
  const w = x - gap * 2;
  if (w > maxW) row.scale.set(maxW / w);
}

export class Hud {
  constructor() {
    this.view = new PIXI.Container();

    // 上の表示：左上にホール番号、中央に平均点のバッジ
    this.holeText = bitmapText('HOLE 1', { anchorY: 0.5 });
    this.badge = new PIXI.Graphics();
    this.badgeLabel = labelText('Average', { anchorX: 0.5, anchorY: 0.5 });
    this.badgeValue = bitmapText('--', { anchorX: 0.5, anchorY: 0.5 });
    this.view.addChild(this.holeText, this.badge, this.badgeLabel, this.badgeValue);

    // 盤面の下の帯
    this.band = new PIXI.Graphics();
    this.mainText = bitmapText('', { anchorX: 0.5, anchorY: 0.5 }); // 「HOLE 3」
    // 入力中：「How many seconds to the goal?」と、入力した数字と、点滅するカーソル
    this.inputRow = new PIXI.Container();
    this.question = labelText(QUESTION, { anchorY: 0.5 });
    this.inputValue = bitmapText('', { anchorY: 0.5 });
    this.cursor = new PIXI.Graphics();
    this.inputRow.addChild(this.question, this.inputValue, this.cursor);
    this.inputRow.visible = false;
    this.hintText = labelText(HINT, { anchorX: 0.5, anchorY: 1 });
    this.summary = new PIXI.Container(); // 予想、実際、差
    // 文字のまとまりの後ろに敷く、半透明の黒い板（文字の大きさに合わせて自動で決める）
    this.plates = [
      new TextPlate([this.holeText]),
      new TextPlate([this.badgeLabel, this.badgeValue]),
      new TextPlate([this.mainText]),
      new TextPlate([this.inputRow]),
      new TextPlate([this.hintText]),
      new TextPlate([this.summary]),
    ];
    this.view.addChild(this.band, ...this.plates.slice(2), this.mainText, this.inputRow, this.hintText, this.summary);
    this.view.addChildAt(this.plates[0], this.view.getChildIndex(this.holeText));
    this.view.addChildAt(this.plates[1], this.view.getChildIndex(this.badgeLabel));
    this.inputKey = null;

    // スコアカード
    this.scorecard = new PIXI.Container();
    this.scorecard.visible = false;
    this.view.addChild(this.scorecard);

    this.areas = null;
    this.screenH = THEME.type.baseHeight;
    this.mode = 'intro';
    this.onTitle = null; // スコアカードの TITLE ボタンを押したときに呼ぶ
    this.titleButton = null;
  }

  // 画面を上から順に分ける。コースの単位 → px の倍率（scale）は、盤面がすべて収まる大きさにする
  layout(width, height) {
    const top = THEME.top;
    const b = THEME.board;
    const pad = b.padding + b.rimWidth;
    const gap = THEME.layout.gap;
    const { width: W, height: H } = CONFIG.course;
    const r = CONFIG.ball.radius;
    const bandH = THEME.band.heightPx;
    this.screenH = height;
    const captionH = typeRange('label', height).max + 8;
    const laneExtra = 16;

    const fixedH = top.heightPx + gap + pad * 2 + b.shadowOffset + gap + bandH + gap + captionH + pad * 2 + laneExtra + THEME.layout.bottom;
    const scale = Math.max(0.2, Math.min((width - top.margin * 2 - pad * 2) / W, (height - fixedH) / (H + r * 2)));
    const courseW = W * scale;
    const courseH = H * scale;
    const x = (width - courseW) / 2;
    const courseY = top.heightPx + gap + pad;
    const bandY = courseY + courseH + pad + b.shadowOffset + gap;
    const laneY = bandY + bandH + gap + captionH + pad;
    const laneH = r * 2 * scale + laneExtra;
    const band = { x: x - pad, y: bandY, w: courseW + pad * 2, h: bandH };

    this.areas = {
      scale,
      course: { x, y: courseY, w: courseW, h: courseH },
      lane: { x, y: laneY, w: courseW, h: laneH },
      band,
      bars: { x: band.x + 20, y: band.y + 52, w: band.w - 40, h: bandH - 60 },
      screen: { w: width, h: height },
    };

    // 上の表示
    setType(this.holeText, null, 'subheading', height, width / 2 - THEME.top.badge.width / 2 - top.margin * 2);
    this.holeText.position.set(top.margin, top.heightPx / 2);
    const bw = top.badge.width;
    const bh = top.badge.height;
    const bx = width / 2 - bw / 2;
    const by = top.heightPx / 2 - bh / 2;
    const g = this.badge.clear();
    g.roundRect(bx, by, bw, bh, top.badge.radius).fill(top.badge.fill);
    g.roundRect(bx + 6, by + 5, bw - 12, bh * 0.4, top.badge.radius * 0.6).fill({ color: 0xffffff, alpha: top.badge.gloss });
    g.roundRect(bx, by, bw, bh, top.badge.radius).stroke({ width: top.badge.rimWidth, color: top.badge.rim });
    setType(this.badgeLabel, null, 'label', height, bw - 16);
    const labelH = typeRange('label', height).max;
    const valueH = typeRange('subheading', height).max;
    this.badgeLabel.position.set(width / 2, by + 4 + labelH / 2);
    this.badgeValue.position.set(width / 2, by + bh - 6 - valueH / 2);
    this.setAverage(this.average ?? null);

    // 帯
    drawBand(this.band.clear(), band.x, band.y, band.w, band.h);
    this.mainText.position.set(band.x + band.w / 2, band.y + band.h / 2 - 10);
    setType(this.mainText, null, 'subheading', height, band.w - 40);
    this.hintText.position.set(band.x + band.w / 2, band.y + band.h - 6);
    setType(this.hintText, null, 'label', height, band.w - 40);
    this.summary.position.set(band.x + 20, band.y + 28);
    this.inputKey = null;
    if (this.mode === 'input') this.placeInput();
    if (this.pairs) layoutPairs(this.summary, this.pairs, height, band.w - 40);

    if (this.scorecard.visible && this.lastScore) this.showScorecard(this.lastScore);
    this.fitPlates();
    return this.areas;
  }

  // 文字の後ろの板を、今の文字に合わせ直す
  fitPlates() {
    for (const plate of this.plates) plate.fit();
  }

  // ---- 上の表示 ----

  setHole(holeNumber) {
    setType(this.holeText, `HOLE ${holeNumber}`, 'subheading', this.screenH);
    this.fitPlates();
  }

  // まだ1ホールも終えていないときは「--」
  setAverage(average) {
    this.average = average;
    setType(this.badgeValue, average === null ? '--' : Score.format(average), 'subheading', this.screenH, THEME.top.badge.width - 16);
    this.fitPlates();
  }

  // ---- 帯 ----

  // ホールの始め：「HOLE 3」
  showIntro(holeNumber) {
    this.mode = 'intro';
    this.mainText.visible = true;
    this.inputRow.visible = false;
    setType(this.mainText, `HOLE ${holeNumber}`, 'subheading', this.screenH, this.areas.band.w - 40);
    this.hintText.visible = true;
    this.summary.visible = false;
    this.pairs = null;
    this.fitPlates();
  }

  // 入力中：「How many seconds to the goal? 3.25|」。カーソルは実際の時間で点滅する
  showInput(value, now) {
    const on = Math.floor(now / THEME.band.cursorBlinkMs) % 2 === 0;
    const key = `${value}|${on}`;
    if (this.mode === 'input' && key === this.inputKey) return;
    this.mode = 'input';
    this.inputKey = key;
    this.inputText = value;
    this.cursorOn = on;
    this.placeInput();
    this.mainText.visible = false;
    this.inputRow.visible = true;
    this.hintText.visible = true;
    this.summary.visible = false;
    this.fitPlates();
  }

  // 入力の行：質問（ラベル）、数字（ビットマップフォント）、カーソルを横に並べ、帯の真ん中に置く
  placeInput() {
    const band = this.areas.band;
    const gap = THEME.band.gap;
    const h = this.screenH;
    setType(this.question, null, 'label', h);
    setType(this.inputValue, this.inputText ?? '', 'subheading', h);
    this.inputValue.visible = this.inputValue.text !== '';
    const valueW = this.inputValue.visible ? this.inputValue.width : 0;
    this.question.x = 0;
    this.inputValue.x = this.question.width + gap;
    const cx = this.inputValue.x + valueW + gap / 3;
    const ch = typeRange('subheading', h).max * 0.8;
    this.cursor.clear();
    if (this.cursorOn) this.cursor.rect(cx, -ch / 2, THEME.band.cursorWidth, ch).fill(THEME.band.cursorColor);
    const w = cx + THEME.band.cursorWidth;
    this.inputRow.scale.set(Math.min(1, (band.w - 40) / w));
    this.inputRow.position.set(band.x + band.w / 2 - (w * this.inputRow.scale.x) / 2, band.y + band.h / 2 - 10);
  }

  // 答え合わせ中：予想だけを出し、下にバー
  showRunning(predicted) {
    this.mode = 'running';
    this.mainText.visible = false;
    this.inputRow.visible = false;
    this.hintText.visible = false;
    this.pairs = [{ label: 'Guess', value: Score.format(predicted) }];
    layoutPairs(this.summary, this.pairs, this.screenH, this.areas.band.w - 40);
    this.summary.visible = true;
    this.fitPlates();
  }

  // 結果：予想、実際、差（点数は js/scoreReveal.js の点数の画面で出す）
  showResult(result) {
    this.mode = 'result';
    this.pairs = [
      { label: 'Guess', value: Score.format(result.predicted) },
      { label: 'Actual', value: Score.format(result.actual) },
      { label: 'Difference', value: Score.formatDiff(result.diff) },
    ];
    layoutPairs(this.summary, this.pairs, this.screenH, this.areas.band.w - 40);
    this.summary.visible = true;
    this.hintText.visible = false;
    this.fitPlates();
  }

  // ---- スコアカード ----

  // 9ホールの予想、実際、差、点数の表と、平均点
  showScorecard(score) {
    this.lastScore = score;
    const sc = this.scorecard;
    sc.removeChildren().forEach((c) => c.destroy({ children: true }));
    const t = THEME.card;
    const { w: sw, h: sh } = this.areas.screen;
    const size = (kind) => typeRange(kind, sh).max;
    const headers = ['Hole', 'Guess', 'Actual', 'Difference', 'Score'];
    const widths = [1, 1.5, 1.5, 1.5, 1.7];
    const rows = score.results.length + 1;
    const cardW = t.width;
    const titleH = size('heading') + 24;
    const tableY = t.padding + titleH;
    const avgY = tableY + t.rowHeight * rows + 24;
    const back = THEME.button.back;
    const buttonY = avgY + size('display') + 24;
    const cardH = buttonY + back.height + THEME.button.depthPx + 16 + size('label') + t.padding;

    // 後ろを暗くして、真ん中に盤面
    const g = new PIXI.Graphics();
    g.rect(0, 0, sw, sh).fill({ color: THEME.board.shadow, alpha: 0.55 });
    sc.addChild(g);
    const card = new PIXI.Container();
    sc.addChild(card);
    const cg = new PIXI.Graphics();
    drawBoard(cg, 0, 0, cardW, cardH);
    card.addChild(cg);

    const title = bitmapText('SCORECARD', { anchorX: 0.5, anchorY: 0 });
    setType(title, null, 'heading', sh, cardW - t.padding * 2);
    title.position.set(cardW / 2, t.padding);
    card.addChild(title);

    const unitW = (cardW - t.padding * 2) / widths.reduce((a, b) => a + b, 0);
    const colX = [];
    widths.reduce((acc, w, i) => { colX[i] = t.padding + acc * unitW; return acc + w; }, 0);
    // 見出しの行はラベル（Web フォント）、数字の行はビットマップフォント
    const cell = (value, col, row) => {
      const c = row === 0 ? labelText(value, { anchorX: 1, anchorY: 0.5 }) : bitmapText(value, { anchorX: 1, anchorY: 0.5 });
      setType(c, null, row === 0 ? 'label' : 'subheading', sh, widths[col] * unitW - 12);
      c.position.set(colX[col] + widths[col] * unitW - 8, tableY + row * t.rowHeight + t.rowHeight / 2);
      card.addChild(c);
    };
    // 行のしま模様
    for (let row = 1; row < rows; row += 2) {
      cg.roundRect(t.padding - 6, tableY + row * t.rowHeight, cardW - t.padding * 2 + 12, t.rowHeight, 8).fill({ color: THEME.board.grid, alpha: 0.6 });
    }
    headers.forEach((h, col) => cell(h, col, 0));
    score.results.forEach((r, i) => {
      const row = i + 1;
      cell(String(i + 1), 0, row);
      cell(r ? Score.format(r.predicted) : '-', 1, row);
      cell(r ? Score.format(r.actual) : '-', 2, row);
      cell(r ? Score.formatDiff(r.diff) : '-', 3, row);
      cell(r ? Score.format(r.points) : '-', 4, row);
    });

    // 9ホールの平均点：ラベルと、特大の数字
    const avg = score.average;
    const avgRow = new PIXI.Container();
    const avgLabel = labelText('Average of 9 holes', { anchorY: 0.5 });
    setType(avgLabel, null, 'label', sh);
    const avgValue = bitmapText(avg === null ? '--' : Score.format(avg), { anchorY: 0.5 });
    setType(avgValue, null, 'display', sh, cardW - t.padding * 2 - avgLabel.width - 20);
    avgValue.x = avgLabel.width + 20;
    avgRow.addChild(avgLabel, avgValue);
    avgRow.position.set(cardW / 2 - (avgValue.x + avgValue.width) / 2, avgY + size('display') / 2);
    card.addChild(avgRow);

    const foot = labelText('Times are in seconds (guess, actual, difference)  ·  Press R to start again from hole 1', { anchorX: 0.5, anchorY: 1 });
    setType(foot, null, 'label', sh, cardW - t.padding * 2);
    foot.position.set(cardW / 2, cardH - t.padding / 2);
    card.addChild(foot);

    // TITLE ボタン：押したらスタート画面に戻る
    this.titleButton = new BlockButton('TITLE', back, () => {
      if (this.onTitle) this.onTitle();
    }, sh);
    this.titleButton.position.set(cardW / 2, buttonY + (back.height + THEME.button.depthPx) / 2);
    card.addChild(this.titleButton);

    // 画面に収まるように縮めて、真ん中に置く
    const s = Math.min(1, (sw - 40) / cardW, (sh - 40) / cardH);
    card.scale.set(s);
    card.position.set(sw / 2 - (cardW * s) / 2, sh / 2 - (cardH * s) / 2);
    sc.visible = true;
  }

  hideScorecard() {
    this.scorecard.visible = false;
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS（スコアカードのボタンの動き）
  update(dtMs) {
    if (this.scorecard.visible && this.titleButton) this.titleButton.update(dtMs);
  }
}
