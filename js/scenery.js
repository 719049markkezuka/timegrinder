import { THEME } from './theme.js';
import { P, INK, snap, dotBox, dotFrame } from './pixel.js';

// 背景の飾り：地面の線、小石、星（＋の形）と小さな点、流れる雲、スタートの台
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
    this.width = 0;
  }

  // top：コースの上の端、groundY：地面の線の高さ、homeX：スタートの台の中心
  layout(width, height, top, groundY, homeX) {
    const s = THEME.scenery;
    const rand = seeded(20261214);
    const g = this.back.clear();
    this.width = width;

    // 星（＋の形）と小さな点：空の部分にまばらに置く
    const skyTop = top + P * 4;
    const skyH = Math.max(P, groundY - P * 16 - skyTop);
    for (let i = 0; i < s.stars; i++) {
      const x = snap(rand() * width);
      const y = snap(skyTop + rand() * skyH);
      g.rect(x, y - P, P, P * 3).rect(x - P, y, P * 3, P);
    }
    for (let i = 0; i < s.specks; i++) {
      g.rect(snap(rand() * width), snap(skyTop + rand() * skyH), P, P);
    }
    g.fill(INK);

    // 地面の線：ところどころ1ドット盛り上がる
    dotBox(g, 0, groundY, width, P, INK);
    for (let x = 0; x < width; x += P) {
      if (rand() < 0.08) {
        const w = P * (2 + Math.floor(rand() * 4));
        dotBox(g, x, groundY - P, w, P, INK);
        x += w + P * 4;
      }
    }
    // 地面の中の小石
    const groundH = height - groundY - P * 2;
    for (let i = 0; i < s.pebbles; i++) {
      const x = snap(rand() * width);
      const y = snap(groundY + P * 2 + rand() * Math.max(P, groundH - P));
      g.rect(x, y, P * (1 + Math.floor(rand() * 2)), P);
    }
    g.fill(INK);

    // スタートの台：地面の上に乗った、上が黒い台
    const padW = s.padWidthDots * P;
    const padH = s.padHeightDots * P;
    const padX = snap(homeX - padW / 2);
    const padY = groundY - padH;
    dotFrame(g, padX, padY, padW, padH + P, INK, 1);
    dotBox(g, padX, padY, padW, P, INK);

    // 雲：画面の上のほうに、決まった並びで置く
    this.cloudList = [];
    for (let i = 0; i < s.clouds; i++) {
      this.cloudList.push({
        x: rand() * width,
        y: snap(skyTop + P * 2 + rand() * Math.min(skyH * 0.35, P * 30)),
      });
    }
    this.drawClouds();
  }

  // 毎フレーム呼ぶ。dtMs は ticker.deltaMS。雲は横へ流れ、表示はドット単位で動く
  update(dtMs) {
    const speed = THEME.scenery.cloudSpeed;
    const cloudW = CLOUD[0].length * P;
    let moved = false;
    for (const c of this.cloudList) {
      const before = snap(c.x);
      c.x += (speed * dtMs) / 1000;
      if (c.x > this.width + P) c.x = -cloudW;
      if (snap(c.x) !== before) moved = true;
    }
    if (moved) this.drawClouds();
  }

  drawClouds() {
    const g = this.clouds.clear();
    for (const c of this.cloudList) drawBitmap(g, CLOUD, snap(c.x), c.y, INK);
  }
}
