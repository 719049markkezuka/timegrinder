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

  // コックピット（js/cockpit.js）
  cockpit: {
    windowHeightRatio: 0.66, // 画面の高さのうち、窓が占める割合
    frameWidth: 22, // 窓の金属の枠の太さ（px）
    cornerBevel: 70, // 窓の上の角を斜めに切る大きさ（px）
    pillarWidth: 16, // 窓を区切る斜めの柱の太さ（px）
    pillarTopX: 0.33, // 柱の上の端の位置（画面の幅に対する割合。左の柱）
    pillarBottomX: 0.24, // 柱の下の端の位置（同上）

    // 色：暗い紺と黒の金属
    spaceColor: 0x02040b, // 窓の外の宇宙
    starCount: 140, // 星の数
    metalDark: 0x0a0f1a, // 金属のいちばん暗い色
    metal: 0x141c2b, // 金属の色
    metalLight: 0x26324a, // 金属のふち（光が当たるところ）
    lineColor: 0x31415e, // 細い線の模様
    accent: 0x5fd3ff, // 計器の水色

    // エネルギーをためる装置（ボールが乗る台）
    device: {
      ringRadiusX: 52, // 輪の横の半径（px）
      ringRadiusY: 13, // 輪の縦の半径（px）
      height: 54, // 窓の下の枠から輪までの高さ（px）
      baseTopWidth: 70, // 台座の上の幅（px）
      baseBottomWidth: 150, // 台座の下の幅（px）
    },

    // 計器盤のモニター
    monitor: {
      maxWidth: 560, // いちばん大きいときの幅（px）
      widthRatio: 0.5, // 画面の幅に対する割合
      maxHeight: 170, // いちばん大きいときの高さ（px）
      screenColor: 0x03080f, // 画面の暗い色
      fontFamily: '"SF Mono", Menlo, Consolas, "Courier New", monospace',
      labelSize: 11, // 項目名の文字の大きさ（px）
      valueSize: 22, // 数字の文字の大きさ（px）
      textColor: 0xd8f6ff, // 文字の色
      glowColor: 0x5fd3ff, // 文字の光の色
      glowBlur: 8, // 文字の光のにじみ
    },

    // 計器盤のランプ
    lamps: {
      spacing: 18, // ランプの間隔（px）
      radius: 3.5, // ランプの半径（px）
      rows: 2, // 列の数
      colors: [0x5fd3ff, 0xffb347, 0x6dff9e], // 待機中のランプの色
      periodMs: { min: 700, max: 3200 }, // 点滅の周期（ミリ秒）
      chargingSpeed: 2.5, // チャージ中は何倍速く点滅するか
    },

    // 前のショットと縮尺の表示
    infoSize: 12, // 文字の大きさ（px）
  },

  // ショット：ためた光の距離でボールを弾く
  // ボールの速さ（px/秒）＝ 光の距離（km）× 1/scaleDenominator
  shot: {
    scaleDenominator: 200, // 縮尺 1/200（光の距離 200 km → 速さ 1 px/秒）
    maxSpeed: 3000, // 速さの上限（px/秒）
    frictionPerSec: 1.2, // 摩擦。大きいほど早く止まる（1秒あたりの減速の強さ）
    stopSpeed: 6, // この速さ（px/秒）より遅くなったら止める
    bounce: 0.85, // 窓の端で跳ね返ったときに残る速さの割合
    maxStepPx: 6, // 当たり判定のため、1回に進む距離をこの長さ以下に分ける（px）
  },

  // コース（障害物とゴールの位置と大きさは js/course.js）
  course: {
    bounce: 0.8, // 障害物で跳ね返ったときに残る速さの割合
    hitFlashMs: 220, // 当たった障害物が光っている時間（ミリ秒）
    hitColor: 0xbfefff, // 当たったときの光の色
    rockColor: 0x3a3430, // 岩の色
    rockShadow: 0x1e1a18, // 岩の影とくぼみの色
    rockEdge: 0x6b5f55, // 岩のふち
    wallColor: 0x1c2638, // 金属の壁の色
    wallEdge: 0x4a5d80, // 金属の壁のふち
    moverEdge: 0xffb347, // 動く障害物のふち（動くことがわかる色）
    gateColor: 0x7dffcf, // ゴールのゲートの色
    gatePulsePerSec: 0.8, // ゲートが脈打つ速さ（回/秒）
    gateSpinPerSec: 0.25, // ゲートのまわりの光が回る速さ（回/秒）
    goalInset: 0.3, // ボールの中心が輪の内側にこれだけ（ボールの半径の何倍か）入ったらゴール
    goalGlideMs: 600, // ゴールしたあと、ゲートの中心へ吸い込まれる時間（ミリ秒）
    holeIntroMs: 2000, // ホールが始まったとき「HOLE / PAR」を出しておく時間（ミリ秒）
    nextHoleMs: 3000, // ゴールしてから次のホールへ進むまでの時間（ミリ秒）
  },

  // 狙いの点線の矢印
  aim: {
    length: 130, // 矢印の長さ（px）
    gap: 10, // ボールの縁から矢印までのすき間（px）
    dash: 8, // 点線の1つの長さ（px）
    dashGap: 6, // 点線のすき間（px）
    width: 2, // 線の太さ（px）
    headSize: 12, // 矢じりの大きさ（px）
    alpha: 0.85, // 濃さ
  },


  // チャージの段階（光が進んだ距離がこの値に届いたら、その段階になる）
  // 段階の中では、次の段階の距離に近づくほど lightColor（淡い）から deepColor（濃い）へ変わる
  chargeStages: [
    { distanceKm: 0, lightColor: 0xffffff, deepColor: 0xbcd2ff }, // 段階1：白（押し始め）
    { distanceKm: EARTH_CIRCUMFERENCE_KM * 5, lightColor: 0xa8e0ff, deepColor: 0x0a3cff }, // 段階2：青（地球5周分）
    { distanceKm: MOON_DISTANCE_KM, lightColor: 0xffd6a0, deepColor: 0xff5a00 }, // 段階3：オレンジ（月まで）
  ],
  // 最後の段階は次がないので、この距離でいちばん濃くなる（km）。月までの往復
  lastStageDeepAtKm: MOON_DISTANCE_KM * 2,

  // ボールとオーラの放射状グラデーション（中心が白く、外側ほど段階の色）
  gradient: {
    rings: 14, // 何重の円で描くか
    whiteCore: 0.25, // 中心から何割までを白にするか
  },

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

  // 光の渦に吸い込まれる演出（js/effect.js）
  // min〜max は、押し始め〜チャージ最大（fullAtKm）のあいだで変わる
  vortex: {
    fullAtKm: MOON_DISTANCE_KM, // この距離で演出が最大になる（km）
    outerRadius: 230, // 筋と粒が生まれる外側の円の半径（px）
    innerRadius: 16, // ここまで来たら中心で消える（px）
    inwardSpeed: { min: 160, max: 360 }, // 中心へ向かう速さ（px/秒）
    revolutionsPerSec: { min: 0.35, max: 1.6 }, // 外周での回転の速さ（回/秒）。内側ほど速く回る
    maxItems: 400, // 同時に出す筋と粒の上限

    // 光の筋
    streak: {
      perSec: { min: 18, max: 90 }, // 1秒に生まれる本数
      tailMs: 110, // 尾の長さ（何ミリ秒前の位置まで伸ばすか）
      segments: 5, // 尾を何区切りで描くか
      width: 3, // 筋の太さ（px）
      alpha: 0.75, // 色の濃さ
      coreWidth: 1, // 中心の白い芯の太さ（px）
      coreAlpha: 0.55, // 白い芯の濃さ
    },

    // 光の粒
    dot: {
      perSec: { min: 30, max: 150 }, // 1秒に生まれる数
      radius: 1.8, // 半径（px）
      alpha: 0.9, // 色の濃さ
    },

    // ボールのまわりのにじみ（オーラ）
    aura: {
      radius: { min: 34, max: 95 }, // 半径（px）
      alpha: { min: 0.25, max: 0.85 }, // 明るさ
      blur: 24, // ぼかしの強さ
    },

    // 狙っている間：渦を弱めて、ゆっくり回し続ける
    aiming: {
      level: 0.35, // 筋と粒の数・回転・吸い込みの速さを何倍にするか
      auraLevel: 0.6, // オーラの明るさを何倍にするか
      changeMs: 300, // チャージから狙うへ切り替わるときに、弱まるまでの時間（ミリ秒）
    },

    // 発射やキャンセルで渦が消えるときに、外へはじける
    burst: {
      durationMs: 450, // 消えるまでの時間（ミリ秒）
      speed: { min: 350, max: 750 }, // 外へ飛ぶ速さ（px/秒）
    },
  },
};
