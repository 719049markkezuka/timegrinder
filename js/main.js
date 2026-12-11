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

// ボールからマウスの方向への点線の矢印
const aim = new PIXI.Graphics();
app.stage.addChild(aim);
let aimAngle = -Math.PI / 2; // 最初は上向き

window.addEventListener('pointermove', (e) => {
  const dx = e.clientX - ball.centerX;
  const dy = e.clientY - ball.centerY;
  if (Math.hypot(dx, dy) > CONFIG.ball.radius) aimAngle = Math.atan2(dy, dx);
});

function drawAim() {
  aim.clear();
  if (ball.state !== 'aiming') return; // 狙っているときだけ表示する
  const a = CONFIG.aim;
  const cos = Math.cos(aimAngle);
  const sin = Math.sin(aimAngle);
  const start = CONFIG.ball.radius + a.gap;
  const end = start + a.length;
  const style = { width: a.width, color: ball.color, alpha: a.alpha, cap: 'round' };

  for (let d = start; d < end - a.headSize; d += a.dash + a.dashGap) {
    const d2 = Math.min(d + a.dash, end - a.headSize);
    aim.moveTo(ball.centerX + cos * d, ball.centerY + sin * d)
      .lineTo(ball.centerX + cos * d2, ball.centerY + sin * d2)
      .stroke(style);
  }
  // 矢じり
  const tipX = ball.centerX + cos * end;
  const tipY = ball.centerY + sin * end;
  const backX = tipX - cos * a.headSize;
  const backY = tipY - sin * a.headSize;
  const half = a.headSize * 0.6;
  aim.poly([
    tipX, tipY,
    backX - sin * half, backY + cos * half,
    backX + sin * half, backY - cos * half,
  ]).fill({ color: ball.color, alpha: a.alpha });
}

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

// 前のショットと、使っている縮尺を表示する
const infoStyle = { fill: CONFIG.infoText.color, fontSize: CONFIG.infoText.fontSize };
const shotText = new PIXI.Text({ text: '前のショット：まだありません', style: infoStyle });
shotText.anchor.set(0, 1);
app.stage.addChild(shotText);

const scaleDenominator = CONFIG.shot.scaleDenominator.toLocaleString('ja-JP');
const scaleText = new PIXI.Text({
  text: `縮尺 1/${scaleDenominator}（光の距離 ${scaleDenominator} km → ボールの速さ 1 px/秒）`,
  style: infoStyle,
});
scaleText.anchor.set(1, 1);
app.stage.addChild(scaleText);

// 最初はボールを画面の中央に置く
ball.setCenter(app.screen.width / 2, app.screen.height / 2);
effect.setCenter(ball.centerX, ball.centerY);

// 画面サイズが変わっても配置を保つ
function layout() {
  const { width, height } = app.screen;
  const m = CONFIG.infoText.margin;
  ball.keepInside(width, height);
  chargeText.position.set(width / 2, CONFIG.chargeText.marginTop);
  shotText.position.set(m, height - m);
  scaleText.position.set(width - m, height - m);
}
layout();
app.renderer.on('resize', layout);

// 操作：待機 →（スペースを押す）チャージ →（離す）狙う →（クリック）発射
//       狙っているときに Esc で取り消して待機に戻る。状態の切り替えは ball.js
const charge = new Charge();

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    ball.cancel(charge);
    return;
  }
  if (e.code !== 'Space') return;
  e.preventDefault();
  if (e.repeat) return; // 押しっぱなしの連続入力は無視
  ball.startCharge(performance.now(), charge); // 待機のときだけ始まる
});

window.addEventListener('keyup', (e) => {
  if (e.code !== 'Space') return;
  e.preventDefault();
  ball.confirmCharge(performance.now(), charge);
});

// 押したまま画面から離れたら、その値で確定して狙う状態にする
window.addEventListener('blur', () => {
  ball.confirmCharge(performance.now(), charge);
});

// クリックで、矢印の方向へ発射する
window.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (!ball.fire(aimAngle, charge)) return;
  const km = Math.floor(charge.distanceKm).toLocaleString('ja-JP');
  shotText.text = `前のショット：${km} km（段階${charge.stage.index + 1}）`;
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
  ball.move(ticker.deltaMS, app.screen.width, app.screen.height);
  // 演出はボールについていく。飛んでいる間は弾いた場所に残る
  if (ball.state !== 'flying') effect.setCenter(ball.centerX, ball.centerY);
  effect.update(ticker.deltaMS, ball.effectMode, charge.distanceKm, ball.color);
  drawAim();
  updateChargeText();
});
