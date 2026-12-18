import { CONFIG } from './config.js';

// 予想の入力：キーボードの数字と小数点で、秒数を1文字ずつ入れる
export class Prediction {
  constructor() {
    this.text = '';
  }

  clear() {
    this.text = '';
  }

  // 1文字足す。入れられない文字は無視して false を返す
  add(ch) {
    const { maxIntDigits, decimals } = CONFIG.predict;
    const [intPart, decPart] = this.text.split('.');
    if (ch === '.') {
      if (this.text.includes('.')) return false;
      this.text = this.text === '' ? '0.' : `${this.text}.`;
      return true;
    }
    if (!/^[0-9]$/.test(ch)) return false;
    if (decPart !== undefined) {
      if (decPart.length >= decimals) return false;
    } else if (intPart === '0') {
      this.text = ch; // 「0」のあとの数字は「05」ではなく「5」にする
      return true;
    } else if (intPart.length >= maxIntDigits) {
      return false;
    }
    this.text += ch;
    return true;
  }

  // Backspace：1文字消す
  backspace() {
    this.text = this.text.slice(0, -1);
  }

  // 送信できる値（秒）。まだ数字がないときは null
  get value() {
    if (!/[0-9]/.test(this.text)) return null;
    return Number(this.text);
  }
}

// スコア：ホールごとの予想、実際、差、点数と、平均点
export class Score {
  constructor(holeCount) {
    this.holeCount = holeCount;
    this.reset();
  }

  // 1番ホールから始め直す
  reset() {
    this.holeIndex = 0;
    this.results = Array.from({ length: this.holeCount }, () => null);
  }

  get holeNumber() {
    return this.holeIndex + 1;
  }

  get isLastHole() {
    return this.holeIndex === this.holeCount - 1;
  }

  nextHole() {
    this.holeIndex += 1;
  }

  // 今のホールをやり直す
  resetHole() {
    this.results[this.holeIndex] = null;
  }

  // 答え合わせの結果を記録する。predicted と actual は秒
  record(predicted, actual) {
    const diff = predicted - actual;
    const result = { predicted, actual, diff, points: Score.points(predicted, actual) };
    this.results[this.holeIndex] = result;
    return result;
  }

  // 点数（100点満点）＝ 100 ×（1 − 差の絶対値 ÷ 実際の時間）。0点より下にはしない
  static points(predicted, actual) {
    if (actual <= 0) return 0;
    return Math.max(0, 100 * (1 - Math.abs(predicted - actual) / actual));
  }

  // 終わったホールの平均点。まだないときは null
  get average() {
    const done = this.results.filter((r) => r !== null);
    if (done.length === 0) return null;
    return done.reduce((a, r) => a + r.points, 0) / done.length;
  }

  // 秒や点数を小数第2位まで
  static format(v) {
    return v.toFixed(2);
  }

  // 差を「+0.25」「-1.10」の形にする
  static formatDiff(diff) {
    const s = Math.abs(diff).toFixed(2);
    if (s === '0.00') return s;
    return diff > 0 ? `+${s}` : `-${s}`;
  }
}
