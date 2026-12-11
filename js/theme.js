// 見た目のテーマ：色、線の太さ、角の丸さ、つやの強さ、文字の書体と大きさ
// 縮尺や段階の距離などのゲームの値は config.js。ここには見た目の値だけを置く
export const THEME = {
  // 書体（index.html で読み込み、読み込みが終わってから PixiJS で文字を描く）
  font: {
    round: '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", sans-serif', // 太く丸い字
    mono: '"JetBrains Mono", "M PLUS Rounded 1c", monospace', // 数字（幅がそろう字）
    weight: '800',
  },

  // 文字の縁取りと影
  text: {
    outline: 0x1a0b3d, // 縁取りと影の濃い色
    outlineRatio: 0.2, // 縁取りの太さ（文字の大きさに対する割合）
    shadowRatio: 0.12, // 下に落ちる影の距離（文字の大きさに対する割合）
    white: 0xffffff,
    yellow: 0xffd84a,
    cyan: 0x6ff0ff,
    mint: 0x5dffc8,
    label: 0xb9c8ff, // 項目名
  },

  // 文字の大きさ（px）
  size: {
    label: 12, // モニターの項目名
    value: 22, // モニターの数字
    info: 13, // モニターの下の小さな文字
    holeInfo: 14, // HOLE / PAR / 打数
    stageValue: 30, // ゲージの中の段階の数字
    banner: 38, // HOLE や BIRDIE の大きな文字
    bannerDetail: 14,
    cardTitle: 30, // スコアカードの見出し
    cardCell: 17,
  },

  // つやと立体感
  gloss: {
    alpha: 0.22, // 上側のつやの濃さ
    heightRatio: 0.42, // つやの高さ（板の高さに対する割合）
    depth: 6, // 下側の影の厚み（px）
    outline: 4, // 板の太い輪郭線（px）
    radius: 16, // 板の角の丸さ（px）
  },

  // 窓の外：放射状のグラデーション（中心が明るい青紫、外側が深い紫）
  space: {
    outer: 0x1c0840, // いちばん外側の深い紫
    inner: 0x6a5cff, // 中心の明るい青紫
    side: 0x9b3dd6, // 左側ににじむ明るい紫
    rings: 48, // グラデーションを何重の円で描くか
    centerY: 0.42, // 中心の高さ（窓の高さに対する割合）
    starCount: 170, // 星の数
    twinkleRatio: 0.2, // 瞬く星の割合
    twinklePeriodMs: { min: 1500, max: 4000 }, // 瞬く周期（ミリ秒）
    sparkleCount: 6, // 4本の光の筋のある、大きめのきらめき
  },

  // 窓の外の端に見える惑星
  planet: {
    radiusRatio: 0.48, // 半径（窓の高さに対する割合）
    offsetX: 0.3, // 中心の位置：窓の左下の角から、半径の何倍ずらすか（左へ）
    offsetY: 0.3, // （下へ）
    ocean: 0x1f7bff, // 海
    oceanDeep: 0x0f3fb8, // 深い海
    land: 0x3fcf5a, // 陸
    landDark: 0x248a3a, // 陸の影
    cloud: 0xffffff, // 雲
    cloudAlpha: 0.85,
    landSpeed: 14, // 陸が流れる速さ（px/秒）
    cloudSpeed: 22, // 雲が流れる速さ（px/秒）
    redrawMs: 50, // 惑星の画像を描き直す間隔（ミリ秒）。ゆっくり回るので毎フレームでなくてよい
    lightX: 0.75, // 光が来る方向（右上）。半径の何倍ずれた所が明るいか（右へ）
    lightY: 0.75, // （上へ）
    shadeAlpha: 0.75, // 光の当たらない側の暗さ
    shadeLayers: 10, // 明るい側と暗い側の境目を、何枚の層でなめらかにするか
    shadeSoftness: 0.6, // 境目の幅（半径に対する割合）
    atmosphere: 0x8fd8ff, // 大気の光
    atmosphereWidth: 14, // 大気の光の太さ（px）
    atmosphereLayers: 8, // 大気の光を何重の輪で描くか
  },

  // 金属（窓の枠、柱、計器盤）：彩度の高い藍色と紫
  metal: {
    base: 0x34227a, // 金属の色
    light: 0x7b63ff, // 光の当たるふち
    dark: 0x170d3f, // 影
    outline: 0x0c0626, // 太い輪郭線
    panel: 0x2a1c6b, // 計器盤の面
    line: 0x5b4bc4, // 細い線の模様
  },

  // モニター
  monitor: {
    bezel: 0x3f6dff, // モニターの外わく（明るい青）
    bezelLight: 0x9fc0ff,
    bezelDark: 0x1c2f99,
    screen: 0x10205e, // 画面（彩度の高い紺）
    screenLine: 0x6ff0ff, // 画面の線
    accent: 0x6ff0ff, // ゲージの水色
  },

  // ランプとスイッチ（はっきりした色）
  lamps: {
    colors: [0x22e4ff, 0xffd21f, 0xff4fd8, 0x45ff7a],
    housing: 0x140a36,
    switches: [0x22c4ff, 0xff4fa8, 0xffc21f],
  },

  // チャージ装置
  device: {
    base: 0x4a32b0,
    light: 0x9f8cff,
    dark: 0x1e1263,
    ring: 0x22e4ff, // 待機中の輪の光
  },

  // コースの障害物とゲート
  course: {
    rock: 0xd9643c, // 岩（テラコッタ）
    rockLight: 0xffa36b,
    rockShadow: 0x8a2f1e,
    rockOutline: 0x2a0d12,
    wall: 0x3d6fe0, // 金属の壁（明るい青）
    wallLight: 0x9fc0ff,
    wallShadow: 0x1d2f80,
    wallOutline: 0x0b0f30,
    outlineWidth: 3, // 障害物の輪郭線（px）
    mover: 0xffc21f, // 動く障害物の輪郭（黄色）
    hit: 0xffffff, // 当たったときの光
    gate: 0x3dffc0, // ゴールのゲート（ミント）
    sparkle: 0xffffff, // ゲートのきらめき
  },
};

// 太く丸い字の書き方：濃い色の太い縁取りと、下に落ちる影
export function roundText(size, fill = THEME.text.white, extra = {}) {
  return boldStyle(THEME.font.round, size, fill, extra);
}

// 数字の書き方：幅のそろう字に、同じ縁取りと影
export function monoText(size, fill = THEME.text.white, extra = {}) {
  return boldStyle(THEME.font.mono, size, fill, extra);
}

function boldStyle(fontFamily, size, fill, extra) {
  const t = THEME.text;
  return {
    fontFamily,
    fontWeight: THEME.font.weight,
    fontSize: size,
    fill,
    stroke: { color: t.outline, width: Math.max(2, size * t.outlineRatio), join: 'round' },
    dropShadow: {
      color: t.outline,
      alpha: 1,
      angle: Math.PI / 2, // 真下
      blur: 0,
      distance: Math.max(1.5, size * t.shadowRatio),
    },
    ...extra,
  };
}

// 立体的な板：太い輪郭線、上側のつや、下側の濃い影
// colors = { fill, light, dark, outline }
export function drawGlossyPanel(g, x, y, w, h, colors, opts = {}) {
  const gl = THEME.gloss;
  const r = opts.radius ?? gl.radius;
  const depth = opts.depth ?? gl.depth;
  const outline = opts.outline ?? gl.outline;
  // 下側の濃い影（厚み）
  g.roundRect(x, y + depth, w, h, r).fill(colors.dark);
  // 本体
  g.roundRect(x, y, w, h, r).fill(colors.fill);
  // 上側の明るいつや
  const inset = Math.min(6, r * 0.4);
  g.roundRect(x + inset, y + inset * 0.6, w - inset * 2, h * gl.heightRatio, Math.max(2, r - inset))
    .fill({ color: 0xffffff, alpha: opts.glossAlpha ?? gl.alpha });
  // 上のふちの光る線
  g.moveTo(x + r, y + 1.5).lineTo(x + w - r, y + 1.5).stroke({ width: 2, color: colors.light, alpha: 0.9 });
  // 太い輪郭線（影の厚みまで含める）
  g.roundRect(x, y, w, h + depth, r).stroke({ width: outline, color: colors.outline });
}
