// 見た目のテーマ：紺の背景、角の丸い盤面、つやのある立体のブロック
// 色、角の丸さ、つやの強さ、文字の書体と大きさ、配置の大きさをここにまとめる
// コースの大きさ、速さ、時間などのゲームの値は config.js
export const THEME = {
  // 背景：ごく弱い縦のグラデーション
  background: { top: 0x46568e, bottom: 0x3a4a80 },

  // 盤面（コースと速さの見本）
  board: {
    fill: 0x1f2a55, // 盤面の色
    rim: 0x56679e, // ふちの色
    rimWidth: 4, // ふちの太さ（px）
    radius: 18, // 角の丸さ（px）
    padding: 8, // ふちからコースまでのすき間（px）
    grid: 0x2e3a6e, // マス目の線の色
    gridWidth: 1.5, // マス目の線の太さ（px）
    shadow: 0x141b3a, // 盤面の下の影
    shadowOffset: 5, // 影のずれ（px）
  },

  // ブロック：face（面）、light（上と左のふち）、dark（下と右のふち）
  blocks: {
    cyan: { face: 0x3ec4ea, light: 0x9beafb, dark: 0x1e8db6 },
    blue: { face: 0x4e72e2, light: 0x93abff, dark: 0x2c48ae },
    red: { face: 0xe0403e, light: 0xff8577, dark: 0xa42329 },
    yellow: { face: 0xf2b731, light: 0xffdc7e, dark: 0xbf8418 },
    green: { face: 0x4cc95c, light: 0x97ec97, dark: 0x2a9140 }, // スタート
  },
  block: {
    gap: 2, // ブロックどうしのすき間（px）
    radius: 4, // 角の丸さ（px）
    bevel: 0.13, // ふちの太さ（ブロックの大きさに対する割合）
    gloss: 0.28, // 面の上半分のつやの強さ（白の不透明度）
  },

  // ゴール：黄色の輪。ゆっくり光る
  goal: {
    ringWidth: 0.3, // 輪の太さ（ゴールの半径に対する割合）。外側の大きさは変えず、内側へ太くする（チェッカー模様の2列が見えるように）
    // 白と黒のチェッカー模様：円周に沿って segments 個の区画に分け、太さ方向にも rows 列に分けて、列ごとに白黒をずらす
    segments: 16, // 円周の区画の数（偶数にすると、つなぎ目でも白黒が交互になる）
    rows: 2, // 太さ方向の列の数
    checkerLight: 0xffffff, // 白
    checkerDark: 0x1b1e2c, // 黒
    edge: 0x10142e, // 外側と内側のふちの、細い濃い縁取り
    edgeWidth: 1.5, // 縁取りの太さ（px）
    shadow: 0x10142e, // 輪の下の影（少し右下にずらす）
    glow: 0xffe98a,
    glowAlpha: { min: 0.12, max: 0.4 }, // 光の強さ（チェッカー模様がはっきり見えるように控えめに）
    glowBlur: 14, // 光のにじみ（BlurFilter の強さ）
    periodMs: 1800, // 光が強くなって弱くなるまでの時間（ミリ秒）
  },

  // スタート：緑の輪（ブロックと同じつやのある質感）。障害物ではないので当たり判定はない
  start: {
    radius: 44, // 輪の半径（コースの単位。ゴールの輪と同じくらい）
    ringWidth: 0.3, // 輪の太さ（半径に対する割合。ゴールと同じ）
    color: 'green', // blocks の名前（face、light、dark を使う）
    flashColor: 0xffffff, // 発射の瞬間に光る色
    flashAlpha: 0.9, // 光のいちばん強いとき
    flashMs: 280, // 光って広がり、元に戻るまでの時間（ミリ秒）
    flashScale: 1.25, // いちばん広がったときの大きさ
  },

  // ボール：つやのある白い丸と、上の小さな光の点
  ball: {
    face: 0xffffff,
    shade: 0xc9d2ee, // 下側の影
    outline: 0x9aa6d4,
    highlight: 0xffffff,
  },

  // 発射の向きの矢印：車のウインカーのように、点いたり消えたりする「〉」
  arrow: {
    color: 0xffffff,
    count: 3, // 「〉」の数
    size: 11, // 「〉」の大きさ（px）
    spacing: 16, // 「〉」の間隔（px）
    gap: 14, // ボールの縁から最初の「〉」までのすき間（px）
    width: 4, // 線の太さ（px）
    onMs: 450, // 点いている時間（ミリ秒）
    offMs: 350, // 消えている時間（ミリ秒）
    stepMs: 90, // 点くときに、手前から1つずつ点いていく間隔（ミリ秒）
  },

  // 画面上部
  top: {
    heightPx: 76, // 上の帯の高さ（px）
    margin: 18, // 画面の端からのすき間（px）
    holeColor: 0xf4cb5a, // 「HOLE 3」の色
    badge: { fill: 0xc15cdb, rim: 0x8a4fd0, rimWidth: 4, radius: 22, width: 150, height: 56, gloss: 0.22 },
  },

  // 盤面の下の帯（入力、答え合わせ、結果）
  band: {
    fill: 0x6676b0,
    alpha: 0.55,
    rim: 0x8c9ad0,
    rimAlpha: 0.7,
    radius: 14,
    heightPx: 150,
    textColor: 0xffffff,
    outline: 0x2f5bdb, // 文字の縁取り
    outlineWidth: 6,
    accent: 0xffe53b, // 点数の数字
    cursorBlinkMs: 500, // 入力のカーソルが点いている（消えている）時間（ミリ秒）
  },

  // 答え合わせのバー
  bars: {
    predicted: { face: 0x3ec4ea, light: 0x9beafb, dark: 0x1e8db6 }, // 予想：水色
    actual: { face: 0xe0403e, light: 0xff8577, dark: 0xa42329 }, // 実際：赤
    track: 0x1f2a55, // バーの溝
    height: 20, // バーの太さ（px）
    gap: 6, // バーとバーのすき間（px）
    radius: 10, // 角の丸さ（px）
    nameWidth: 64, // 左のラベルの幅（px）
    valueWidth: 110, // 右の秒数の幅（px）
    tick: 0x8c9ad0, // 時間の目盛りの色
  },

  // 点数の演出（js/scoreReveal.js）：スロットマシンのように回って、下の桁から止まる
  reveal: {
    // ネオンランプ時計の数字の光（js/scoreReveal.js）
    nixie: {
      coreColor: 0xffc46b, // 数字の芯（明るい黄色がかったオレンジ）
      coreWidth: 4.5, // 芯の線の太さ（画像の px）
      coreAlpha: 1,
      glowColor: 0xff6a12, // 外側の光のにじみ（オレンジ）
      glowWidth: 13, // にじみの線の太さ（画像の px。これをぼかす）
      glowBlur: 9, // にじみのぼかしの強さ
      glowAlpha: 0.95,
      reflectColor: 0xff7a26, // 管の内側の、ほんのりした光の反射
      reflectWidth: 0.42, // 反射の横の半径（数字の高さに対する割合）
      reflectHeight: 0.62, // 反射の縦の半径
      reflectBlur: 24,
      reflectAlpha: 0.28,
      flickerMin: 0.45, // 回っている間のちらつき：光の強さの下限（上限は 1）
      flickerStepMs: 45, // ちらつきの強さを変える間隔（ミリ秒）
      maxWidth: 0.96, // 時計の幅の上限（画面の幅に対する割合。縦長の画面で時計がはみ出さないように）
      shadowColor: 0x000000, // 時計の足の下の、テーブルに落ちる影
      shadowAlpha: 0.55,
      shadowWidth: 0.94, // 影の横の長さ（時計の幅に対する割合）
      shadowHeight: 0.05, // 影の縦の厚さ（時計の高さに対する割合）
      shadowBlur: 12, // 影のぼかしの強さ
      shadowFar: 0.3, // 時計が落ちてくる間の影の濃さ（置かれたときの濃さに対する割合。置かれた瞬間にはっきりする）
      bulbGlowColor: 0xff8a2a, // 左右の小さな電球が灯ったときの光
      bulbGlowRadius: 26, // 電球の光の半径（本体の画像の px）
      bulbGlowBlur: 14,
      bulbGlowAlpha: 0.7,
      lightOvershoot: 1.7, // 「ポッ」と灯る瞬間に、ふつうより明るくなる倍率
      dustColors: [0xcbb89a, 0x9c8a70, 0xe6d8bd], // 着地で舞い上がるほこりの色
      dustSize: [1.5, 4], // ほこりの粒の半径（px）
      dustLifeMs: [600, 1100], // ほこりが消えるまでの時間（ミリ秒）
      dustSpeed: [120, 340], // 舞い上がる速さ（px/秒）
      dustSpread: 70, // 横に散る速さ（px/秒）
      dustGravity: 240, // ほこりが落ちる重さ（px/秒²）
      dustAlpha: 0.8,
      plaqueFont: 'Georgia, "Times New Roman", serif', // 札の文字（セリフ体）
      plaqueSize: 34, // 札の文字の大きさ（画像の px）
      plaqueWeight: 'bold',
      plaqueSpacing: 1,
      plaqueColor: 0x3a2410, // 刻まれた文字の濃い茶色
      plaqueLight: 0xf3dfa4, // 刻んだ溝の下側の明るいふち
      plaqueLightAlpha: 0.55,
      plaqueLightOffset: 1.5, // 明るいふちのずれ（画像の px）
    },
    backdrop: 0x000000, // 背景の画像の上に重ねて、ほんの少し暗くする色
    backdropAlpha: 0.2,
    caption: 0xc9d3f5, // 上の「HOLE 3 の点数」の色
    captionSize: 26,
    spinDigitsPerSec: 22, // 回っている速さ（1秒に何個の数字が通り過ぎるか）
    stopIntervalMs: 350, // 1桁が止まるまでの間（ミリ秒）
    popScale: 1.3, // 止まる瞬間に、桁が大きくなる倍率
    popMs: 220, // 大きくなって元に戻るまでの時間（ミリ秒）
    shakeIdlePx: 2.5, // 回っている間の小刻みな震えの幅（px）
    shakeHitPx: 12, // 1桁が止まった瞬間の揺れの幅（px）
    shakeHitMs: 180, // 止まった瞬間の揺れが収まるまでの時間（ミリ秒）
    shakeStepMs: 30, // 震えの向きを変える間隔（ミリ秒）
    nextGap: 36, // 点数と NEXT ボタンのすき間（px）
    nextAppearMs: 380, // NEXT ボタンが下からふわっと現れるまでの時間（ミリ秒）
    nextRisePx: 40, // 現れるときに、下から浮かび上がる距離（px）
    nextMargin: 10, // NEXT ボタンと画面の下の端のすき間の最小（px）
  },

  // ホールが切り替わるときの演出（js/transition.js）：斜めの青い層と、ロゴと同じ文字
  transition: {
    layerColors: [0x1d3a9a, 0x2c62d8, 0x4d8ff4], // 層の色。奥から、濃い青、青、明るい青
    slantDeg: 20, // 層の辺の傾き（度）
    edgeColor: 0xbfdcff, // 層の進む方向の端の、少し明るい細い線
    edgeWidth: 4, // その線の太さ（px）
    edgeAlpha: 0.85,
    colors: ['cyan', 'yellow', 'red', 'green'], // 文字の色を順に（青い背景に溶けないよう、青は使わない）
    textScale: 1.25, // ロゴの文字の大きさに対する倍率
    maxWidth: 0.86, // 文字の幅の上限（画面の幅に対する割合）
    spaceWidth: 0.32, // 空白の幅（文字の大きさに対する割合）
    tilt: 0.05, // 1文字ずつの傾き（ラジアン）
  },

  // スタート画面（js/startScreen.js）
  title: {
    lines: ['TIME', 'GUESSER'], // ロゴの文字（上の段、下の段）
    size: 128, // ロゴの文字の大きさ（px）
    colors: ['cyan', 'blue', 'red', 'yellow', 'green'], // 1文字ずつ順番に使うブロックの色（blocks の名前）
    outline: 0x22285e, // 太い濃い紺の縁取り
    outlineWidth: 16,
    depth: 0x121638, // 少し下にずらした厚みの影
    depthOffset: 11, // 厚みの影のずれ（px）
    glossPart: 0.4, // つや（ブロックの light の色）を重ねる範囲（上からの割合）
    shadePart: 0.3, // 影（ブロックの dark の色）を重ねる範囲（下からの割合）
    letterGap: -6, // 文字と文字のすき間（px）。マイナスで縁取りを少し重ねる
    lineGap: 6, // 上の段と下の段のすき間（px）
    tiltMax: 0.09, // 1文字ずつの傾きのばらつき（ラジアン）
    liftMax: 9, // 1文字ずつの高さのばらつき（px）
    dropPx: 700, // 落ちてくる高さ（px）
    letterDelayMs: 85, // となりの文字が落ち始めるまでの間（ミリ秒）
    fallMs: 380, // 落ちてくる時間（ミリ秒）
    bounceMs: 420, // 着地してはずむ時間（ミリ秒）
    bouncePx: 26, // はずむ高さ（px）
    squash: 0.14, // 着地の瞬間につぶれる割合
    floatPx: 8, // ふわふわ上下に動く幅（px）
    floatPeriodMs: 2400, // ふわふわの1往復の時間（ミリ秒）
    logoY: 0.4, // ロゴの中心の高さ（画面の高さに対する割合）
    buttonY: 0.78, // ボタンの中心の高さ（画面の高さに対する割合）
  },

  // スタート画面（js/startScreen.js）：壁が割れて、画像のロゴと真ちゅうと濃い緑の START ボタンが出る
  startScreen: {
    background: { top: 0x1c3029, bottom: 0x0d1714 }, // 壁が開いたあとの背景（暗い緑の、ごく弱い縦のグラデーション）
    logoHeight: 0.6, // ロゴの高さ（画面の高さに対する割合）
    logoMaxWidth: 0.8, // ロゴの幅の上限（画面の幅に対する割合）
    logoY: 0.4, // ロゴの中心の高さ（画面の高さに対する割合）
    buttonY: 0.84, // ボタンの中心の高さ（画面の高さに対する割合）
    crackColor: 0x15130f, // ひびの線の色
    crackWidth: 5,
    crackLight: 0xc9c3b2, // ひびの下側の明るいふち
    edgeColor: 0x1b1914, // 割れた壁のふちの細く暗い影の線
    edgeWidth: 3,
    edgeLight: 0xd8d2c2, // その内側（石の側）の細く明るい線（石の厚み）
    edgeLightWidth: 1.4,
    edgeLightAlpha: 0.75,
    edgeLightGap: 0.8, // 暗い線と明るい線のすき間（px）
    branchWidth: 1.6, // 枝分かれした細いひびの太さ
    chipColors: [0x8a8f86, 0x6e746b, 0xa3a69c, 0x5b6157, 0x7c7466], // 石のかけらの色
    chipSize: { min: 4, max: 11 }, // 石のかけらの大きさ（px）
    dustColor: 0xd9d2bf, // 砂ぼこりの色
    dustSize: { min: 2, max: 6 },
    crackChips: 34, // ひびが入るときのかけらの数（砂ぼこりも同じ数）
    stepChips: 18, // 1回開くたびのかけらの数（上下それぞれ。砂ぼこりも同じ数）
    gravity: 1400, // かけらが落ちる強さ（px/秒²）
    ringColor: 0xf5dc9a, // ロゴのまわりの衝撃の輪
    ringWidth: 10,
    ringFrom: 0.45, // 輪の大きさ（ロゴの高さに対する半径の割合）：はじめ
    ringTo: 0.85, // 輪の大きさ：消えるとき
    glowColor: 0xf3d48a, // ボタンのまわりの柔らかい光
    glowBlur: 18,
    glowAlpha: 0.75,
  },

  // ブロックと同じ質感のボタン（START、TITLE）
  button: {
    start: { width: 260, height: 74, textSize: 40, color: 'green' },
    // スタート画面の START：ロゴに合わせて、濃い緑の面に古い真ちゅうの太い縁取り、金色の文字
    brass: {
      width: 280, height: 80, textSize: 42,
      colors: { face: 0x1f4a3e, light: 0x3f7d66, dark: 0x12302a },
      outline: 0xc29a48, outlineWidth: 8,
      depth: 0x5c4520,
      textColor: 0xf3d48a, textOutline: 0x2b1f0b,
    },
    back: { width: 200, height: 54, textSize: 28, color: 'blue' },
    next: { width: 260, height: 74, textSize: 40, color: 'green' }, // 遊び方の画面の NEXT（START と同じ）
    radius: 22, // 角の丸さ（px）
    outline: 0x22285e, // 縁取り
    outlineWidth: 5,
    depth: 0x121638, // 下の厚みの影
    depthPx: 9, // 厚みの影の高さ（px）
    gloss: 0.42, // 上側のつや（ブロックの light の色）の範囲
    shade: 0.26, // 下側の影（ブロックの dark の色）の範囲
    textOutline: 0x22285e, // 文字の縁取り
    textOutlineWidth: 7,
    hoverScale: 1.07, // マウスを乗せたときの大きさ
    pressPx: 6, // 押したときに沈む深さ（px）
    easeMs: 70, // 大きさや沈み方が目標に近づく速さ（ミリ秒。小さいほど速い）
  },

  // 遊び方の画面（js/howToPlay.js）
  howToPlay: {
    heading: 'HOW TO PLAY', // 見出し（ロゴと同じ文字を小さく）
    headingScale: 0.42, // ロゴの文字の大きさに対する倍率
    headingTilt: 0.06, // 1文字ずつの傾き（ラジアン）
    demoScreen: { width: 1100, height: 720 }, // 見本のゲーム画面を作るときの大きさ（px）。これを縮めて出す
    demoMaxWidth: 0.55, // 見本の画面の幅の上限（画面の幅に対する割合）
    demoMaxHeight: 0.5, // 見本の画面の高さの上限（画面の高さに対する割合）
    demoRadius: 18, // 見本の画面の角の丸さ（px）
    demoRim: 0x8c9ad0, // 見本の画面のふち
    demoRimWidth: 4,
    demoShadow: 0x141b3a, // 見本の画面の下の影
    demoShadowOffset: 6,
    flash: 0xffffff, // Enter を押したときに帯を光らせる色
    flashAlpha: 0.6,
    flashMs: 350, // 光が消えるまで（ミリ秒）
    dotRadius: 24, // 1・2・3 の丸い印の半径（px）
    dotGap: 84, // 印の中心どうしの間（px）
    dotOn: 'yellow', // 今の場面の印の色（theme.js の blocks の名前）
    dotOff: 0x2a3566, // ほかの印の色
    dotOffText: 0x7f8cc0,
    dotOutline: 0x22285e,
    dotOutlineWidth: 4,
    dotLine: 0x56679e, // 印をつなぐ線
    captionSize: 44, // 説明文の大きさ（px）
    captionOutlineWidth: 9, // 説明文の縁取りの太さ（px）
    captionGap: 22, // 印と説明文、説明文とボタンのすき間（px）
    captions: ['コースと、ボールの速さを見る', 'ゴールまでの時間を予想して入力', '近いほど高得点（100点満点）'],
    margin: 18, // 画面の上と下のすき間（px）
    gap: 14, // 部品どうしのすき間（px）
  },

  // ボール選択の画面（js/ballSelect.js）
  ballSelect: {
    heading: 'CHOOSE YOUR BALL', // 見出し（ロゴと同じ文字を小さく）
    headingScale: 0.42, // ロゴの文字の大きさに対する倍率
    headingTilt: 0.06, // 1文字ずつの傾き（ラジアン）
    ballSize: 170, // ボールの画像の直径（px）。画面がせまいときは縮める
    ballGap: 44, // ボールどうしのすき間（px）
    maxWidth: 0.92, // 5つのボールの並びの幅の上限（画面の幅に対する割合）
    rowY: 0.47, // ボールの並びの中心の高さ（画面の高さに対する割合）
    hoverScale: 1.14, // マウスを乗せたときの大きさ
    floatPx: 9, // マウスを乗せたときに、ふわふわ上下に動く幅（px）
    floatPeriodMs: 1600, // ふわふわの1往復の時間（ミリ秒）
    easeMs: 90, // 大きさと高さが目標に近づく速さ（ミリ秒。小さいほど速い）
    ring: 0xfff3a6, // 選んだボールのまわりの明るい輪
    ringWidth: 7, // 輪の太さ（px）
    ringGap: 8, // ボールと輪のすき間（px）
    ringGlow: 0xffe98a, // 輪の外側のにじみ
    ringGlowAlpha: 0.35,
    ringGlowWidth: 18,
    nameSize: 30, // 名前の文字の大きさ（px）
    nameGap: 26, // ボールと名前のすき間（px）
    nameColor: 0x9fb0e6, // 選んでいないボールの名前の色
    nameSelected: 0xffffff, // 選んだボールの名前の色
    nameOutline: 0x22285e,
    nameOutlineWidth: 7,
    margin: 18, // 画面の上と下のすき間（px）
  },

  // 速さの見本の盤面
  sample: {
    tick: 0x56679e, // 目盛りの色
    captionColor: 0xc9d3f5,
  },

  // 盤面どうしのすき間（px）
  layout: { gap: 12, bottom: 12 },

  // 文字：太く丸みのある書体（index.html で読み込み、読み込みが終わってから描く）
  font: {
    family: '"M PLUS Rounded 1c", sans-serif',
    weight: '800',
    heavy: '900',
  },
  size: {
    hole: 22, // 左上の「HOLE 3」
    badge: 34, // 平均点
    badgeLabel: 13, // バッジの上の「平均点」
    band: 34, // 帯の大きな文字
    bandSmall: 20, // 帯の小さな文字
    label: 15, // バーのラベル、目盛りの数字、見本の説明
    cardTitle: 30, // スコアカードの見出し
    cardCell: 24, // スコアカードの表
  },

  // スコアカードの盤面
  card: { width: 620, rowHeight: 36, padding: 26 },
};
