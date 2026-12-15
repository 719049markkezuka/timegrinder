import { THEME } from './theme.js';
import { P, INK, snap } from './pixel.js';

// 背景の飾り（コースの中）：星（＋の形）と小さな点、流れる雲
// 画面の大きさが変わっても同じ並びになるよう、決まった種から乱数を作る
const CLOUD = [
  '......###......',
  '....##...##....',
  '..##.......###.',
  '.#............#',
  '#.............#',
  '.#############.',
];

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawBitmap(g, rows, x, y, color) {
  rows.forEach((row, iy) => {
    for (let ix = 0; ix < row.length; ix++) {
      if (row[ix] === '#') g.rect(x + ix * P, y + iy * P, P, P);
    }
  });
  g.fill(color);
}

export class Scenery {
  constructor() {
    this.view = new PIXI.Container();
    this.back = new PIXI.Graphics(); // 星、点、地面、小石、スタートの台
    this.clouds = new PIXI.Graphics(); // 雲（ドット単位で流れる）
    this.view.addChild(this.clouds, this.back);
    this.cloudList = [];
    this.rect = null;
  }

  // rect：画面の上のコースの長方形（px）。飾りはこの中にだけ置く
  layout(rect) {
    const s = THEME.scenery;
    const rand = seeded(20261215);
    const g = this.back.clear();
    this.rect = rect;
    const cloudW = CLOUD[0].length * P;
    const inside = (w, h) => ({
      x: snap(rect.x + P * 2 + rand() * Math.max(P, rect.w - w - P * 4)),
      y: snap(rect.y + P * 2 + rand() * Math.max(P, rect.h - h - P * 4)),
    });

    // 星（＋の形）と小さな点：まばらに置く
    for (let i = 0; i < s.stars; i++) {
      const p = inside(P * 3, P * 3);
      g.rect(p.x + P, p.y, P, P * 3).rect(p.x, p.y + P, P * 3, P);
    }
    for (let i = 0; i < s.specks; i++) {
      const p = inside(P, P);
      g.rect(p.x, p.y, P, P);
    }
    g.fill(INK);

    // 雲：コースの上のほうに、決まった並びで置く
    this.cloudList = [];
    for (let i = 0; i < s.clouds; i++) {
      this.cloudList.push({
        x: rand() * Math.max(P, rect.w - cloudW),
        y: snap(rect.y + P * 3 + rand() * Math.max(P, rect.h * 0.3)),
      });
    }
    this.drawClouds();
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS。雲は横へ流れ、表示はドット単位で動く
  update(dtMs) {
    if (!this.rect) return;
    const speed = THEME.scenery.cloudSpeed;
    const cloudW = CLOUD[0].length * P;
    let moved = false;
    // x はコースの左の端からの位置。右の端に着いたら左の端へ戻る
    const room = Math.max(P, this.rect.w - cloudW - P * 2);
    for (const c of this.cloudList) {
      const before = snap(c.x);
      c.x = (c.x + (speed * dtMs) / 1000) % room;
      if (snap(c.x) !== before) moved = true;
    }
    if (moved) this.drawClouds();
  }

  drawClouds() {
    const g = this.clouds.clear();
    for (const c of this.cloudList) drawBitmap(g, CLOUD, snap(this.rect.x + P + c.x), c.y, INK);
  }
}
