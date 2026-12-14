// 縮尺・時間・動きなどの調整値をまとめる（色、ドットの大きさ、文字の大きさは js/theme.js）
const EARTH_CIRCUMFERENCE_KM = 40075; // 地球1周の長さ（km）
const MOON_DISTANCE_KM = 384400; // 地球から月までの距離（km）

export const CONFIG = {
  // ボール
  ball: {
    radius: 20, // 半径（px）。当たり判定と、ドットで描く円の大きさ
  },

  // 光の速さ（km/s）
  lightSpeedKmPerSec: 299792.458,

  // 地球1周の長さ（km）
  earthCircumferenceKm: EARTH_CIRCUMFERENCE_KM,

  // ショット：ためた光の距離でボールを弾く
  // ボールの速さ（px/秒）＝ 光の距離（km）× 1/scaleDenominator
  shot: {
    scaleDenominator: 200, // 縮尺 1/200（光の距離 200 km → 速さ 1 px/秒）
    maxSpeed: 3000, // 速さの上限（px/秒）
    frictionPerSec: 1.2, // 摩擦。大きいほど早く止まる（1秒あたりの減速の強さ）
    stopSpeed: 6, // この速さ（px/秒）より遅くなったら止める
    bounce: 0.85, // コースの端で跳ね返ったときに残る速さの割合
    maxStepPx: 6, // 当たり判定のため、1回に進む距離をこの長さ以下に分ける（px）
  },

  // コース（障害物とゴールの位置と大きさは js/course.js、見た目は js/theme.js）
  course: {
    bounce: 0.8, // 障害物で跳ね返ったときに残る速さの割合
    hitFlashMs: 220, // 当たった障害物の白黒が反転している時間（ミリ秒）
    goalInset: 0.3, // ボールの中心が輪の内側にこれだけ（ボールの半径の何倍か）入ったらゴール
    goalGlideMs: 600, // ゴールしたあと、ゲートの中心へ吸い込まれる時間（ミリ秒）
    holeIntroMs: 2000, // ホールが始まったとき「HOLE / PAR」を出しておく時間（ミリ秒）
    nextHoleMs: 3000, // ゴールしてから次のホールへ進むまでの時間（ミリ秒）
  },

  // チャージの段階（光が進んだ距離がこの値に届いたら、その段階になる）
  chargeStages: [
    { distanceKm: 0 }, // 段階1：押し始め
    { distanceKm: EARTH_CIRCUMFERENCE_KM * 5 }, // 段階2：地球5周分
    { distanceKm: MOON_DISTANCE_KM }, // 段階3：月まで
  ],
  // 最後の段階の中の割合（0〜1）が 1 になる距離（km）。月までの往復
  lastStageDeepAtKm: MOON_DISTANCE_KM * 2,

  // チャージの演出（震え、点滅、粒）が最大になる距離（km）。演出の大きさは js/theme.js
  shake: {
    fullAtKm: MOON_DISTANCE_KM,
  },

  // 段階が上がった瞬間に、ボールの白黒を反転させる時間
  stageFlash: {
    durationMs: 250, // ミリ秒
  },
};
