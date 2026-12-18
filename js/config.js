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
  // 画像のボタン（START と NEXT）。文字も画像に入っている。縦の大きさは画像の比率で決まる
  // hitArea：クリックできる範囲（画像の幅と高さに対する割合）。両端の飾りとまわりの透明な部分を除いた、板の部分の長方形
  buttons: {
    start: { image: 'assets/images/ui/btn-start.png', width: 280, hitArea: { x: 0.05, y: 0.13, w: 0.9, h: 0.76 } }, // 990×324
    next: { image: 'assets/images/ui/btn-next.png', width: 260, hitArea: { x: 0.05, y: 0.13, w: 0.9, h: 0.76 } }, // 964×323
  },

  // ゲーム画面、遊び方の画面、ボール選択の画面の背景の画像（1344×756。四隅に時計と歯車、まわりに額縁の線）
  gameBackground: 'assets/images/bg/game-bg.jpg',

  // 9ホールのまとめの画面の称号（js/resultScreen.js）。9ホールの平均点で決める
  // tiers は上から順に調べ、平均点が min 以上の最初の称号にする（どれにも当たらないときは、いちばん下の称号）
  // watch：称号の懐中時計（248×484、上に鎖が付いている）、plate：称号の名前の札。どちらも背景透明
  rank: {
    tiers: [
      { min: 95, name: 'BLACK DIAMOND', watch: 'assets/images/rank/watch-black-diamond.png', plate: 'assets/images/rank/plate-black-diamond.png', sparkle: true },
      { min: 90, name: 'DIAMOND', watch: 'assets/images/rank/watch-diamond.png', plate: 'assets/images/rank/plate-diamond.png', sparkle: true },
      { min: 80, name: 'GOLD', watch: 'assets/images/rank/watch-gold.png', plate: 'assets/images/rank/plate-gold.png', sparkle: false },
      { min: 65, name: 'SILVER', watch: 'assets/images/rank/watch-silver.png', plate: 'assets/images/rank/plate-silver.png', sparkle: false },
      { min: -Infinity, name: 'BRONZE', watch: 'assets/images/rank/watch-bronze.png', plate: 'assets/images/rank/plate-bronze.png', sparkle: false },
    ],
  },

  // ゲーム画面の枠とバーの画像（背景透明。位置と幅は画像のピクセル）
  ui: {
    // 上部の平均点の看板（888×772、背景透明）。鎖で吊られた木の看板で、「AVERAGE SCORE」の文字は画像に描かれている
    averageSign: 'assets/images/ui/average-sign.png',
    // 入力と答え合わせの帯の枠（2528×330）。NineSliceSprite で、四隅の飾りがゆがまないように切り分ける
    panel: {
      image: 'assets/images/ui/panel.png',
      slice: { left: 300, right: 300, top: 120, bottom: 120 }, // 切り分けの幅
      safe: { x: 300, y: 40 }, // 文字やバーを置く内側の範囲：左右と上下のふちからの幅（四隅の歯車などの飾りにかからない）
    },
    // 速さの見本の枠（2128×352）。中央の横長のガラスの管の中を、見本のボールが左端から右端まで動く
    gauge: {
      image: 'assets/images/ui/speed-gauge.png',
      tube: { left: 243, right: 1877, top: 152, bottom: 199 }, // 管の位置
    },
    // 答え合わせのバー（青が予想、赤が実際）。伸び縮みさせず、左から見える範囲（マスク）を広げて「伸びる」ように見せる
    bars: {
      guess: 'assets/images/ui/bar-guess.png',
      actual: 'assets/images/ui/bar-actual.png',
      tube: { left: 20, right: 2490, top: 21, bottom: 131 }, // バーの中の管の位置（左端が 0 秒、右端がいちばん長い時間）
    },
  },

  // コースのブロックの画像（どれも 256×256 で、1枚が盤面の1マス分）
  blocks: {
    // 障害物の色のブロック（色の名前 → 画像）
    color: {
      red: 'assets/images/blocks/color/block-red.png',
      green: 'assets/images/blocks/color/block-green.png',
      blue: 'assets/images/blocks/color/block-blue.png',
      orange: 'assets/images/blocks/color/block-orange.png',
      purple: 'assets/images/blocks/color/block-purple.png',
      yellow: 'assets/images/blocks/color/block-yellow.png',
      pink: 'assets/images/blocks/color/block-pink.png',
      cyan: 'assets/images/blocks/color/block-cyan.png',
      magenta: 'assets/images/blocks/color/block-magenta.png',
    },
    // 盤面のすべてのマスに敷き詰める灰色の床（1マスごとに、この中から選ぶ）
    floor: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `assets/images/blocks/gray/floor-${n}.png`),
    floorSeed: 7331, // 床の並びを決める乱数の種（ホールの番号と組み合わせる。同じホールなら、やり直しても同じ並び）
    // 障害物の形 → 色。1つの障害物は1つの色だけで作り、同じ形なら、どのホールでも同じ色にする
    // 形の名前：single（1マス）、horizontal（横に長い棒）、vertical（縦に長い棒）、square2（2×2）、L（L字）、T（T字）
    // それ以外の形は others（「横のマス数x縦のマス数」→ 色）。others にない形は otherColors から形ごとに決まった色を選ぶ
    shapeColors: {
      single: 'yellow',
      horizontal: 'red',
      vertical: 'blue',
      square2: 'orange',
      L: 'green',
      T: 'purple',
      others: { '4x2': 'pink', '2x3': 'cyan', '3x2': 'magenta' },
      otherColors: ['pink', 'cyan', 'magenta'],
    },
  },

  // ビットマップフォント（BMFont のテキスト形式。同じフォルダの timeguesser.png と1組。フォント名は "TimeGuesser"）
  fonts: {
    bitmap: 'assets/fonts/timeguesser.fnt',
  },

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

  // スタート画面（js/startScreen.js）の画像と、壁が割れてロゴとボタンが出るまでの動き。時間はミリ秒
  // 揺れの強さは px。開く3回の距離は、画面の高さに対する割合（上半分と下半分、それぞれの動いた合計）
  startScreen: {
    wall: 'assets/images/start/wall.jpg', // 石のブロックの壁
    // 時計が開いてロゴが現れる演出の画像（3枚とも 632×632、背景透明、時計の中心は画像の中心。重ねるとぴったり合う）
    clock: {
      open: 'assets/images/logo/clock-open.png', // ロゴ「TIME GUESSER」が見えている時計（いちばん下）
      top: 'assets/images/logo/clock-closed-top.png', // 閉じた時計の上半分
      bottom: 'assets/images/logo/clock-closed-bottom.png', // 閉じた時計の下半分
    },
    // 1. 壁（wallMs）：少し間をおいて「ガン」と揺れ、真ん中に横のひびが入る
    wallMs: 600,
    crackAtMs: 300, // ひびが入る時刻
    crackGrowMs: 140, // ひびが真ん中から左右の端まで走る時間
    impactShake: { px: 18, ms: 340 }, // ひびが入るときの強い揺れ
    // 2. 壁が割れて開く（openDelayMs + 3回の動きと止まり）：「ガ、ガ、ガ」と3回に分けて開く
    openDelayMs: 120, // 開き始めるまでの間
    openStepMs: [150, 150, 380], // 1回ずつの動く時間（3回目は一気に画面の外まで）
    openPauseMs: [200, 200], // 1回目と2回目のあとに止まっている時間
    openSteps: [0.06, 0.14, 0.62], // 1回目、2回目、3回目で開いた位置（3回目は画面の外）
    stepShake: { px: 6, ms: 180 }, // 1回開くたびの小さな揺れ
    // 3. 時計が開いてロゴが現れる（時間、角度、距離、揺れの強さは theme.js の startScreen.clock）
    // 4. START ボタン：フェードインして、まわりに柔らかい光が広がる
    glowMs: 700, // 光が広がって消えるまで
    // 割れ目の形（長さは画面の px）。スタート画面を開いたときに1回だけ作る
    crack: {
      imageSize: 1024, // wall.jpg の高さ（px）
      joints: [340, 682], // wall.jpg の横の目地（画像の上からの px）。どちらかを画面の真ん中の高さに合わせ、割れ目の主な通り道にする
      jointRun: [50, 170], // 目地に沿って横に進む長さ
      stepHeight: [16, 34], // 縦の目地に沿って、上か下にずれる1段の高さ
      levelRun: [25, 90], // 1段ずれた高さで横に進む長さ
      diagonalRise: [14, 38], // 目地を外れて石を斜めに割るときの、上下のずれ
      diagonalRun: [40, 100], // 斜めに割るときの横の長さ
      detailMin: 3, // 細かい点の間隔の最小（ランダム）
      detailMax: 11, // 細かい点の間隔の最大
      bend: 4, // 区間ごとのゆるやかな曲がりの大きさ（最大）
      jitter: 1.3, // 小さく不規則なガタつきの振れ幅
      kinkChance: 0.06, // 1つの点で急に折れ曲がる確率
      kink: 4.5, // 急な折れの大きさ
      chips: 8, // ふちの欠けの数
      chipWidth: [10, 26], // 欠けの幅（割れ目に沿った長さ）
      chipDepth: [5, 13], // 欠けの深さ
      branches: 7, // 枝分かれする細いひびの本数
      branchLength: [14, 44], // 細いひびの長さ
    },
  },

  // 点数の画面のネオンランプ時計（js/scoreReveal.js）。位置と大きさは、本体の画像の左上を (0, 0) とした画像の px
  // 画像は画面の幅に合わせて縮め、下の位置も同じ倍率で縮む
  nixie: {
    image: 'assets/images/score/nixie-base.png', // 本体の画像（背景が透明、1062×476）
    tubes: [[242, 146], [379, 146], [517, 146], [689, 146], [827, 146]], // 5本の管の数字の中心（百の位 → 小数第2位）
    digitHeight: 125, // 数字の高さ
    point: [600, 215], // 小数点の小さな管の光の中心
    pointRadius: 6, // 小数点の光の芯の半径
    plaque: [531, 331], // 札の文字の中心
    plaqueWidth: 400, // 札の文字が入る幅
    background: 'assets/images/score/score-bg.jpg', // 点数の画面の背景（1344×756。下の部分は木のテーブル）
    clockWidth: 0.62, // 時計の幅（背景の幅に対する割合）
    clockBottom: 0.93, // 時計の画像の下の端（木の台の足）の位置（背景の上から、背景の高さに対する割合）
    bulbs: [[133, 165], [929, 165]], // 左右の小さな電球の光の中心（本体の画像の px）
    // 点数の画面に切り替わるときの演出（背景が降ってくる → 時計が置かれる → 電球と管が左から灯る → ルーレット）
    intro: {
      fallMs: 600, // 背景が上から落ちてきて、下に着くまでの時間（ミリ秒）。落ちる高さは画面の高さ分
      fallPower: 3, // 落ち方の加速（大きいほど、最初はゆっくりで最後に一気に速くなる）
      landShake: { px: 18, ms: 380 }, // 背景が着地した瞬間の、画面全体の揺れの幅（px）と収まるまでの時間
      bouncePx: 14, // 着地のあと、上に跳ね返る大きさ（px）
      bounceMs: 260, // 跳ね返って落ち着くまでの時間（ミリ秒）
      dustCount: 28, // 着地の瞬間に、画面の下の端から舞い上がるほこりの粒の数
      clockDelayMs: 150, // 背景が着地してから、時計が落ち始めるまで（ミリ秒）
      clockDropMs: 240, // 時計が落ちてきて、テーブルに置かれるまでの時間（ミリ秒）
      clockDropHeight: 0.2, // 時計が落ち始める高さ（時計の高さに対する割合）
      clockShake: { px: 6, ms: 220 }, // 時計が置かれた瞬間の、時計だけの揺れの幅（px）と収まるまでの時間
      lightDelayMs: 60, // 時計が置かれてから、最初の明かりが灯るまで（ミリ秒）
      lightIntervalMs: 50, // 電球と管が左から順に灯る間隔（ミリ秒）
      lightPopMs: 150, // 1つが「ポッ」と灯って落ち着くまでの時間（ミリ秒）。最後の1つが落ち着いたらルーレットを始める
    },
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
  // 濃い緑の背景に「HOLE 3」がポンと出て、「O」がくるっと回り、右から3枚の歯車が出てきて回り、右へ抜ける
  transition: {
    popScaleFrom: 1.5, // 文字が出たときの大きさ（この倍率から縮む）
    popMs: 300, // 縮んでポンと止まるまで
    popOvershoot: 1.4, // 止まる直前に、少し小さくなりすぎる強さ（0 で行きすぎない）
    spinDelayMs: 100, // 文字が止まってから、「O」が回り始めるまで
    spinMs: 400, // 「O」が1回くるっと回る時間（「O」がない文字のときは、この時間だけ待つ）
    gearInMs: 400, // 1枚の歯車が出てきて止まるまでの時間
    gearStaggerMs: 300, // 歯車1、2、3が出始める間隔
    gearInEasePower: 3, // 出てくるときの動き方（ease-out の強さ。大きいほど最初が速く、最後がなめらか）
    gearEmerge: 0.06, // 歯車2と3が、前の歯車の上で左から右へずれて出てくる距離（画面の幅に対する割合）
    showMs: 600, // 3枚が回っている状態を見せる時間（歯車3が止まってから）
    exitStaggerMs: 90, // 歯車3、歯車2、歯車1、背景と文字が、右へ抜け始める間隔
    exitSlideMs: 380, // 1つが右へ抜けるまでの時間
    exitEasePower: 3, // 抜けるときの動き方（ease-in の強さ。大きいほど最初がゆっくりで、途中から一気に速い）
    // 3枚の歯車（歯車1、2、3の順）。それぞれ、左のふちが「)」の向きの弧で、そのふちに歯が右（画面の外側）へ向いて並ぶ帯
    // （中心が文字の側の画面の外にある、大きな輪の内側のふち。歯はその中心から外へ向く）
    // mid：上下の中央での、歯の根元の位置（画面の幅に対する割合。弧はここでいちばん右へふくらむ）
    // edge：画面の上と下の端での、歯の根元の位置（画面の幅に対する割合）。mid と edge を通る円にする
    gears: [
      { mid: 0.66, edge: 0.57 },
      { mid: 0.8, edge: 0.73 },
      { mid: 0.91, edge: 0.86 },
    ],
    toothDepth: 0.045, // 歯の高さ（画面の高さに対する割合）
    toothPitch: 0.1, // 歯と歯の間隔（画面の高さに対する割合。歯の幅はその半分）
    toothSpeed: 0.12, // 歯が動く速さ（画面の高さに対する割合 / 秒）。3枚とも同じにして、かみ合って見えるようにする
    directions: [1, -1, 1], // 回る向き（1：時計回り、-1：反時計回り）。となりどうしを逆にして、かみ合って見えるようにする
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
