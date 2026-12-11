// スコアの管理：ホールごとのパーと打数、使った光の距離、合計
export class Score {
  constructor(pars) {
    this.pars = pars; // 各ホールのパー
    this.reset();
  }

  // 1番ホールから始め直す
  reset() {
    this.holeIndex = 0;
    this.results = this.pars.map(() => null); // 終わったホールの打数。まだなら null
    this.resetHole();
  }

  // 今のホールをやり直す（今のホールの打数と光の距離を 0 にする）
  resetHole() {
    this.strokes = 0;
    this.holeKm = 0;
    this.results[this.holeIndex] = null;
  }

  get par() {
    return this.pars[this.holeIndex];
  }

  get holeNumber() {
    return this.holeIndex + 1;
  }

  get isLastHole() {
    return this.holeIndex === this.pars.length - 1;
  }

  // 1打打った
  addStroke(distanceKm) {
    this.strokes += 1;
    this.holeKm += distanceKm;
  }

  // ゴールした：今のホールの打数を記録する
  finishHole() {
    this.results[this.holeIndex] = this.strokes;
  }

  // 次のホールへ
  nextHole() {
    this.holeIndex += 1;
    this.resetHole();
  }

  get totalPar() {
    return this.pars.reduce((a, b) => a + b, 0);
  }

  get totalStrokes() {
    return this.results.reduce((a, b) => a + (b ?? 0), 0);
  }

  // パーとの差を、ゴルフの呼び方にする
  static label(strokes, par) {
    if (strokes === 1) return 'HOLE IN ONE';
    const diff = strokes - par;
    const names = { '-3': 'ALBATROSS', '-2': 'EAGLE', '-1': 'BIRDIE', 0: 'PAR', 1: 'BOGEY', 2: 'DOUBLE BOGEY', 3: 'TRIPLE BOGEY' };
    const name = names[diff] ?? '';
    return `${Score.formatDiff(diff)} ${name}`.trim();
  }

  // パーとの差を「-1」「0」「+2」の形にする
  static formatDiff(diff) {
    if (diff > 0) return `+${diff}`;
    return String(diff);
  }
}
