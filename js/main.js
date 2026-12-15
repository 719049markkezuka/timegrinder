import { CONFIG } from './config.js';
import { Ball } from './ball.js';
import { Bars } from './bars.js';
import { Course, HOLES } from './course.js';
import { Hud } from './hud.js';
import { Sample } from './sample.js';
import { Scenery } from './scenery.js';
import { Prediction, Score } from './score.js';
import { THEME } from './theme.js';
import { P, INK, dotLine, dotTriangle } from './pixel.js';

// ゴールまでの時間予想ゲーム
// 1. コースを見て、ボールがゴールに着くまでの秒数を予想し、数字で入力して Enter で送信する
// 2. ボールが決まった向きへ一定の速さで動き始め、予想と実際の2本のバーが伸びる
// 3. 2本とも止まったら、予想、実際、差、点数を出し、3秒後に次のホールへ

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
// フレームの間があいても deltaMS を切りつめない（ボールとバーが実際の時間からおくれないように）
app.ticker.minFPS = 0;

// ドットの Web フォント（index.html で読み込む DotGothic16）が使えるようになるまで待ってから、PixiJS で文字を描く
// 日本語の字は使う字だけが読み込まれるので、画面に出す字をまとめて渡す
// ネットにつながらないときでも始められるよう、待つのは最大 4 秒
const FONT_SAMPLE = 'ゴールまで何秒？速さ予想実際差点数平均点合計の見本：このホールのボールと同じドット/秒目盛りの間隔コースで'
  + '数字と.で秒数を入れるBackspaceで1文字消すEnterで送信Rでやり直し後に次スコアカード番から始める単位、／'
  + 'HOLESCORECARD0123456789.+-';
async function loadFonts() {
  if (!document.fonts) return;
  const wait = Promise.all([
    document.fonts.load(`${THEME.size.label}px "DotGothic16"`, FONT_SAMPLE),
    document.fonts.load(`${THEME.size.value}px "DotGothic16"`, FONT_SAMPLE),
  ]).catch(() => {});
  await Promise.race([wait, new Promise((resolve) => setTimeout(resolve, 4000))]);
}
await loadFonts();

// 奥から：飾り → コース → ボール → 向きの矢印 → 速さの見本 → バー → 文字の表示
const scenery = new Scenery();
const course = new Course();
const ball = new Ball();
const arrow = new PIXI.Graphics();
const sample = new Sample();
const bars = new Bars();
const hud = new Hud();
app.stage.addChild(scenery.view, course.view, ball.view, arrow, sample.view, bars.view, hud.view);

const prediction = new Prediction();
const score = new Score(HOLES.length);

// 進み方：'input'（予想を入れる）→ 'running'（ボールとバーが動く）→ 'result'（結果を出して次を待つ）
//         → … → 'scorecard'（9ホールの結果）
let phase = 'input';
let introMsLeft = 0; // 「HOLE」の知らせを出しておく残り時間（ミリ秒）
let nextMsLeft = 0; // 次のホールへ進むまでの残り時間（ミリ秒）
let predicted = null; // 送信した予想（秒）
let launchPending = false; // 送信した。次のフレームでボールを動かし始める
let launchTime = 0; // ボールが動き始めた瞬間の performance.now()
let actual = null; // 実際にかかった時間（秒）

// 画面の大きさが変わっても配置を保つ
function layout() {
  const areas = hud.layout(app.screen.width, app.screen.height);
  scenery.layout(areas.course);
  course.layout(areas.course, areas.scale);
  sample.layout(areas.lane, areas.scale);
  bars.layout(areas.strip);
  hud.setHole(score.holeNumber, sample.dotsPerSec);
}

// 今のホールを、予想の入力から始める
function startHole() {
  course.loadHole(score.holeIndex); // ゴールまでの時間をここで前もって求める
  course.reset();
  ball.place(course);
  bars.reset();
  sample.setSpeed(course.hole.speed);
  prediction.clear();
  predicted = null;
  actual = null;
  launchPending = false;
  phase = 'input';
  nextMsLeft = 0;
  introMsLeft = CONFIG.course.holeIntroMs;
  hud.hideScorecard();
  hud.setHole(score.holeNumber, sample.dotsPerSec);
  hud.setResult(null, null);
  hud.setAverage(score.average);
  hud.showBanner(`HOLE ${score.holeNumber}`, 'ゴールまで何秒？');
}

// R：今のホールをやり直す。スコアカードの画面では 1番ホールから
function restart() {
  if (phase === 'scorecard') score.reset();
  else score.resetHole();
  startHole();
}

// Enter：予想を送信する
function submit() {
  const value = prediction.value;
  if (phase !== 'input' || value === null) return;
  predicted = value;
  phase = 'running';
  launchPending = true;
  introMsLeft = 0;
  hud.hideBanner();
  hud.hideInput();
  hud.setResult(predicted, null);
}

// 2本のバーが止まった：結果を記録して出し、3秒後に次へ
function finishHole() {
  const result = score.record(predicted, actual);
  phase = 'result';
  nextMsLeft = CONFIG.course.nextHoleMs;
  hud.setResult(predicted, result);
  hud.setAverage(score.average);
  const next = score.isLastHole ? '3秒後にスコアカード' : '3秒後に次のホール';
  hud.showBanner(
    `${Score.format(result.points)} 点`,
    `予想 ${Score.format(predicted)} 秒　実際 ${Score.format(actual)} 秒\n差 ${Score.formatDiff(result.diff)} 秒　${next}`,
  );
  // 前もって求めた時間と、実際に測った時間のずれ（確認用）
  console.log(`HOLE ${score.holeNumber}：前もって求めた時間 ${course.expected.seconds.toFixed(3)} 秒、実際 ${actual.toFixed(3)} 秒`);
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

layout();
app.renderer.on('resize', layout);
startHole();

// 操作：数字と小数点で入力、Backspace で1文字消す、Enter で送信、R でやり直し
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') {
    restart();
    return;
  }
  if (phase !== 'input') return;
  if (e.key === 'Enter') {
    e.preventDefault();
    submit();
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    prediction.backspace();
  } else if (e.key.length === 1) {
    prediction.add(e.key);
  }
});

// 入力中は、ボールから発射の向きへ点線の矢印を出す
function drawArrow() {
  arrow.clear();
  if (phase !== 'input') return;
  const a = THEME.aim;
  const angle = (course.hole.angle * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const c = course.toScreen(ball.x, ball.y);
  const start = CONFIG.ball.radius * course.scale + a.gap;
  const end = start + a.length;
  const head = a.headDots * P;
  const back = end - head;
  dotLine(arrow, c.x + cos * start, c.y + sin * start, c.x + cos * back, c.y + sin * back, INK, [a.dashDots, a.gapDots]);
  const half = head * 0.6;
  const bx = c.x + cos * back;
  const by = c.y + sin * back;
  dotTriangle(arrow, c.x + cos * end, c.y + sin * end, bx - sin * half, by + cos * half, bx + sin * half, by - cos * half, INK);
}

// 当たった障害物を一瞬反転させる
const flashOnHit = (o) => {
  o.flashStart = performance.now();
};

// 毎フレーム：動きとバーは deltaMS で、実際の時間は performance.now() で計算する
app.ticker.add((ticker) => {
  const dtMs = ticker.deltaMS;

  // ボールとバーを進める。ゴールに着いたフレームで、実際にかかった時間を測る
  if (phase === 'running' && !launchPending) {
    if (ball.update(dtMs, course, flashOnHit)) {
      // ゴールに着いた瞬間の performance.now()：今の時刻から、このフレームの中でゴールのあとに過ぎた分を引く
      const goalTime = performance.now() - ball.overshootMs;
      actual = (goalTime - launchTime) / 1000;
      bars.stopActual(actual);
    }
    bars.update(dtMs);
    if (bars.done) finishHole();
  } else {
    ball.update(dtMs, course, flashOnHit); // ゴールしたあとの吸い込まれる動き
  }

  // 送信した次のフレームで動き始める（ここから deltaMS をためる）
  if (launchPending) {
    launchPending = false;
    launchTime = performance.now();
    ball.launch();
    bars.start(predicted, course.expected.seconds);
  }

  const now = performance.now();
  course.update(now);
  sample.update(dtMs);
  scenery.update(dtMs);
  ball.draw(course);
  drawArrow();
  if (phase === 'input') hud.showInput(prediction.text, now);

  // ホールの流れ（時間は deltaMS で数える）
  if (introMsLeft > 0) {
    introMsLeft -= dtMs;
    if (introMsLeft <= 0 && phase === 'input') hud.hideBanner();
  }
  if (phase === 'result') {
    nextMsLeft -= dtMs;
    if (nextMsLeft <= 0) goNext();
  }
});
