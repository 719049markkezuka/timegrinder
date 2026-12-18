import { CONFIG } from './config.js';
import { Ball } from './ball.js';
import { Bars } from './bars.js';
import { Course, HOLES } from './course.js';
import { Hud } from './hud.js';
import { Sample } from './sample.js';
import { Prediction, Score } from './score.js';
import { ScoreReveal } from './scoreReveal.js';
import { StartScreen } from './startScreen.js';
import { HowToPlay } from './howToPlay.js';
import { BallSelect } from './ballSelect.js';
import { trailTexture } from './trail.js';
import { coverSprite } from './gloss.js';
import { Transition } from './transition.js';
import { ResultScreen } from './resultScreen.js';
import { THEME } from './theme.js';

// ゴールまでの時間予想ゲーム
// 1. コースを見て、ボールがゴールに着くまでの秒数を予想し、数字で入力して Enter で送信する
// 2. ボールが決まった向きへ一定の速さで動き始め、予想と実際の2本のバーが伸びる
// 3. 2本とも止まったら、予想、実際、差、点数を出し、3秒後に次のホールへ

// PixiJS アプリを画面いっぱいに作る
const app = new PIXI.Application();
await app.init({
  background: THEME.background.bottom,
  resizeTo: window,
  antialias: true,
  resolution: window.devicePixelRatio || 1,
  autoDensity: true,
});
document.body.appendChild(app.canvas);
// フレームの間があいても deltaMS を切りつめない（ボールとバーが実際の時間からおくれないように）
app.ticker.minFPS = 0;

// ボールの画像と軌跡の画像（config.js の balls）、スタート画面のロゴと壁の画像（config.js の startScreen）、点数の画面の本体の画像（config.js の nixie）を、
// 画面を出す前にすべて読み込む（フォントを待つより先に読み込む）。スタート画面のアニメーションは読み込みが終わってから始まる
// 小さく縮めて出すので、ミップマップを作ってなめらかにする
// 5枚の小さな画像なので、Worker を使わずにふつうに読み込む（Worker での読み込みが終わらない環境があったため）
PIXI.Assets.setPreferences({ preferWorkers: false });
const imagePaths = [...CONFIG.balls.list.flatMap((b) => [b.path, b.trail]), ...Object.values(CONFIG.startScreen.clock), CONFIG.startScreen.wall, CONFIG.nixie.image, CONFIG.nixie.background, CONFIG.buttons.start.image, CONFIG.buttons.next.image, CONFIG.gameBackground, ...Object.values(CONFIG.blocks.color), ...CONFIG.blocks.floor, CONFIG.ui.panel.image, CONFIG.ui.gauge.image, CONFIG.ui.averageSign, CONFIG.ui.bars.guess, CONFIG.ui.bars.actual, ...CONFIG.rank.tiers.flatMap((t) => [t.watch, t.plate])];
await PIXI.Assets.load(imagePaths.map((p) => ({ alias: p, src: p, data: { autoGenerateMipmaps: true } })));

// ビットマップフォント（config.js の fonts.bitmap。.fnt と同じフォルダの .png を一緒に読み込む）
// 小さく縮めて出すので、文字の画像にもミップマップを作ってなめらかにする
const bitmapFont = await PIXI.Assets.load(CONFIG.fonts.bitmap);
for (const page of bitmapFont?.pages ?? []) {
  const source = page.texture?.source;
  if (source) {
    source.autoGenerateMipmaps = true;
    source.updateMipmaps();
  }
}

// 小さな文字の Web フォント（index.html で読み込む Cormorant Garamond）が使えるようになるまで待ってから、PixiJS で文字を描く
// ネットにつながらないときでも始められるよう、待つのは最大 4 秒
async function loadFonts() {
  if (!document.fonts) return;
  const t = THEME.type;
  const wait = document.fonts.load(`${t.labelWeight} ${t.label.max}px ${t.labelFont}`).catch(() => {});
  await Promise.race([wait, new Promise((resolve) => setTimeout(resolve, 4000))]);
}
await loadFonts();

// 奥から：背景 → コースの盤面 → ボール → 向きの矢印 → 速さの見本 → 文字の表示と帯 → 帯のバー → 点数の演出 → スコアカード
const background = new PIXI.Sprite(PIXI.Assets.get(CONFIG.gameBackground)); // 背景の画像（config.js の gameBackground）
const course = new Course();
const ball = new Ball();
const arrow = new PIXI.Graphics();
const sample = new Sample();
const bars = new Bars();
const hud = new Hud();
const reveal = new ScoreReveal(app.renderer, () => goNext()); // 点数の演出と NEXT ボタン（フォントの読み込みのあとに作る）
app.stage.addChild(background, course.view, ball.view, arrow, sample.view, hud.view, bars.view);
app.stage.addChild(reveal.view); // 点数の演出
const resultScreen = new ResultScreen(() => {
  if (phase === 'scorecard') showTitle();
}); // 9ホールのまとめの画面（平均点と称号。TITLE ボタンでスタート画面へ）
app.stage.addChild(resultScreen.view);
const startScreen = new StartScreen(app.renderer, () => showHowTo()); // スタート画面（壁が割れて、ロゴと START ボタンが出る）
const howToPlay = new HowToPlay(app.renderer, () => showBallSelect()); // 遊び方の画面（見本のアニメーションと NEXT ボタン）
const ballSelect = new BallSelect(app.renderer, () => startGame()); // ボール選択の画面（5つのボールと NEXT ボタン）
app.stage.addChild(startScreen.view, howToPlay.view, ballSelect.view); // スタート画面、遊び方の画面、ボール選択の画面
const transition = new Transition(app.renderer); // ホールが切り替わるときの演出
app.stage.addChild(transition.view); // 切り替えの演出はいちばん手前

// 背景：画像で画面全体を覆う（縦横比を保って拡大し、はみ出した部分は切る）
function drawBackground(w, h) {
  coverSprite(background, w, h);
}

const prediction = new Prediction();
const score = new Score(HOLES.length);

// 進み方：'title'（スタート画面）→ 'howto'（遊び方の画面）→ 'select'（ボール選択の画面）→ 'transition'（HOLE の紹介）→ 'input'（予想を入れる）→ 'running'（ボールとバーが動く）→ 'result'（予想、実際、差を帯に出す）
//         → 'reveal'（点数の演出）→ 'after'（すべての桁が止まり、NEXT を待つ）→ 'transition' → … → 'scorecard'（9ホールの結果）
// 'transition' の間は、キー入力もボタンも受け付けない
let phase = 'title';
let introMsLeft = 0; // 「HOLE」の知らせを出しておく残り時間（ミリ秒）
let nextMsLeft = 0; // 次の段階へ進むまでの残り時間（ミリ秒）
let lastResult = null; // 今のホールの結果（score.js で計算した値）
let predicted = null; // 送信した予想（秒）
let launchPending = false; // 送信した。次のフレームでボールを動かし始める
let launchTime = 0; // ボールが動き始めた瞬間の performance.now()
let actual = null; // 実際にかかった時間（秒）
let arrowMs = 0; // 向きの矢印の点滅のための経過時間（ミリ秒）
let ballId = CONFIG.balls.defaultId; // 選んだボール。TITLE に戻っても覚えておく

// 選んだボールの画像を、コースのボール、速さの見本のボール、遊び方の画面の見本のボールに使う（見た目だけ）
function applyBall(id) {
  const info = CONFIG.balls.list.find((b) => b.id === id) ?? CONFIG.balls.list[0];
  ballId = info.id;
  const texture = PIXI.Assets.get(info.path);
  const trail = trailTexture(info.trail);
  ball.setTexture(texture);
  sample.setTexture(texture);
  ball.setTrailTexture(trail);
  sample.setTrailTexture(trail);
  howToPlay.setBallTexture(texture, trail);
}
applyBall(ballId);

// 画面の大きさが変わっても配置を保つ
function layout() {
  const w = app.screen.width;
  const h = app.screen.height;
  drawBackground(w, h);
  const areas = hud.layout(w, h);
  course.layout(areas.course, areas.scale);
  sample.layout(areas.lane, areas.scale, h);
  bars.layout(areas.bars, h);
  reveal.layout(w, h);
  startScreen.layout(w, h);
  howToPlay.layout(w, h);
  ballSelect.layout(w, h);
  transition.layout(w, h);
  resultScreen.layout(w, h);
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
  arrowMs = 0;
  reveal.hide();
  resultScreen.hide();
  hud.setHole(score.holeNumber);
  hud.setAverage(score.average);
  hud.showIntro(score.holeNumber);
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
  hud.showRunning(predicted);
}

// 2本のバーが止まった：結果を記録して、予想、実際、差を帯に出す。1秒後に点数の画面へ
function finishHole() {
  lastResult = score.record(predicted, actual);
  phase = 'result';
  nextMsLeft = CONFIG.course.revealDelayMs;
  hud.showResult(lastResult);
  // 前もって求めた時間と、実際に測った時間のずれ（確認用）
  console.log(`HOLE ${score.holeNumber}：前もって求めた時間 ${course.expected.seconds.toFixed(3)} 秒、実際 ${actual.toFixed(3)} 秒`);
}

// スタート画面を出す（ゲームを開いたときと、スコアカードの TITLE ボタン）
function showTitle() {
  phase = 'title';
  reveal.hide();
  resultScreen.hide();
  howToPlay.hide();
  ballSelect.hide();
  startScreen.show();
}

// START：遊び方の画面を出す
function showHowTo() {
  if (phase !== 'title') return;
  phase = 'howto';
  startScreen.hide();
  howToPlay.show();
}

// 切り替えの演出：青い画面で覆った下で次の画面を用意し、スライドが終わってから次の段階に進む
function playTransition(text, prepare, nextPhase) {
  phase = 'transition';
  transition.play(text, {
    onCover: () => {
      prepare();
      phase = 'transition'; // startHole() が 'input' にしても、演出が終わるまでは受け付けない
    },
    onDone: () => {
      phase = nextPhase;
      if (nextPhase === 'input') hud.releaseBump(); // 平均点が更新されていたら、看板を一度大きく揺らす
      if (nextPhase === 'scorecard') resultScreen.start(); // まとめの画面の演出を始める
    },
  });
}

// 遊び方の画面の NEXT：ボール選択の画面を出す。前に選んだボールを選んだ状態で
function showBallSelect() {
  if (phase !== 'howto') return;
  phase = 'select';
  howToPlay.hide();
  ballSelect.show(ballId);
}

// ボール選択の画面の NEXT：選んだボールにして、「HOLE 1」を出して、1番ホールから（平均点をリセットして）始める
function startGame() {
  if (phase !== 'select') return;
  applyBall(ballSelect.selected.id);
  playTransition('HOLE 1', () => {
    ballSelect.hide();
    score.reset();
    startHole();
  }, 'input');
}

// 点数の画面の NEXT：次のホールの番号を出して次のホールへ。9番ホールのあとは「RESULT」を出してまとめの画面へ
function goNext() {
  if (phase !== 'after' || !reveal.nextReady) return;
  if (score.isLastHole) {
    playTransition('RESULT', () => {
      reveal.hide();
      resultScreen.show(score); // 窓が暗い状態で用意しておき、切り替えの演出が抜けてから演出を始める
    }, 'scorecard');
    return;
  }
  playTransition(`HOLE ${score.holeNumber + 1}`, () => {
    reveal.hide();
    score.nextHole();
    startHole();
  }, 'input');
}

layout();
app.renderer.on('resize', layout);
startHole(); // 1番ホールを裏で用意しておく
showTitle();

// 操作：数字と小数点で入力、Backspace で1文字消す、Enter で送信、R でやり直し
window.addEventListener('keydown', (e) => {
  // 切り替えの演出の間は、どのキーも受け付けない
  if (phase === 'transition') {
    if (e.key === 'Enter' || e.code === 'Space') e.preventDefault();
    return;
  }
  // 点数の画面に切り替わる演出（背景が降ってきて、時計が置かれ、明かりが灯る）の間は、どのキーも受け付けない
  if (phase === 'reveal' && reveal.introPlaying) {
    if (e.key === 'Enter' || e.code === 'Space') e.preventDefault();
    return;
  }
  // 点数の画面：NEXT ボタンが出たら、Enter か Space で次へ
  if (phase === 'after' && (e.key === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    if (!e.repeat) goNext();
    return;
  }
  // まとめの画面の演出の途中：どのキーでも、最後の状態まで飛ばす
  if (phase === 'scorecard' && resultScreen.playing) {
    e.preventDefault();
    if (!e.repeat) resultScreen.skip();
    return;
  }
  // スタート画面、遊び方の画面、ボール選択の画面：Enter か Space で次へ。ボール選択の画面では左右キーで選ぶ
  // スタート画面のアニメーションの途中：どのキーでも、最後の状態（ロゴとボタンが出た状態）まで飛ばす
  if (phase === 'title' && !startScreen.ready) {
    e.preventDefault();
    if (!e.repeat) startScreen.skip();
    return;
  }
  if (phase === 'title' || phase === 'howto' || phase === 'select') {
    if (e.key === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (e.repeat) return; // 押しっぱなしで画面を飛ばさない
      if (phase === 'title') showHowTo();
      else if (phase === 'howto') showBallSelect();
      else startGame();
    } else if (phase === 'select' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      ballSelect.move(e.key === 'ArrowLeft' ? -1 : 1);
    }
    return;
  }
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

// 入力中は、ボールから発射の向きへ「〉」を3つ出す
// 車のウインカーのように、手前から順に点いて、少しのあいだ全部点き、消える。くり返す（時間は deltaMS で数える）
function drawArrow(dtMs) {
  arrow.clear();
  if (phase !== 'input') return;
  const a = THEME.arrow;
  arrowMs = (arrowMs + dtMs) % (a.onMs + a.offMs);
  if (arrowMs >= a.onMs) return; // 消えている時間
  const lit = Math.min(a.count, Math.floor(arrowMs / a.stepMs) + 1); // 点いている「〉」の数
  const angle = (course.hole.angle * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const c = course.toScreen(ball.x, ball.y);
  const start = CONFIG.ball.radius * course.scale + a.gap;
  for (let i = 0; i < lit; i++) {
    const d = start + i * a.spacing;
    const tipX = c.x + cos * (d + a.size);
    const tipY = c.y + sin * (d + a.size);
    const backX = c.x + cos * d;
    const backY = c.y + sin * d;
    arrow.moveTo(backX - sin * a.size, backY + cos * a.size)
      .lineTo(tipX, tipY)
      .lineTo(backX + sin * a.size, backY - cos * a.size);
  }
  arrow.stroke({ width: a.width, color: a.color, cap: 'round', join: 'round' });
}

// 当たったブロックを一瞬明るくする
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
    course.flashStart(); // スタートの輪が一瞬光って広がる（見た目だけ。時間の計測には関係しない）
    bars.start(predicted, course.expected.seconds);
  }

  const now = performance.now();
  course.update(dtMs, now);
  sample.update(dtMs);
  ball.draw(course);
  drawArrow(dtMs);
  if (phase === 'input' && (introMsLeft <= 0 || prediction.text !== '')) hud.showInput(prediction.text, now);

  // ホールの流れ（時間は deltaMS で数える）
  if (introMsLeft > 0) {
    introMsLeft -= dtMs;
  }
  if (phase === 'result') {
    nextMsLeft -= dtMs;
    if (nextMsLeft <= 0) {
      // 点数の画面：score.js で計算した点数を、そのままの文字で出す
      phase = 'reveal';
      reveal.start(Score.format(lastResult.points), score.holeNumber);
    }
  }
  if (reveal.update(dtMs)) {
    // すべての桁が止まった：ここで平均点を更新し、NEXT を待つ（ボタンは振動が止まったら点数の下に出る）
    // 看板の大きな揺れは、次のホールでゲーム画面が見えたときに始める（今は点数の画面に隠れている）
    hud.setAverage(score.average, { bump: true });
    phase = 'after';
  }

  // スタート画面、遊び方の画面、ボール選択の画面、スコアカードのボタンの動き
  startScreen.update(dtMs);
  howToPlay.update(dtMs);
  ballSelect.update(dtMs);
  hud.update(dtMs);
  resultScreen.update(dtMs);

  // 切り替えの演出（いちばん最後に進める）
  transition.update(dtMs);
});
