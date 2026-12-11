// 縮尺・色・大きさなどの調整値をまとめる
const EARTH_CIRCUMFERENCE_KM = 40075; // 地球1周の長さ（km）
const MOON_DISTANCE_KM = 384400; // 地球から月までの距離（km）

export const CONFIG = {
  // 背景色
  backgroundColor: 0x000000,

  // ボール
  ball: {
    radius: 20, // 半径（px）
    color: 0xffffff, // 色
  },

  // 光の速さ（km/s）
  lightSpeedKmPerSec: 299792.458,

  // 地球1周の長さ（km）
  earthCircumferenceKm: EARTH_CIRCUMFERENCE_KM,

  // 光エネルギーの表示
  chargeText: {
    fontSize: 24, // 文字の大きさ（px）
    color: 0xffffff, // 文字の色
    marginTop: 20, // 画面上端からの距離（px）
  },

  // チャージの段階（光が進んだ距離がこの値に届いたら、その色になる）
  chargeStages: [
    { distanceKm: 0, color: 0xffffff }, // 段階1：白（押し始め）
    { distanceKm: EARTH_CIRCUMFERENCE_KM * 5, color: 0x3399ff }, // 段階2：青（地球5周分）
    { distanceKm: MOON_DISTANCE_KM, color: 0xff9900 }, // 段階3：オレンジ（月まで）
  ],

  // 押している間のボールの震え
  shake: {
    minPx: 0.5, // 押し始めの震えの幅（px）
    maxPx: 6, // いちばん大きい震えの幅（px）
    fullAtKm: MOON_DISTANCE_KM, // この距離で震えが最大になる（km）
  },

  // ボールのまわりを回る光の粒
  particles: {
    count: 8, // 粒の数
    radius: 2.5, // 粒の半径（px）
    orbitRadius: 38, // ボールの中心から粒までの距離（px）
    revolutionsPerSec: 1.2, // 1秒あたりの回転数
    color: 0xffffff, // 粒の色
  },

  // 段階が上がった瞬間の光
  stageFlash: {
    durationMs: 250, // 光っている時間（ミリ秒）
    scale: 1.6, // いちばん大きくなるときの倍率
    glowRadiusScale: 2.2, // 光の輪の大きさ（ボールの半径の何倍か）
    glowAlpha: 0.6, // 光の輪のいちばん濃いときの不透明度
  },
};
