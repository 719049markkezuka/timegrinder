// 見た目のテーマ：白黒のドット絵
// ドットの大きさ、2色、文字の大きさ、演出の見た目の値をここにまとめる
// 縮尺や段階の距離などのゲームの値は config.js
export const THEME = {
  // 1ドットの大きさ（px）。すべての図形はこの大きさの四角で描く
  pixel: 4,

  // 色は2色だけ
  colors: {
    paper: 0xf5f0e1, // 背景：クリーム色に近い白
    ink: 0x2b2b2b, // 線、ボール、文字、障害物：濃いグレーに近い黒
  },

  // ドット絵の書体（index.html で読み込み、読み込みが終わってから PixiJS で描く）
  // DotGothic16 は 16px の倍数で描くと、ドットがくっきりする
  font: {
    family: '"DotGothic16", monospace',
  },

  // 文字の大きさ（px）。16 の倍数
  size: {
    label: 16, // 上の端の項目名
    value: 32, // 上の端の数字
    info: 16, // 前のショット、縮尺
    banner: 64, // HOLE や BIRDIE の大きな文字
    bannerDetail: 32, // その下の説明
    cardTitle: 32, // スコアカードの見出し
    cardCell: 32, // スコアカードの表
  },

  // 上の端の文字の帯
  hud: {
    heightDots: 26, // 帯の高さ（ドット）
    marginDots: 3, // 画面の端からのすき間（ドット）
    columns: [1, 1, 1, 2, 3, 2, 1.5], // HOLE, PAR, 打数, 経過時間, 光の距離, 地球周回, 段階 の幅の比
  },

  // 飾り
  scenery: {
    groundDots: 8, // 地面の線から画面の下までの高さ（ドット）
    pebbles: 14, // 地面の小石の数
    stars: 22, // 小さな星（＋の形）の数
    specks: 40, // 小さな点の数
    clouds: 3, // ゆっくり流れる雲の数
    cloudSpeed: 12, // 雲の流れる速さ（px/秒）
    padWidthDots: 11, // スタートの台の幅（ドット）
    padHeightDots: 3, // スタートの台の高さ（ドット）
  },

  // ボール
  ball: {
    blinkMs: { slow: 480, fast: 70 }, // チャージ中の点滅の周期（押し始め〜チャージ最大）
    shakeDots: 2, // チャージ最大のときの震えの幅（ドット）
  },

  // チャージ中に集まるドットの粒（js/effect.js）
  fx: {
    spawnRadius: 140, // 粒が生まれる円の半径（px）
    perSec: { min: 18, max: 110 }, // 1秒に生まれる数（押し始め〜チャージ最大）
    inwardSpeed: { min: 90, max: 320 }, // 中心へ向かう速さ（px/秒）
    aimingLevel: 0.3, // 狙っている間は、数と速さをこの倍率に落とす
    maxDots: 220, // 同時に出す粒の上限
    burstSpeed: { min: 260, max: 620 }, // 発射やキャンセルで外へ飛び散る速さ（px/秒）
    burstMs: 420, // 飛び散って消えるまでの時間（ミリ秒）
    ringMs: 320, // 段階が上がったときに広がるドットの輪の時間（ミリ秒）
    ringGrow: 70, // 輪が広がる大きさ（px）
  },

  // 狙いの点線の矢印
  aim: {
    length: 132, // 矢印の長さ（px）
    gap: 12, // ボールの縁から矢印までのすき間（px）
    dashDots: 2, // 点線の1つの長さ（ドット）
    gapDots: 2, // 点線のすき間（ドット）
    headDots: 4, // 矢じりの大きさ（ドット）
  },

  // ゴールのゲート
  gate: {
    dashDots: 3, // 輪の点線の1つの長さ（ドット）
    blinkMs: 400, // 点線がずれて点滅して見える周期（ミリ秒）
    flagDots: 7, // 旗の棒の高さ（ドット）
  },
};
