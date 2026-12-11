import { CONFIG } from './config.js';

// 押している時間を測り、光が進んだ距離を計算する
// 時刻はすべて performance.now()（ミリ秒）で受け取る
export class Charge {
  constructor() {
    this.startTime = null; // 押し始めた時刻。押していないときは null
    this.elapsedSeconds = 0; // 押し始めてからの実際の経過秒数
  }

  get isCharging() {
    return this.startTime !== null;
  }

  // 押し始め：0 から測り直す
  start(now) {
    this.startTime = now;
    this.elapsedSeconds = 0;
  }

  // 押している間：実際の経過秒数を計算する
  update(now) {
    if (this.isCharging) {
      this.elapsedSeconds = (now - this.startTime) / 1000;
    }
  }

  // 離したとき：その時点の値で止める
  stop(now) {
    if (this.isCharging) {
      this.update(now);
      this.startTime = null;
    }
  }

  // 取り消し：ためた光を 0 に戻す
  reset() {
    this.startTime = null;
    this.elapsedSeconds = 0;
  }

  // 光が進んだ距離（km）
  get distanceKm() {
    return this.elapsedSeconds * CONFIG.lightSpeedKmPerSec;
  }

  // 地球何周分か
  get earthLaps() {
    return this.distanceKm / CONFIG.earthCircumferenceKm;
  }

  // 今の段階と、その段階の中でどこまで進んだか（0〜1）
  get stage() {
    return stageAt(this.distanceKm);
  }
}

// 光の距離から、段階の番号と段階の中の割合を求める
export function stageAt(distanceKm) {
  const stages = CONFIG.chargeStages;
  let index = 0;
  stages.forEach((stage, i) => {
    if (distanceKm >= stage.distanceKm) index = i;
  });
  const start = stages[index].distanceKm;
  const end = index + 1 < stages.length ? stages[index + 1].distanceKm : CONFIG.lastStageDeepAtKm;
  const progress = Math.min(1, Math.max(0, (distanceKm - start) / (end - start)));
  return { index, progress };
}
