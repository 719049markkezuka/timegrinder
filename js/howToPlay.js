import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { Ball } from './ball.js';
import { Bars } from './bars.js';
import { Course } from './course.js';
import { Hud } from './hud.js';
import { Sample } from './sample.js';
import { ScoreReveal } from './scoreReveal.js';
import { LogoLetter, measureLetter } from './startScreen.js';
import { BlockButton, drawVerticalGradient, makeText } from './gloss.js';

// 遊び方の画面：スタート画面の START を押したあとに出す
// 上に「HOW TO PLAY」の見出し、中央にゲーム画面を小さくした見本のアニメーション、
// その下に今の場面を示す 1・2・3 の丸い印と説明文、いちばん下に NEXT ボタン
//
// 見本は、本物のコース、ボール、速さの見本、帯、バー、点数の演出をそのまま使い、
// 大きな画面（THEME.howToPlay.demoScreen）に配置してから、まとめて縮めて出す
// 見本の数字は例として決めた値（config.js の howToPlay）で、本物のスコアや平均点には一切記録しない
// 動きはすべて ticker の経過時間（deltaMS）で計算する

// 見本のホール（本物の9ホールとは別）。発射から 3.023 秒でゴールに着く（2回跳ね返る）
// 予想 3.25 秒との差から求めた点数が、ちょうど見本の点数（92.50）になるように置いてある
const DEMO_HOLE = {
  start: { x: 90, y: 330 }, angle: -55, speed: 300,
  goal: { x: 633, y: 75, r: 46 },
  obstacles: [
    { c: 7, r: 0, w: 2, h: 2, color: 'cyan' },
    { c: 12, r: 4, w: 2, h: 3, color: 'red' },
    { c: 3, r: 1, w: 1, h: 1, color: 'yellow' },
    { c: 16, r: 0, w: 1, h: 2, color: 'blue' },
  ],
};

// 本物のコースと同じ描き方、同じ動きの計算で、見本のホールだけを読み込む
class DemoCourse extends Course {
  get hole() {
    return DEMO_HOLE;
  }
}

// 場面：0 = コースを見る、1 = 時間を入力する、2 = 答え合わせと点数、3 = 1 に戻るまでのあき
const SCENE_KEYS = ['lookMs', 'inputMs', 'resultMs', 'loopGapMs'];

export class HowToPlay {
  // onNext：NEXT を押したとき（クリック、Enter、スペース）に呼ぶ
  constructor(renderer, onNext) {
    const t = THEME.howToPlay;
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.background = new PIXI.Graphics();
    this.heading = this.buildHeading(renderer);
    this.shadow = new PIXI.Graphics(); // 見本の画面の下の影
    this.frame = new PIXI.Graphics(); // 見本の画面のふち（見本の上に重ねる）
    this.demo = this.buildDemo(renderer);
    this.demoMask = new PIXI.Graphics();
    this.demo.mask = this.demoMask;
    this.dots = new PIXI.Graphics();
    this.dotNumbers = [1, 2, 3].map((n) => makeText(String(n), t.dotRadius * 1.2, {
      weight: THEME.font.heavy, anchorX: 0.5, anchorY: 0.5,
    }));
    this.caption = makeText('', t.captionSize, {
      weight: THEME.font.heavy,
      stroke: { color: THEME.button.textOutline, width: t.captionOutlineWidth },
      anchorX: 0.5,
      anchorY: 0.5,
    });
    this.button = new BlockButton('NEXT', THEME.button.next, onNext);
    this.view.addChild(this.background, this.heading, this.shadow, this.demo, this.demoMask, this.frame, this.dots, ...this.dotNumbers, this.caption, this.button);
    this.size = { w: 0, h: 0 };
  }

  // 見出し：ロゴと同じ、カラフルでぷっくりした文字（js/startScreen.js の LogoLetter）を小さめに
  buildHeading(renderer) {
    const t = THEME.howToPlay;
    const title = THEME.title;
    const c = new PIXI.Container();
    const ref = measureLetter(renderer, 'E');
    const spaceW = title.size * 0.3;
    let x = 0;
    let colorIndex = 0;
    let order = 0;
    for (const ch of t.heading) {
      if (ch === ' ') {
        x += spaceW;
        continue;
      }
      const size = measureLetter(renderer, ch);
      const colors = THEME.blocks[title.colors[colorIndex % title.colors.length]];
      colorIndex++;
      const letter = new LogoLetter(ch, colors, ref, size);
      letter.position.set(x + size.width / 2, 0);
      letter.rotation = (order % 2 === 0 ? -1 : 1) * t.headingTilt;
      c.addChild(letter);
      x += size.width + title.letterGap;
      order++;
    }
    this.headingW = x - title.letterGap;
    this.headingH = ref.bottom - ref.top + title.depthOffset;
    c.pivot.set(this.headingW / 2, 0);
    c.scale.set(t.headingScale);
    return c;
  }

  // 見本のゲーム画面：本物と同じ部品を、大きな画面の大きさで配置する
  buildDemo(renderer) {
    const { width, height } = THEME.howToPlay.demoScreen;
    const demo = new PIXI.Container();
    this.demoBg = new PIXI.Graphics();
    drawVerticalGradient(this.demoBg, width, height, THEME.background.top, THEME.background.bottom);
    this.course = new DemoCourse();
    this.ball = new Ball();
    this.sample = new Sample();
    this.bars = new Bars();
    this.hud = new Hud();
    this.flash = new PIXI.Graphics(); // Enter を押したときに帯を光らせる
    this.reveal = new ScoreReveal(renderer);
    demo.addChild(this.demoBg, this.course.view, this.ball.view, this.sample.view, this.hud.view, this.bars.view, this.flash, this.reveal.view);

    // 本物と同じ配置の計算で並べる
    this.areas = this.hud.layout(width, height);
    this.course.layout(this.areas.course, this.areas.scale);
    this.sample.layout(this.areas.lane, this.areas.scale);
    this.bars.layout(this.areas.bars);
    this.reveal.layout(width, height);
    this.course.loadHole(0); // 見本のホールのゴールまでの時間をここで前もって求める
    this.sample.setSpeed(DEMO_HOLE.speed);
    this.hud.setHole(1);
    this.hud.setAverage(null); // 平均点のバッジは「--」のまま
    const band = this.areas.band;
    this.flash.roundRect(band.x, band.y, band.w, band.h, THEME.band.radius).fill(THEME.howToPlay.flash);
    this.flash.alpha = 0;
    return demo;
  }

  // 見本のボールを、選んだボールの画像にする
  setBallTexture(texture, trailTexture) {
    this.ball.setTexture(texture);
    this.sample.setTexture(texture);
    this.ball.setTrailTexture(trailTexture);
    this.sample.setTrailTexture(trailTexture);
  }

  // 遊び方の画面を出す。見本は 1 の場面から始める
  show() {
    this.view.visible = true;
    this.button.hovered = false;
    this.button.pressed = false;
    this.clockMs = 0; // 見本の中の時計（deltaMS の合計）
    this.enterScene(0);
  }

  hide() {
    this.view.visible = false;
    this.reveal.hide();
  }

  get visible() {
    return this.view.visible;
  }

  // 画面の大きさが変わったとき
  layout(width, height) {
    const t = THEME.howToPlay;
    const btn = THEME.button.next;
    this.size = { w: width, h: height };
    drawVerticalGradient(this.background, width, height, THEME.background.top, THEME.background.bottom);

    // 見出し（幅に収まらないときは縮める）
    const hs = Math.min(t.headingScale, (width * 0.9) / this.headingW);
    this.heading.scale.set(hs);
    const headingH = this.headingH * hs;
    this.heading.position.set(width / 2, t.margin + headingH / 2);

    // 下から：NEXT ボタン、説明文、1・2・3 の印
    const buttonH = btn.height + THEME.button.depthPx;
    const buttonY = height - t.margin - buttonH / 2;
    const captionY = buttonY - buttonH / 2 - t.captionGap - t.captionSize / 2;
    const dotsY = captionY - t.captionSize / 2 - t.captionGap - t.dotRadius;
    this.button.position.set(width / 2, buttonY);
    this.caption.position.set(width / 2, captionY);
    this.captionMaxW = width * 0.94;
    this.dotsY = dotsY;
    this.drawDots();

    // 真ん中の残りの場所に、見本の画面を縦横同じ倍率で縮めて置く
    const { width: dw, height: dh } = t.demoScreen;
    const top = t.margin + headingH + t.gap;
    const bottom = dotsY - t.dotRadius - t.gap - t.demoShadowOffset;
    // 説明文を大きく見せるため、見本の画面は上限（demoMaxWidth、demoMaxHeight）までに小さくおさえる
    const s = Math.max(0.1, Math.min((width * t.demoMaxWidth) / dw, (height * t.demoMaxHeight) / dh, (bottom - top) / dh));
    const w = dw * s;
    const h = dh * s;
    const x = (width - w) / 2;
    const y = top + (bottom - top - h) / 2;
    this.demo.scale.set(s);
    this.demo.position.set(x, y);
    this.demoMask.clear().roundRect(x, y, w, h, t.demoRadius).fill(0xffffff);
    this.shadow.clear().roundRect(x, y + t.demoShadowOffset, w, h, t.demoRadius).fill(t.demoShadow);
    this.frame.clear().roundRect(x, y, w, h, t.demoRadius).stroke({ width: t.demoRimWidth, color: t.demoRim, alignment: 0 });
  }

  // 1・2・3 の丸い印。今の場面の印だけを明るくする
  drawDots() {
    const t = THEME.howToPlay;
    const g = this.dots.clear();
    const cx = this.size.w / 2;
    const active = Math.min(2, this.scene ?? 0); // 1 に戻るまでのあきは 3 のまま
    g.moveTo(cx - t.dotGap, this.dotsY).lineTo(cx + t.dotGap, this.dotsY).stroke({ width: 4, color: t.dotLine });
    for (let i = 0; i < 3; i++) {
      const x = cx + (i - 1) * t.dotGap;
      const on = i === active;
      const colors = THEME.blocks[t.dotOn];
      if (on) {
        g.circle(x, this.dotsY, t.dotRadius).fill(colors.dark);
        g.circle(x, this.dotsY - 2, t.dotRadius - 2).fill(colors.face);
        g.circle(x - t.dotRadius * 0.3, this.dotsY - t.dotRadius * 0.4, t.dotRadius * 0.22).fill({ color: colors.light, alpha: 0.9 });
      } else {
        g.circle(x, this.dotsY, t.dotRadius).fill(t.dotOff);
      }
      g.circle(x, this.dotsY, t.dotRadius).stroke({ width: t.dotOutlineWidth, color: t.dotOutline, alignment: 1 });
      const num = this.dotNumbers[i];
      num.position.set(x, this.dotsY);
      num.style.fill = on ? 0xffffff : t.dotOffText;
      num.style.stroke = on ? { color: t.dotOutline, width: 4, join: 'round' } : null;
    }
    this.caption.text = t.captions[active];
    // 画面がせまいときだけ、幅に収まるように縮める
    this.caption.scale.set(1);
    if (this.captionMaxW && this.caption.width > this.captionMaxW) this.caption.scale.set(this.captionMaxW / this.caption.width);
  }

  // 場面に入る
  enterScene(index) {
    const ex = CONFIG.howToPlay;
    this.scene = index;
    this.sceneMs = 0;
    if (index === 0) {
      // 1. コースを見る：ボールはスタートで止まり、速さの見本のボールが左から右へ動く
      this.course.reset();
      this.ball.place(this.course);
      this.bars.reset();
      this.reveal.hide();
      this.sample.setSpeed(DEMO_HOLE.speed);
      this.hud.showIntro(1);
      this.flash.alpha = 0;
      this.typed = '';
      this.entered = false;
      this.flashMs = null;
      this.revealStarted = false;
      this.barsDoneMs = null;
    } else if (index === 1) {
      // 2. 時間を入力する：「ゴールまで何秒？」
      this.hud.showInput('', this.clockMs);
    } else if (index === 2) {
      // 3. 答え合わせ：ボールが動き始め、予想と実際の2本のバーが伸びる
      this.flash.alpha = 0;
      this.hud.showRunning(Number(ex.examplePrediction));
      this.ball.launch();
      this.course.flashStart(); // スタートの輪が一瞬光って広がる（本物と同じ）
      this.bars.start(Number(ex.examplePrediction), this.course.expected.seconds);
    }
    if (this.size.w) this.drawDots();
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    if (!this.view.visible) return;
    const ex = CONFIG.howToPlay;
    const t = THEME.howToPlay;
    this.button.update(dtMs);
    this.clockMs += dtMs;
    this.sceneMs += dtMs;

    // 場面ごとの動き
    if (this.scene === 1) {
      // 1文字ずつ打ち込み、Enter を押したように帯を一瞬光らせる
      const text = ex.examplePrediction;
      const count = Math.max(0, Math.min(text.length, Math.floor((this.sceneMs - ex.typeStartMs) / ex.typeIntervalMs) + 1));
      this.typed = text.slice(0, count);
      if (!this.entered && this.sceneMs >= ex.enterAtMs) {
        this.entered = true;
        this.flashMs = 0;
      }
      // Enter のあとはカーソルを消す（showInput は now が cursorBlinkMs の奇数倍のときカーソルを出さない）
      this.hud.showInput(this.typed, this.entered ? THEME.band.cursorBlinkMs : this.clockMs);
    }
    if (this.flashMs !== null) {
      this.flashMs += dtMs;
      const k = Math.min(1, this.flashMs / t.flashMs);
      this.flash.alpha = t.flashAlpha * (1 - k);
      if (k >= 1) this.flashMs = null;
    }
    if (this.scene === 2) {
      if (this.ball.update(dtMs, this.course, (o) => { o.flashStart = this.clockMs; })) {
        // ゴールに着いた：見本なので、進めた時間（stepMs × 回数）をそのまま実際の時間にする
        const actual = (this.ball.steps * CONFIG.motion.stepMs) / 1000;
        this.bars.stopActual(actual);
      }
      this.bars.update(dtMs);
      if (this.bars.done && this.barsDoneMs === null) this.barsDoneMs = this.sceneMs;
      if (!this.revealStarted && this.barsDoneMs !== null && this.sceneMs >= this.barsDoneMs + ex.revealDelayMs) {
        // 点数の画面と同じ演出で、見本の点数を下の桁から止める
        this.revealStarted = true;
        this.reveal.start(ex.examplePoints, 1, { intro: false }); // 見本は場面の長さに収めるため、切り替わりの演出なしでルーレットから
      }
    } else {
      this.ball.update(dtMs, this.course, null);
    }
    this.reveal.update(dtMs);
    this.course.update(dtMs, this.clockMs);
    this.sample.update(dtMs);
    this.ball.draw(this.course);

    // 場面の長さが過ぎたら次へ（3 のあと、1秒あけて 1 に戻る）
    let guard = 0;
    while (this.sceneMs >= ex[SCENE_KEYS[this.scene]] && guard++ < 8) {
      const over = this.sceneMs - ex[SCENE_KEYS[this.scene]];
      this.enterScene((this.scene + 1) % SCENE_KEYS.length);
      this.sceneMs = over;
    }
  }
}
