import { CONFIG } from './config.js';
import { Charge } from './charge.js';
import { Ball } from './ball.js';
import { Effect } from './effect.js';

// PixiJS アプリを画面いっぱいに作る
const app = new PIXI.Application();
await app.init({
  background: CONFIG.backgroundColor,
  resizeTo: window,
  antialias: true,
});
document.body.appendChild(app.canvas);

// ボールの後ろに、光の渦の演出を置く
const effect = new Effect();
app.stage.addChild(effect.view);

// 中央にボールを1つ描く
const ball = new Ball();
app.stage.addChild(ball.view);

// 画面上部に光エネルギーを表示する
const chargeText = new PIXI.Text({
  text: '',
  style: {
    fill: CONFIG.chargeText.color,
    fontSize: CONFIG.chargeText.fontSize,
    align: 'center',
  },
});
chargeText.anchor.set(0.5, 0);
app.stage.addChild(chargeText);

// 画面サイズが変わっても配置を保つ
function layout() {
  ball.setCenter(app.screen.width / 2, app.screen.height / 2);
  effect.setCenter(app.screen.width / 2, app.screen.height / 2);
  chargeText.position.set(app.screen.width / 2, CONFIG.chargeText.marginTop);
}
layout();
app.renderer.on('resize', layout);

// スペースキーで光をためる
const charge = new Charge();

window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space') return;
  e.preventDefault();
  if (e.repeat || charge.isCharging) return; // 押しっぱなしの連続入力は無視
  charge.start(performance.now());
});

window.addEventListener('keyup', (e) => {
  if (e.code !== 'Space') return;
  e.preventDefault();
  charge.stop(performance.now());
});

// 押したまま画面から離れたら、そこで止める
window.addEventListener('blur', () => {
  charge.stop(performance.now());
});

// 毎フレーム、実際の時刻から計算し直して表示する
function updateChargeText() {
  const seconds = charge.elapsedSeconds.toFixed(2);
  const km = Math.floor(charge.distanceKm).toLocaleString('ja-JP');
  const laps = charge.earthLaps.toFixed(2);
  chargeText.text = `経過時間：${seconds} 秒\n光が進んだ距離：${km} km\n地球 ${laps} 周分`;
}

app.ticker.add((ticker) => {
  const now = performance.now();
  charge.update(now);
  ball.update(now, charge);
  effect.update(ticker.deltaMS, charge, CONFIG.chargeStages[ball.stageIndex].color);
  updateChargeText();
});
