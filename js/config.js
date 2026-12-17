// ゲームの調整値をまとめる（色、ドットの大きさ、文字の大きさなどの見た目の値は js/theme.js）
export const CONFIG = {
  // コースの大きさ（コースの単位）。画面に合わせて、縦横同じ倍率で拡大・縮小して描く
  // 倍率を縦横同じにするので、ボールの道すじと、ゴールまでの時間は画面の大きさで変わらない
  course: {
    width: 1200,
    height: 420,
    cell: 60, // マス目の大きさ（コースの単位）。障害物のブロックはこのマス目にそろえる。横 20 マス、縦 7 マス
    bounce: 1, // 跳ね返ったときに残る速さの割合（1 = 速さは変わらない）
    hitFlashMs: 220, // 当たった障害物の白黒が反転している時間（ミリ秒）
    goalInset: 0.3, // ボールの中心が輪の内側にこれだけ（ボールの半径の何倍か）入ったらゴール
    goalGlideMs: 600, // ゴールしたあと、ゲートの中心へ吸い込まれる時間（ミリ秒）
    holeIntroMs: 2000, // ホールが始まったとき「HOLE」を出しておく時間（ミリ秒）
    revealDelayMs: 1000, // 予想、実際、差を帯に出してから、点数の画面に切り替えるまでの時間（ミリ秒）
  },

  // ボール
  ball: {
    radius: 20, // 半径（コースの単位）。画像はこの直径で表示する（当たり判定もこの半径）
  },

  // ボールの種類（js/ballSelect.js で選ぶ）。画像は背景が透明な正方形の PNG。パスは相対パスで書く
  // trail は、そのボールの軌跡の画像（横長、背景が透明な PNG。同じ動物の画像を組み合わせる）
  // 並びは選択の画面の左から右の順。最初に選ばれているのは defaultId
  balls: {
    defaultId: 'dragon',
    list: [
      { id: 'dragon', name: 'DRAGON', path: 'assets/images/balls/dragon.png', trail: 'assets/images/trails/trail-dragon.png' },
      { id: 'turtle', name: 'TURTLE', path: 'assets/images/balls/turtle.png', trail: 'assets/images/trails/trail-turtle.png' },
      { id: 'rooster', name: 'ROOSTER', path: 'assets/images/balls/rooster.png', trail: 'assets/images/trails/trail-rooster.png' },
      { id: 'rabbit', name: 'RABBIT', path: 'assets/images/balls/rabbit.png', trail: 'assets/images/trails/trail-rabbit.png' },
      { id: 'bird', name: 'BIRD', path: 'assets/images/balls/bird.png', trail: 'assets/images/trails/trail-bird.png' },
    ],
  },

  // ボールの軌跡（js/trail.js）：ボールが spacing 進むごとに、その場所に軌跡の画像を1枚置き、その場で消していく（残像）
  // 大きさと間隔はコースの単位（画面では倍率 scale をかけた px）
  trail: {
    width: 110, // 軌跡の画像1枚の横幅。高さは画像の縦横の比で決まる
    spacing: 55, // 画像を置く間隔（横幅の半分。となりの画像と重なって、道すじが途切れない）
    anchor: 0.75, // 画像のどこをボールの位置に合わせるか（0 = 後ろの端、1 = 前の端）
    fadeMs: 500, // 置いてから、透明になって消えるまでの時間（ミリ秒）
    stretch: 0.35, // 消えるまでに横に伸びる割合（0.35 = 横幅の 35% 伸びる）
    startAlpha: 0.95, // 置いた瞬間の濃さ
    fadePower: 1.5, // 透明になり方（大きいほど早く薄くなる）
  },

  // ボールの動きの計算
  // 1フレームの移動を stepMs ごとに細かく分けて動かし、そのたびに当たり判定をする
  // ゴールまでの時間を前もって求めるときも、同じ stepMs で計算するので、同じ道すじになる
  motion: {
    stepMs: 1, // 1回に進める時間（ミリ秒）
    maxSimSec: 60, // 前もって求めるとき、これより長くかかるホールはゴールなしとみなす（秒）
  },

  // 予想の入力
  predict: {
    maxIntDigits: 2, // 整数の部分の桁数の上限（99.99 秒まで）
    decimals: 2, // 小数の部分の桁数の上限
  },

  // 答え合わせのバー
  bars: {
    headroom: 1.15, // バーの右端の時間 ＝ 予想と実際の長いほう × この倍率
  },

  // ホールが切り替わるときの演出（js/transition.js）。時間はミリ秒
  transition: {
    popScaleFrom: 1.5, // 文字が出たときの大きさ（この倍率から縮む）
    popMs: 300, // 縮んでポンと止まるまで
    popOvershoot: 1.4, // 止まる直前に、少し小さくなりすぎる強さ（0 で行きすぎない）
    holdMs: 800, // 止まってから、そのまま見せる時間
    layerCount: 3, // 斜めの層の数（色は theme.js の transition.layerColors を奥から順に）
    staggerMs: 70, // となりの層が動き始めるまでの間（入るときは奥から、抜けるときは手前から）
    slideMs: 350, // 1枚の層がスライドする時間
    enterEasePower: 3, // 入ってくるときの動き方（ease-out の強さ。大きいほど最初が速く、最後がなめらか）
    exitEasePower: 3, // 抜けるときの動き方（ease-in の強さ。大きいほど最初がゆっくりで、途中から一気に速い）
  },

  // 遊び方の画面（js/howToPlay.js）の見本のアニメーション。時間はミリ秒
  // 見本の数字は例として決めた値で、本物のスコアや平均点には記録しない
  howToPlay: {
    lookMs: 3000, // 1. コースを見る場面の長さ
    inputMs: 3000, // 2. 時間を入力する場面の長さ
    resultMs: 5500, // 3. 答え合わせと点数の場面の長さ
    loopGapMs: 1000, // 3 の場面が終わってから、1 に戻るまでのあき
    typeStartMs: 500, // 2 の場面に入ってから、1文字目を打つまで
    typeIntervalMs: 320, // 1文字ずつ打つ間隔
    enterAtMs: 2200, // 2 の場面に入ってから、Enter を押すまで
    revealDelayMs: 200, // 2本のバーが止まってから、点数の演出を始めるまで
    examplePrediction: '3.25', // 見本で打ち込む予想（秒）
    examplePoints: '92.50', // 見本の点数
  },
};
