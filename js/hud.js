import { CONFIG } from './config.js';
import { Score } from './score.js';
import { THEME } from './theme.js';
import { typeText, setType, typeRange, drawBoard, BlockButton } from './gloss.js';

// 画面の配置（上の表示 → コースの盤面 → 帯 → 速さの見本の盤面）と、
// 上の表示（ホール番号と平均点のバッジ）、盤面の下の帯（入力、答え合わせ、予想・実際・差）、スコアカード
// 文字のフォントは、大きさの段階ごとに theme.js の type.fontFor で決める（js/gloss.js の typeText）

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
    const label = typeText('label', p.label, { anchorY: 0.5 });
    setType(label, null, 'label', screenH);
    const value = typeText('subheading', p.value, { anchorY: 0.5 });
    setType(value, null, 'subheading', screenH);
    const unit = typeText('label', 's', { anchorY: 0.5 });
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

    // 上の表示：左上にホール番号、中央に鎖で吊られた平均点の看板
    this.holeText = typeText('subheading', 'HOLE 1', { anchorY: 0.5 });
    // 看板：鎖の上の端（画像の上の端の、左右の中央）を中心に揺らすので、そこを原点にした Container に入れる
    this.sign = new PIXI.Container();
    this.signImage = new PIXI.Sprite(PIXI.Assets.get(CONFIG.ui.averageSign));
    this.badgeValue = typeText('subheading', '--', { anchorX: 0.5, anchorY: 0.5 }); // 平均点の数字（看板の木の部分）
    this.badgeValue.style.dropShadow = { ...THEME.averageSign.numberShadow };
    this.sign.addChild(this.signImage, this.badgeValue);
    this.view.addChild(this.holeText, this.sign);
    this.swingMs = 0; // いつもの揺れの経過時間
    this.bumpMs = null; // 大きな揺れが始まってからの時間（揺れていないときは null）

    // 盤面の下の帯
    // 帯の枠：panel.png を NineSliceSprite で、四隅の飾りがゆがまないように伸ばす（入力と答え合わせで同じ枠）
    const panel = CONFIG.ui.panel;
    this.band = new PIXI.NineSliceSprite({
      texture: PIXI.Assets.get(panel.image),
      leftWidth: panel.slice.left,
      rightWidth: panel.slice.right,
      topHeight: panel.slice.top,
      bottomHeight: panel.slice.bottom,
    });
    this.mainText = typeText('subheading', '', { anchorX: 0.5, anchorY: 0.5 }); // 「HOLE 3」
    // 入力中：「How many seconds to the goal?」と、入力した数字と、点滅するカーソル
    this.inputRow = new PIXI.Container();
    this.question = typeText('label', QUESTION, { anchorY: 0.5 });
    this.inputValue = typeText('subheading', '', { anchorY: 0.5 });
    this.cursor = new PIXI.Graphics();
    this.inputRow.addChild(this.question, this.inputValue, this.cursor);
    this.inputRow.visible = false;
    this.hintText = typeText('label', HINT, { anchorX: 0.5, anchorY: 1 });
    this.summary = new PIXI.Container(); // 予想、実際、差
    this.view.addChild(this.band, this.mainText, this.inputRow, this.hintText, this.summary);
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
    const bandH = THEME.band.heightPx;
    this.screenH = height;
    const captionH = typeRange('label', height).max + 8;
    const gaugeH = THEME.sample.gaugeHeight; // 速さの見本の枠の画像の高さ

    // 看板：縦横比を保って縮め、上の一部を画面の外に出す。上の帯の高さは、看板の見えている下の端に合わせる
    const sg = THEME.averageSign;
    const signTex = this.signImage.texture;
    const ss = sg.height / signTex.height;
    this.signScale = ss;
    const topH = Math.max(top.heightPx, sg.height * (1 - sg.hide) + top.gap);
    const fixedH = topH + gap + pad * 2 + b.shadowOffset + gap + bandH + gap + captionH + gaugeH + THEME.layout.bottom;
    // 左右は、背景の四隅の時計と額縁の線が隠れすぎないように、画面の幅の THEME.layout.side ずつあける
    const side = Math.max(top.margin, width * THEME.layout.side);
    const scale = Math.max(0.2, Math.min((width - side * 2 - pad * 2) / W, (height - fixedH) / H));
    const courseW = W * scale;
    const courseH = H * scale;
    const x = (width - courseW) / 2;
    const courseY = topH + gap + pad;
    const bandY = courseY + courseH + pad + b.shadowOffset + gap;
    const laneY = bandY + bandH + gap + captionH;
    const band = { x: x - pad, y: bandY, w: courseW + pad * 2, h: bandH };
    // 帯の枠の、飾り（四隅の歯車など）にかからない内側の範囲。枠の画像は帯の高さに合わせて縮める
    const ps = bandH / PIXI.Assets.get(CONFIG.ui.panel.image).height;
    const safeX = CONFIG.ui.panel.safe.x * ps;
    const safeY = CONFIG.ui.panel.safe.y * ps;
    const inner = { x: band.x + safeX, y: band.y + safeY, w: band.w - safeX * 2, h: bandH - safeY * 2 };
    this.panelScale = ps;
    this.inner = inner;
    const subH = typeRange('subheading', height).max;

    this.areas = {
      scale,
      course: { x, y: courseY, w: courseW, h: courseH },
      lane: { x, y: laneY, w: courseW, h: gaugeH },
      band,
      // 2本のバー：内側の範囲の、予想・実際・差の数字の下
      bars: { x: inner.x, y: inner.y + subH + 6, w: inner.w, h: inner.h - subH - 6 },
      screen: { w: width, h: height },
    };

    // 上の表示
    const signW = signTex.width * ss;
    setType(this.holeText, null, 'subheading', height, width / 2 - signW / 2 - side - top.margin);
    this.holeText.position.set(side, top.heightPx / 2);
    // 看板の原点（鎖の上の端）は、画面の上の外
    this.sign.position.set(width / 2, -sg.height * sg.hide);
    this.signImage.scale.set(ss);
    this.signImage.position.set(-signW / 2, 0);
    this.badgeValue.position.set((sg.numberX - 0.5) * signW, sg.numberY * sg.height);
    this.setAverage(this.average ?? null);

    // 帯：枠の画像全体を帯の高さに合わせて縮小してから、横幅を合わせる
    this.band.scale.set(ps);
    this.band.width = band.w / ps;
    this.band.height = bandH / ps;
    this.band.position.set(band.x, band.y);
    // 文字は、枠の飾りにかからない内側の範囲に、上下左右の中央をそろえて置く
    // 「HOLE 3」と入力の行は、内側の範囲で、下のキー操作の案内とまとめて上下の中央にそろえる
    const labelH = typeRange('label', height).max;
    const blockH = subH + 10 + labelH;
    const blockTop = inner.y + (inner.h - blockH) / 2;
    this.inputY = blockTop + subH / 2;
    this.mainText.position.set(inner.x + inner.w / 2, this.inputY);
    setType(this.mainText, null, 'subheading', height, inner.w);
    this.hintText.position.set(inner.x + inner.w / 2, blockTop + blockH);
    setType(this.hintText, null, 'label', height, inner.w);
    this.summary.position.set(inner.x, inner.y + subH / 2);
    this.inputKey = null;
    if (this.mode === 'input') this.placeInput();
    if (this.pairs) layoutPairs(this.summary, this.pairs, height, inner.w);

    if (this.scorecard.visible && this.lastScore) this.showScorecard(this.lastScore);
    return this.areas;
  }


  // ---- 上の表示 ----

  setHole(holeNumber) {
    setType(this.holeText, `HOLE ${holeNumber}`, 'subheading', this.screenH);
  }

  // まだ1ホールも終えていないときは「--」。小数第2位まで
  // 木の部分からはみ出さない大きさにする（幅は中見出しの大きさの範囲で縮め、高さが上限をこえるときはさらに縮める）
  // bump：平均点を更新したとき（点数がすべて止まったとき）に true。看板が一度だけ少し大きく揺れる
  // そのときゲーム画面は点数の画面に隠れているので、揺れは次にゲーム画面が見えたとき（releaseBump）に始める
  setAverage(average, { bump = false } = {}) {
    this.average = average;
    const sg = THEME.averageSign;
    const tex = this.signImage.texture;
    const ss = this.signScale ?? sg.height / tex.height;
    setType(this.badgeValue, average === null ? '--' : Score.format(average), 'subheading', this.screenH, tex.width * ss * sg.numberMaxW);
    const maxH = tex.height * ss * sg.numberMaxH;
    if (this.badgeValue.height > maxH) this.badgeValue.scale.set(this.badgeValue.scale.x * (maxH / this.badgeValue.height));
    if (bump) this.bumpPending = true;
  }

  // ゲーム画面がまた見えたときに呼ぶ：平均点が更新されていたら、看板を一度だけ大きく揺らす
  releaseBump() {
    if (!this.bumpPending) return;
    this.bumpPending = false;
    this.bumpMs = 0;
  }

  // ---- 帯 ----

  // ホールの始め：「HOLE 3」
  showIntro(holeNumber) {
    this.mode = 'intro';
    this.mainText.visible = true;
    this.inputRow.visible = false;
    setType(this.mainText, `HOLE ${holeNumber}`, 'subheading', this.screenH, this.inner.w);
    this.hintText.visible = true;
    this.summary.visible = false;
    this.pairs = null;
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
  }

  // 入力の行：質問（ラベル）、数字（ビットマップフォント）、カーソルを横に並べ、帯の枠の内側の範囲の真ん中に置く
  placeInput() {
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
    const inner = this.inner;
    this.inputRow.scale.set(Math.min(1, inner.w / w));
    this.inputRow.position.set(inner.x + inner.w / 2 - (w * this.inputRow.scale.x) / 2, this.inputY);
  }

  // 答え合わせ中：予想だけを出し、下にバー
  showRunning(predicted) {
    this.mode = 'running';
    this.mainText.visible = false;
    this.inputRow.visible = false;
    this.hintText.visible = false;
    this.pairs = [{ label: 'GUESS', value: Score.format(predicted) }];
    layoutPairs(this.summary, this.pairs, this.screenH, this.inner.w);
    this.summary.visible = true;
  }

  // 結果：予想、実際、差（点数は js/scoreReveal.js の点数の画面で出す）
  showResult(result) {
    this.mode = 'result';
    this.pairs = [
      { label: 'GUESS', value: Score.format(result.predicted) },
      { label: 'ACTUAL', value: Score.format(result.actual) },
      { label: 'DIFFERENCE', value: Score.formatDiff(result.diff) },
    ];
    layoutPairs(this.summary, this.pairs, this.screenH, this.inner.w);
    this.summary.visible = true;
    this.hintText.visible = false;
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
    const headers = ['HOLE', 'GUESS', 'ACTUAL', 'DIFFERENCE', 'SCORE'];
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

    const title = typeText('heading', 'SCORECARD', { anchorX: 0.5, anchorY: 0 });
    setType(title, null, 'heading', sh, cardW - t.padding * 2);
    title.position.set(cardW / 2, t.padding);
    card.addChild(title);

    const unitW = (cardW - t.padding * 2) / widths.reduce((a, b) => a + b, 0);
    const colX = [];
    widths.reduce((acc, w, i) => { colX[i] = t.padding + acc * unitW; return acc + w; }, 0);
    // 見出しの行はラベル（Web フォント）、数字の行はビットマップフォント
    const cell = (value, col, row) => {
      const c = typeText(row === 0 ? 'label' : 'subheading', value, { anchorX: 1, anchorY: 0.5 });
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
    const avgLabel = typeText('label', 'AVERAGE OF 9 HOLES', { anchorY: 0.5 });
    setType(avgLabel, null, 'label', sh);
    const avgValue = typeText('display', avg === null ? '--' : Score.format(avg), { anchorY: 0.5 });
    setType(avgValue, null, 'display', sh, cardW - t.padding * 2 - avgLabel.width - 20);
    avgValue.x = avgLabel.width + 20;
    avgRow.addChild(avgLabel, avgValue);
    avgRow.position.set(cardW / 2 - (avgValue.x + avgValue.width) / 2, avgY + size('display') / 2);
    card.addChild(avgRow);

    const foot = typeText('label', 'Times are in seconds (guess, actual, difference)  ·  Press R to start again from hole 1', { anchorX: 0.5, anchorY: 1 });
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
    // 看板の揺れ：いつもはゆっくり小さく左右に揺れ、平均点が更新されたときだけ一度大きく揺れて、元の揺れに戻る
    const sg = THEME.averageSign;
    this.swingMs = (this.swingMs + dtMs) % sg.swingPeriodMs;
    let deg = sg.swingDeg * Math.sin((this.swingMs / sg.swingPeriodMs) * Math.PI * 2);
    if (this.bumpMs !== null) {
      this.bumpMs += dtMs;
      const k = Math.min(1, this.bumpMs / sg.bumpMs);
      deg += sg.bumpDeg * (1 - k) * (1 - k) * Math.sin(k * sg.bumpSwings * Math.PI * 2);
      if (k >= 1) this.bumpMs = null;
    }
    this.sign.rotation = (deg * Math.PI) / 180;
  }
}
