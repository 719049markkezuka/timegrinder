import { CONFIG } from './config.js';
import { Score } from './score.js';
import { THEME } from './theme.js';
import { makeText, bandText, drawBand, drawBoard, BlockButton } from './gloss.js';

// 画面の配置（上の表示 → コースの盤面 → 帯 → 速さの見本の盤面）と、
// 上の表示（ホール番号と平均点のバッジ）、盤面の下の帯（入力、答え合わせ、予想・実際・差）、スコアカード

const HINT = '数字と . で入力　Backspace で1文字消す　Enter で送信　R でやり直し';

// 文字が幅に収まらないときだけ縮める
function fitWidth(t, maxW) {
  t.scale.set(1);
  if (t.width > maxW) t.scale.set(maxW / t.width);
}

export class Hud {
  constructor() {
    this.view = new PIXI.Container();

    // 上の表示：左上にホール番号、中央に平均点のバッジ
    this.holeText = makeText('HOLE 1', THEME.size.hole, { color: THEME.top.holeColor, weight: THEME.font.heavy, anchorY: 0.5 });
    this.badge = new PIXI.Graphics();
    this.badgeLabel = makeText('平均点', THEME.size.badgeLabel, { anchorX: 0.5, anchorY: 0.5 });
    this.badgeValue = makeText('--', THEME.size.badge, { weight: THEME.font.heavy, anchorX: 0.5, anchorY: 0.5 });
    this.view.addChild(this.holeText, this.badge, this.badgeLabel, this.badgeValue);

    // 盤面の下の帯
    this.band = new PIXI.Graphics();
    this.mainText = bandText('', THEME.size.band); // 「HOLE 3」や「ゴールまで何秒？」
    this.hintText = makeText(HINT, THEME.size.label, {
      color: THEME.sample.captionColor, anchorX: 0.5, anchorY: 1,
    });
    this.summaryText = bandText('', THEME.size.bandSmall + 4, THEME.band.textColor, 0, 0.5); // 予想、実際、差
    this.view.addChild(this.band, this.mainText, this.hintText, this.summaryText);
    this.inputKey = null;

    // スコアカード
    this.scorecard = new PIXI.Container();
    this.scorecard.visible = false;
    this.view.addChild(this.scorecard);

    this.areas = null;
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
    const captionH = THEME.size.label + 8;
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
    this.holeText.position.set(top.margin, top.heightPx / 2);
    const bw = top.badge.width;
    const bh = top.badge.height;
    const bx = width / 2 - bw / 2;
    const by = top.heightPx / 2 - bh / 2;
    const g = this.badge.clear();
    g.roundRect(bx, by, bw, bh, top.badge.radius).fill(top.badge.fill);
    g.roundRect(bx + 6, by + 5, bw - 12, bh * 0.4, top.badge.radius * 0.6).fill({ color: 0xffffff, alpha: top.badge.gloss });
    g.roundRect(bx, by, bw, bh, top.badge.radius).stroke({ width: top.badge.rimWidth, color: top.badge.rim });
    this.badgeLabel.position.set(width / 2, by + 13);
    this.badgeValue.position.set(width / 2, by + bh / 2 + 7);

    // 帯
    drawBand(this.band.clear(), band.x, band.y, band.w, band.h);
    this.mainText.position.set(band.x + band.w / 2, band.y + band.h / 2 - 10);
    this.hintText.position.set(band.x + band.w / 2, band.y + band.h - 6);
    fitWidth(this.hintText, band.w - 40);
    this.summaryText.position.set(band.x + 20, band.y + 28);
    this.inputKey = null;

    if (this.scorecard.visible && this.lastScore) this.showScorecard(this.lastScore);
    return this.areas;
  }

  // ---- 上の表示 ----

  setHole(holeNumber) {
    this.holeText.text = `HOLE ${holeNumber}`;
  }

  // まだ1ホールも終えていないときは「--」
  setAverage(average) {
    this.badgeValue.text = average === null ? '--' : Score.format(average);
    fitWidth(this.badgeValue, THEME.top.badge.width - 16);
  }

  // ---- 帯 ----

  // ホールの始め：「HOLE 3」
  showIntro(holeNumber) {
    this.mode = 'intro';
    this.hintText.text = HINT;
    this.mainText.text = `HOLE ${holeNumber}`;
    this.mainText.visible = true;
    this.hintText.visible = true;
    this.summaryText.visible = false;
  }

  // 入力中：「ゴールまで何秒？ 3.25| 秒」。カーソルは実際の時間で点滅する
  showInput(value, now) {
    const on = Math.floor(now / THEME.band.cursorBlinkMs) % 2 === 0;
    const key = `${value}|${on}`;
    if (this.mode === 'input' && key === this.inputKey) return;
    this.mode = 'input';
    this.inputKey = key;
    this.mainText.text = `ゴールまで何秒？　${value}${on ? '|' : ' '} 秒`;
    fitWidth(this.mainText, this.areas.band.w - 40);
    this.hintText.text = HINT;
    this.mainText.visible = true;
    this.hintText.visible = true;
    this.summaryText.visible = false;
  }

  // 答え合わせ中：予想だけを出し、下にバー
  showRunning(predicted) {
    this.mode = 'running';
    this.mainText.visible = false;
    this.hintText.visible = false;
    this.summaryText.text = `予想 ${Score.format(predicted)} 秒`;
    this.summaryText.visible = true;
  }

  // 結果：予想、実際、差（点数は js/scoreReveal.js の点数の画面で出す）
  showResult(result) {
    this.mode = 'result';
    this.summaryText.text = `予想 ${Score.format(result.predicted)}　実際 ${Score.format(result.actual)}　差 ${Score.formatDiff(result.diff)} 秒`;
    fitWidth(this.summaryText, this.areas.band.w - 40);
    this.summaryText.visible = true;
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
    const headers = ['HOLE', '予想', '実際', '差', '点数'];
    const widths = [1, 1.5, 1.5, 1.5, 1.7];
    const rows = score.results.length + 1;
    const cardW = t.width;
    const titleH = THEME.size.cardTitle + 24;
    const tableY = t.padding + titleH;
    const avgY = tableY + t.rowHeight * rows + 20;
    const back = THEME.button.back;
    const buttonY = avgY + 56;
    const cardH = buttonY + back.height + THEME.button.depthPx + 16 + THEME.size.label + t.padding;

    // 後ろを暗くして、真ん中に盤面
    const g = new PIXI.Graphics();
    g.rect(0, 0, sw, sh).fill({ color: THEME.board.shadow, alpha: 0.55 });
    sc.addChild(g);
    const card = new PIXI.Container();
    sc.addChild(card);
    const cg = new PIXI.Graphics();
    drawBoard(cg, 0, 0, cardW, cardH);
    card.addChild(cg);

    const title = bandText('SCORECARD', THEME.size.cardTitle, THEME.band.textColor, 0.5, 0);
    title.position.set(cardW / 2, t.padding);
    card.addChild(title);

    const unitW = (cardW - t.padding * 2) / widths.reduce((a, b) => a + b, 0);
    const colX = [];
    widths.reduce((acc, w, i) => { colX[i] = t.padding + acc * unitW; return acc + w; }, 0);
    const cell = (value, col, row, color = 0xffffff) => {
      const c = makeText(value, THEME.size.cardCell, { color, weight: row === 0 ? THEME.font.heavy : THEME.font.weight, anchorX: 1, anchorY: 0.5 });
      c.position.set(colX[col] + widths[col] * unitW - 8, tableY + row * t.rowHeight + t.rowHeight / 2);
      fitWidth(c, widths[col] * unitW - 12);
      card.addChild(c);
    };
    // 行のしま模様
    for (let row = 1; row < rows; row += 2) {
      cg.roundRect(t.padding - 6, tableY + row * t.rowHeight, cardW - t.padding * 2 + 12, t.rowHeight, 8).fill({ color: THEME.board.grid, alpha: 0.6 });
    }
    headers.forEach((h, col) => cell(h, col, 0, THEME.top.holeColor));
    score.results.forEach((r, i) => {
      const row = i + 1;
      cell(String(i + 1), 0, row);
      cell(r ? Score.format(r.predicted) : '-', 1, row);
      cell(r ? Score.format(r.actual) : '-', 2, row);
      cell(r ? Score.formatDiff(r.diff) : '-', 3, row);
      cell(r ? Score.format(r.points) : '-', 4, row, THEME.band.accent);
    });

    const avg = score.average;
    const avgText = bandText(`9ホールの平均点　${avg === null ? '--' : Score.format(avg)} 点`, THEME.size.cardTitle, THEME.band.accent, 0.5, 0);
    avgText.position.set(cardW / 2, avgY);
    card.addChild(avgText);

    const foot = makeText('秒の単位：予想、実際、差　／　R キーで 1番ホールから始める', THEME.size.label, {
      color: THEME.sample.captionColor, anchorX: 0.5, anchorY: 1,
    });
    foot.position.set(cardW / 2, cardH - t.padding / 2);
    card.addChild(foot);

    // TITLE ボタン：押したらスタート画面に戻る
    this.titleButton = new BlockButton('TITLE', back, () => {
      if (this.onTitle) this.onTitle();
    });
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
