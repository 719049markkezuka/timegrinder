import { CONFIG } from './config.js';
import { Charge } from './charge.js';
import { Ball } from './ball.js';
import { Effect } from './effect.js';
import { Hud } from './hud.js';
import { Scenery } from './scenery.js';
import { Course, HOLES } from './course.js';
import { Score } from './score.js';
import { THEME } from './theme.js';
import { P, INK, dotLine, dotTriangle } from './pixel.js';

// PixiJS アプリを画面いっぱいに作る
// ドット絵なので、なめらかにする処理（アンチエイリアス）は使わず、拡大はニアレストネイバー
PIXI.TextureSource.defaultOptions.scaleMode = 'nearest';
const app = new PIXI.Application();
await app.init({
  background: THEME.colors.paper,
  resizeTo: window,
  antialias: false,
  roundPixels: true,
  resolution: window.devicePixelRatio || 1,
  autoDensity: true,
});
document.body.appendChild(app.canvas);

// ドットの Web フォント（index.html で読み込む DotGothic16）が使えるようになるまで待ってから、PixiJS で文字を描く
// 日本語の字は使う字だけが読み込まれるので、画面に出す字をまとめて渡す
// ネットにつながらないときでも始められるよう、待つのは最大 4 秒
const FONT_SAMPLE = '経過時間光の距離地球周回段階前のショット：まだありません縮尺（→ボールの速さ/秒）打数合計差キーで番ホールから始める後に次スコアカード周'
  + 'HOLEPARGOALSCORECARDBIRDIEBOGEYEAGLEALBATROSSDOUBLETRIPLEINONE0123456789.,+-km px';
async function loadFonts() {
  if (!document.fonts) return;
  const wait = Promise.all([
    document.fonts.load(`${THEME.size.label}px "DotGothic16"`, FONT_SAMPLE),
    document.fonts.load(`${THEME.size.value}px "DotGothic16"`, FONT_SAMPLE),
  ]).catch(() => {});
  await Promise.race([wait, new Promise((resolve) => setTimeout(resolve, 4000))]);
}
await loadFonts();

// 奥から：飾り（地面、星、雲）→ コース → 粒の演出 → ボール → 矢印 → 上の端の表示
const scenery = new Scenery();
app.stage.addChild(scenery.view);

const course = new Course();
app.stage.addChild(course.view);

// ボールの後ろに、ドットの粒が集まる演出を置く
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

// 狙っているときだけ、ドットの点線と三角の矢じりで方向を示す
function drawAim() {
  aim.clear();
  if (ball.state !== 'aiming') return;
  const a = THEME.aim;
  const cos = Math.cos(aimAngle);
  const sin = Math.sin(aimAngle);
  const start = CONFIG.ball.radius + a.gap;
  const end = start + a.length;
  const head = a.headDots * P;
  const back = end - head;
  const x = ball.centerX;
  const y = ball.centerY;
  dotLine(aim, x + cos * start, y + sin * start, x + cos * back, y + sin * back, INK, [a.dashDots, a.gapDots]);
  const half = head * 0.6;
  const bx = x + cos * back;
  const by = y + sin * back;
  dotTriangle(aim, x + cos * end, y + sin * end, bx - sin * half, by + cos * half, bx + sin * half, by - cos * half, INK);
}

// 上の端の文字の表示、知らせ、スコアカードは、いちばん手前
const hud = new Hud();
app.stage.addChild(hud.view);

// スコア（9ホール分のパーと打数）は score.js
const charge = new Charge();
const score = new Score(HOLES.map((h) => h.par));

// 進み方：'play'（プレー中）→ 'holeDone'（ゴールして次のホールを待つ）→ … → 'scorecard'
let phase = 'play';
let introMsLeft = 0; // 「HOLE / PAR」を出しておく残り時間（ミリ秒）
let nextMsLeft = 0; // 次のホールへ進むまでの残り時間（ミリ秒）

// 画面サイズが変わっても配置を保つ。ボールが動けるのは、上の表示の下から地面の線の上まで
let bounds = null;
function layout() {
  const w = app.screen.width;
  const h = app.screen.height;
  const result = hud.layout(w, h);
  bounds = result.bounds;
  scenery.layout(w, h, bounds.top, result.groundY, result.home.x);
  course.layout(bounds);
  ball.setHome(result.home.x, result.home.y); // スタートは地面の上の台の上
  // まだ打っていないときは台の上に乗せる。打ったあとはコースの中に収める
  if (score.strokes === 0 && ball.state !== 'flying') ball.setCenter(ball.homeX, ball.homeY);
  else ball.keepInside(bounds);
  if (ball.state !== 'flying') effect.setCenter(ball.centerX, ball.centerY);
  if (phase === 'scorecard') hud.showScorecard(score);
}
layout();
app.renderer.on('resize', layout);

function updateHoleInfo() {
  hud.setHoleInfo(score.holeNumber, score.par, score.strokes);
}

// 今のホールを、スタートの台の上から始める
function startHole() {
  course.loadHole(score.holeIndex);
  charge.reset();
  ball.reset();
  course.reset();
  phase = 'play';
  nextMsLeft = 0;
  introMsLeft = CONFIG.course.holeIntroMs;
  hud.hideScorecard();
  hud.resetLastShot();
  hud.showBanner(`HOLE ${score.holeNumber}`, `PAR ${score.par}`);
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
  hud.showBanner(
    Score.label(score.strokes, score.par),
    `打数 ${score.strokes} / PAR ${score.par}　光の距離 ${km} km\n${next}`,
  );
}

function goNext() {
  if (score.isLastHole) {
    phase = 'scorecard';
    hud.hideBanner();
    hud.showScorecard(score);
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
  hud.setLastShot(charge.distanceKm, charge.stage.index + 1);
});

// 毎フレーム、実際の時刻から計算し直して表示する
app.ticker.add((ticker) => {
  const now = performance.now();
  const dtMs = ticker.deltaMS;
  charge.update(now);
  ball.update(now, charge);
  ball.move(dtMs, bounds, course, now);
  course.update(now, dtMs);
  scenery.update(dtMs); // 雲を流す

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
    if (introMsLeft <= 0 && phase === 'play') hud.hideBanner();
  }
  if (phase === 'holeDone') {
    nextMsLeft -= dtMs;
    if (nextMsLeft <= 0) goNext();
  }

  // 演出はボールについていく。飛んでいる間は弾いた場所に残る
  if (ball.state !== 'flying') effect.setCenter(ball.centerX, ball.centerY);
  effect.update(dtMs, ball.effectMode, charge.distanceKm);
  drawAim();
  hud.update(now, charge);
});
