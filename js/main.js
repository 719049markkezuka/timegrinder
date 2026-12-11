import { CONFIG } from './config.js';
import { Charge } from './charge.js';
import { Ball } from './ball.js';
import { Effect } from './effect.js';
import { Cockpit } from './cockpit.js';
import { Course, HOLES } from './course.js';
import { Score } from './score.js';
import { THEME } from './theme.js';

// PixiJS アプリを画面いっぱいに作る
const app = new PIXI.Application();
await app.init({
  background: CONFIG.backgroundColor,
  resizeTo: window,
  antialias: true,
});
document.body.appendChild(app.canvas);

// Web フォント（index.html で読み込む）が使えるようになるまで待ってから、PixiJS で文字を描く
// 日本語の字は使う字だけが読み込まれるので、画面に出す字をまとめて渡す
// ネットにつながらないときでも始められるよう、待つのは最大 4 秒
const FONT_SAMPLE = '経過時間光の距離地球周回段階前のショット：まだありません縮尺（→ボールの速さ/秒）打数合計差キーで番ホールから始める後に次スコアカード周'
  + 'HOLEPARGOALSCORECARDBIRDIEBOGEYEAGLEALBATROSSDOUBLETRIPLEINONE0123456789.,+-km px';
async function loadFonts() {
  if (!document.fonts) return;
  const size = '20px';
  const wait = Promise.all([
    document.fonts.load(`${THEME.font.weight} ${size} "M PLUS Rounded 1c"`, FONT_SAMPLE),
    document.fonts.load(`${THEME.font.weight} ${size} "JetBrains Mono"`, '0123456789.,+-km'),
  ]).catch(() => {});
  await Promise.race([wait, new Promise((resolve) => setTimeout(resolve, 4000))]);
}
await loadFonts();

// 奥から：窓の外の宇宙と装置 → コース → 渦の演出 → ボール → 矢印 → 窓の枠と計器盤
const cockpit = new Cockpit(app.renderer);
app.stage.addChild(cockpit.back);

// 窓の中のコース（障害物とゴール）
const course = new Course();
app.stage.addChild(course.view);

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

// 窓の枠と計器盤は、ボールや演出より手前に置く
app.stage.addChild(cockpit.front);

// スコア（9ホール分のパーと打数）は score.js
const charge = new Charge();
const score = new Score(HOLES.map((h) => h.par));

// 進み方：'play'（プレー中）→ 'holeDone'（ゴールして次のホールを待つ）→ … → 'scorecard'
let phase = 'play';
let introMsLeft = 0; // 「HOLE / PAR」を出しておく残り時間（ミリ秒）
let nextMsLeft = 0; // 次のホールへ進むまでの残り時間（ミリ秒）

// 画面サイズが変わっても配置を保つ。ボールが動けるのは窓の中だけ
let bounds = null;
function layout() {
  const result = cockpit.layout(app.screen.width, app.screen.height);
  bounds = result.bounds;
  course.layout(bounds);
  ball.setHome(result.home.x, result.home.y); // スタートはチャージ装置の上
  // まだ打っていないときは装置の上に乗せる。打ったあとは窓の中に収める
  if (score.strokes === 0 && ball.state !== 'flying') ball.setCenter(ball.homeX, ball.homeY);
  else ball.keepInside(bounds);
  if (ball.state !== 'flying') effect.setCenter(ball.centerX, ball.centerY);
  if (phase === 'scorecard') cockpit.showScorecard(score);
}
layout();
app.renderer.on('resize', layout);

function updateHoleInfo() {
  cockpit.setHoleInfo(score.holeNumber, score.par, score.strokes);
}

// 今のホールを、チャージ装置の上から始める
function startHole() {
  course.loadHole(score.holeIndex);
  charge.reset();
  ball.reset();
  course.reset();
  phase = 'play';
  nextMsLeft = 0;
  introMsLeft = CONFIG.course.holeIntroMs;
  cockpit.hideScorecard();
  cockpit.resetLastShot();
  cockpit.showBanner(`HOLE ${score.holeNumber}`, `PAR ${score.par}`);
  updateHoleInfo();
}

// R：今のホールをやり直す。スコアカードの画面では 1番ホールから
function restart() {
  if (phase === 'scorecard') score.reset();
  else score.resetHole();
  startHole();
}

// ゴールした：打数とパーとの差を出し、3秒後に次へ
function finishHole() {
  score.finishHole();
  phase = 'holeDone';
  nextMsLeft = CONFIG.course.nextHoleMs;
  introMsLeft = 0;
  const km = Math.floor(score.holeKm).toLocaleString('ja-JP');
  const next = score.isLastHole ? '3秒後にスコアカード' : '3秒後に次のホール';
  cockpit.showBanner(
    Score.label(score.strokes, score.par),
    `打数 ${score.strokes} / PAR ${score.par}　光の距離 ${km} km\n${next}`,
  );
}

function goNext() {
  if (score.isLastHole) {
    phase = 'scorecard';
    cockpit.hideBanner();
    cockpit.showScorecard(score);
    return;
  }
  score.nextHole();
  startHole();
}

startHole();

// 操作：待機 →（スペースを押す）チャージ →（離す）狙う →（クリック）発射
//       狙っているときに Esc で取り消して待機に戻る。状態の切り替えは ball.js
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    ball.cancel(charge);
    return;
  }
  if (e.code === 'KeyR') {
    restart();
    return;
  }
  if (e.code !== 'Space') return;
  e.preventDefault();
  if (e.repeat) return; // 押しっぱなしの連続入力は無視
  if (phase !== 'play') return;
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
  if (e.button !== 0 || phase !== 'play') return;
  if (!ball.fire(aimAngle, charge)) return;
  score.addStroke(charge.distanceKm);
  updateHoleInfo();
  cockpit.setLastShot(charge.distanceKm, charge.stage.index + 1);
});

// 毎フレーム、実際の時刻から計算し直して表示する
app.ticker.add((ticker) => {
  const now = performance.now();
  const dtMs = ticker.deltaMS;
  charge.update(now);
  ball.update(now, charge);
  ball.move(dtMs, bounds, course, now);
  course.update(now, dtMs);
  cockpit.animate(dtMs); // 惑星をゆっくり回す

  // 動く障害物が、止まっているボールにぶつかったら押しのける
  if (ball.state === 'idle' || ball.state === 'charging' || ball.state === 'aiming') {
    course.collide(ball, now);
    ball.stop();
    ball.keepInside(bounds);
  }

  // ホールの流れ（時間は deltaMS で数える）
  if (phase === 'play' && ball.state === 'goal') finishHole();
  if (introMsLeft > 0) {
    introMsLeft -= dtMs;
    if (introMsLeft <= 0 && phase === 'play') cockpit.hideBanner();
  }
  if (phase === 'holeDone') {
    nextMsLeft -= dtMs;
    if (nextMsLeft <= 0) goNext();
  }

  // 演出はボールについていく。飛んでいる間は弾いた場所に残る
  if (ball.state !== 'flying') effect.setCenter(ball.centerX, ball.centerY);
  effect.update(dtMs, ball.effectMode, charge.distanceKm, ball.color);
  drawAim();
  // チャージの演出はボールのある場所で起こる。装置はボールが乗っているときだけ光る
  const onDevice = Math.hypot(ball.centerX - ball.homeX, ball.centerY - ball.homeY) < 1;
  cockpit.update(now, charge, ball.effectMode, ball.color, onDevice);
});
