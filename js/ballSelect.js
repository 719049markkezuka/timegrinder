import { CONFIG } from './config.js';
import { THEME } from './theme.js';
import { LogoLetter, measureLetter } from './startScreen.js';
import { BlockButton, drawVerticalGradient, makeText } from './gloss.js';

// ボール選択の画面：遊び方の画面の NEXT を押したあとに出す
// 上に「CHOOSE YOUR BALL」の見出し、中央に5つのボールを横に並べ、いちばん下に NEXT ボタン
// - マウスを乗せたボールは少し大きくなり、ゆっくり上下にふわふわ動く
// - クリックで選ぶ。左右キーで選んで、Enter かスペースで決める（キーは main.js で受け取る）
// - 選んだボールのまわりに、明るい輪の縁取りを付ける
// ボールの種類と画像のパスは config.js の balls。画像は main.js で前もって読み込んでおく
// 動きはすべて ticker の経過時間（deltaMS）で計算する

// 1つのボール：画像、選んだときの輪、名前
class BallChoice extends PIXI.Container {
  constructor(info, onPick) {
    super();
    const t = THEME.ballSelect;
    this.info = info;
    this.float = new PIXI.Container(); // 大きくなる、ふわふわ動く部分（画像と輪）
    this.ring = new PIXI.Graphics();
    this.image = new PIXI.Sprite(PIXI.Assets.get(info.path));
    this.image.anchor.set(0.5);
    this.float.addChild(this.ring, this.image);
    this.label = makeText(info.name, t.nameSize, {
      weight: THEME.font.heavy,
      stroke: { color: t.nameOutline, width: t.nameOutlineWidth },
      anchorX: 0.5,
      anchorY: 0,
    });
    this.addChild(this.float, this.label);

    this.hovered = false;
    this.selected = false;
    this.scaleNow = 1;
    this.liftNow = 0;
    this.floatMs = 0;
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.on('pointerover', () => { this.hovered = true; });
    this.on('pointerout', () => { this.hovered = false; });
    this.on('pointertap', () => onPick());
  }

  // size：画像の直径（px）
  setSize(size) {
    const t = THEME.ballSelect;
    this.size = size;
    this.image.width = size;
    this.image.height = size;
    const r = size / 2 + t.ringGap + t.ringWidth / 2;
    this.ring.clear()
      .circle(0, 0, r).stroke({ width: t.ringGlowWidth, color: t.ringGlow, alpha: t.ringGlowAlpha })
      .circle(0, 0, r).stroke({ width: t.ringWidth, color: t.ring });
    this.label.position.set(0, size / 2 + t.nameGap);
    // クリックを受け付ける範囲：ボールと名前を含む四角
    const half = size / 2 + t.ringGap + t.ringWidth;
    this.hitArea = new PIXI.Rectangle(-half, -half, half * 2, half * 2 + t.nameGap + t.nameSize);
  }

  setSelected(on) {
    this.selected = on;
    this.ring.visible = on;
    this.label.style.fill = on ? THEME.ballSelect.nameSelected : THEME.ballSelect.nameColor;
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    const t = THEME.ballSelect;
    const k = 1 - Math.exp(-dtMs / t.easeMs);
    // マウスを乗せている間だけ、ふわふわ動く。離したら元の高さに戻る
    let liftTarget = 0;
    if (this.hovered) {
      this.floatMs += dtMs;
      liftTarget = -Math.sin((this.floatMs / t.floatPeriodMs) * Math.PI * 2) * t.floatPx;
    } else {
      this.floatMs = 0;
    }
    const scaleTarget = this.hovered ? t.hoverScale : 1;
    this.scaleNow += (scaleTarget - this.scaleNow) * k;
    this.liftNow += (liftTarget - this.liftNow) * k;
    this.float.scale.set(this.scaleNow);
    this.float.y = this.liftNow;
  }
}

export class BallSelect {
  // onNext：NEXT を押したとき（クリック、Enter、スペース）に呼ぶ
  constructor(renderer, onNext) {
    this.view = new PIXI.Container();
    this.view.visible = false;
    this.background = new PIXI.Graphics();
    this.heading = this.buildHeading(renderer);
    this.row = new PIXI.Container();
    this.choices = CONFIG.balls.list.map((info, i) => new BallChoice(info, () => this.select(i)));
    this.row.addChild(...this.choices);
    this.button = new BlockButton('NEXT', THEME.button.next, onNext);
    this.view.addChild(this.background, this.heading, this.row, this.button);
    const first = CONFIG.balls.list.findIndex((b) => b.id === CONFIG.balls.defaultId);
    this.select(Math.max(0, first));
  }

  // 見出し：ロゴと同じ、カラフルでぷっくりした文字（js/startScreen.js の LogoLetter）を小さめに
  buildHeading(renderer) {
    const t = THEME.ballSelect;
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

  // 今選んでいるボール（config.js の balls.list の1つ）
  get selected() {
    return CONFIG.balls.list[this.index];
  }

  // i 番目のボールを選ぶ
  select(i) {
    this.index = i;
    this.choices.forEach((c, k) => c.setSelected(k === i));
  }

  // 左右キー：となりのボールを選ぶ（端からは反対の端へ）
  move(step) {
    const n = this.choices.length;
    this.select((this.index + step + n) % n);
  }

  // id のボールを選んだ状態で画面を出す（前に選んだボールを覚えておくため）
  show(id) {
    const i = CONFIG.balls.list.findIndex((b) => b.id === id);
    if (i >= 0) this.select(i);
    this.view.visible = true;
    this.button.hovered = false;
    this.button.pressed = false;
    for (const c of this.choices) c.hovered = false;
  }

  hide() {
    this.view.visible = false;
  }

  get visible() {
    return this.view.visible;
  }

  // 画面の大きさが変わったとき
  layout(width, height) {
    const t = THEME.ballSelect;
    const btn = THEME.button.next;
    drawVerticalGradient(this.background, width, height, THEME.background.top, THEME.background.bottom);

    // 見出し（幅に収まらないときは縮める）
    const hs = Math.min(t.headingScale, (width * 0.9) / this.headingW);
    this.heading.scale.set(hs);
    const headingH = this.headingH * hs;
    this.heading.position.set(width / 2, t.margin + headingH / 2);

    // NEXT ボタン：いちばん下
    const buttonH = btn.height + THEME.button.depthPx;
    const buttonY = height - t.margin - buttonH / 2;
    this.button.position.set(width / 2, buttonY);

    // ボールの並び：大きくなっても輪と名前が見出しやボタンに重ならない大きさにする
    const n = this.choices.length;
    const ringPad = (t.ringGap + t.ringWidth + t.ringGlowWidth / 2) * 2;
    const slotW = (width * t.maxWidth) / n; // 1つ分の横の幅の上限
    const roomH = buttonY - buttonH / 2 - (t.margin + headingH) - t.margin * 2 - t.nameGap - t.nameSize - t.floatPx * 2;
    const size = Math.max(24, Math.min(t.ballSize, slotW * 0.92 - ringPad - t.ballGap * 0.3, roomH / t.hoverScale - ringPad));
    const gap = Math.min(t.ballGap, Math.max(8, slotW - size - ringPad));
    const step = size + ringPad + gap;
    const top = t.margin + headingH + t.margin;
    const bottom = buttonY - buttonH / 2 - t.margin;
    const blockH = size + t.nameGap + t.nameSize;
    const centerY = Math.min(Math.max(height * t.rowY, top + (size * t.hoverScale + ringPad) / 2 + t.floatPx), bottom - blockH + size / 2);
    this.choices.forEach((c, i) => {
      c.setSize(size);
      c.position.set(width / 2 + (i - (n - 1) / 2) * step, centerY);
    });
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS
  update(dtMs) {
    if (!this.view.visible) return;
    this.button.update(dtMs);
    for (const c of this.choices) c.update(dtMs);
  }
}
