import { CONFIG } from './config.js';

// ボールの軌跡（残像）：ボールが一定の距離（CONFIG.trail.spacing）進むごとに、その場所に軌跡の画像を1枚置く
// - 置いた画像はその場所から動かない。向きは、置いた瞬間のボールの進む向きに合わせる
// - 置いた画像は、現れてすぐは濃く、CONFIG.trail.fadeMs かけて少し横に伸びながら透明になって消える（deltaMS で数える）
// - 跳ね返ったところでは、跳ね返ったあとの向きで次の画像を置く（位置は動きの計算の1回ごとに受け取る）
// - ゴールしたら新しい画像は置かない。置いたものは、それぞれ消えるまで残す
// - 消えた画像は使い回す（画面に溜まり続けない）
// 位置はコースの単位で持ち、描くときに画面の px に直す。軌跡は見た目だけで、ボールの動き、当たり判定、時間の計算には関係しない

// 軌跡の画像のパスから、読み込み済みの画像を返す（Assets.load で、ゲームの開始前に読み込んでおく）
export function trailTexture(path) {
  return PIXI.Assets.get(path) ?? PIXI.Texture.EMPTY;
}

export class Trail {
  constructor() {
    this.view = new PIXI.Container();
    this.texture = PIXI.Texture.EMPTY;
    this.stamps = []; // 置いた画像：{ sprite, x, y, angle, ms }
    this.pool = []; // 消えて、使い回しを待っている Sprite
    this.reset();
  }

  setTexture(texture) {
    this.texture = texture;
    for (const s of this.stamps) s.sprite.texture = texture;
    for (const sprite of this.pool) sprite.texture = texture;
  }

  // 置いた画像をすべて消し、最初から置き直す（ボールをスタートに置いたとき、見本のボールが左端に戻ったとき）
  reset() {
    for (const s of this.stamps) this.release(s.sprite);
    this.stamps.length = 0;
    this.last = null; // 前に受け取った位置
    this.travel = CONFIG.trail.spacing; // 前に画像を置いてから進んだ距離（最初の1枚は、動き始めてすぐ置く）
    this.placing = true;
  }

  // ボールの位置を受け取る（動きの計算の1回ごと）。spacing 進むごとに、今の向きで画像を1枚置く
  record(x, y) {
    if (!this.placing) return;
    const last = this.last;
    this.last = { x, y };
    if (!last) return;
    const dx = x - last.x;
    const dy = y - last.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-9) return;
    this.travel += d;
    if (this.travel < CONFIG.trail.spacing) return;
    this.travel = 0;
    this.place(x, y, Math.atan2(dy, dx));
  }

  // 道すじをいったん切る（見本のボールが右端から左端に戻ったとき）
  // 前の位置とつなげずに、次の位置から置き直す。置いた画像は、それぞれ消えるまで残す
  cut() {
    this.last = null;
    this.travel = CONFIG.trail.spacing;
  }

  // ゴールしたとき：新しい画像は置かない（置いたものは消えるまで残す）
  stop() {
    this.placing = false;
  }

  place(x, y, angle) {
    const sprite = this.pool.pop() ?? new PIXI.Sprite();
    sprite.texture = this.texture;
    sprite.anchor.set(CONFIG.trail.anchor, 0.5);
    sprite.visible = true;
    this.view.addChild(sprite);
    this.stamps.push({ sprite, x, y, angle, ms: 0 });
  }

  release(sprite) {
    sprite.visible = false;
    this.view.removeChild(sprite);
    this.pool.push(sprite);
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS。消えきった画像は使い回しに回す
  update(dtMs) {
    const { fadeMs } = CONFIG.trail;
    let keep = 0;
    for (const s of this.stamps) {
      s.ms += dtMs;
      if (s.ms >= fadeMs) this.release(s.sprite);
      else this.stamps[keep++] = s;
    }
    this.stamps.length = keep;
  }

  // toScreen：コースの単位 → 画面の px。scale：コースの単位 → px の倍率
  draw(toScreen, scale) {
    const t = CONFIG.trail;
    const tex = this.texture;
    if (tex.width <= 0) return;
    const base = (t.width * scale) / tex.width; // 画像の倍率（縦横の比はそのまま）
    for (const s of this.stamps) {
      const k = Math.min(1, s.ms / t.fadeMs); // 0 = 置いた瞬間、1 = 消えた
      const p = toScreen(s.x, s.y);
      const sp = s.sprite;
      sp.position.set(p.x, p.y);
      sp.rotation = s.angle;
      sp.scale.set(base * (1 + t.stretch * (1 - (1 - k) ** 2)), base); // 少しずつ横に伸びる（はじめは速く、だんだんゆっくり）
      sp.alpha = t.startAlpha * (1 - k) ** t.fadePower; // だんだん透明に
    }
  }
}
