// 見た目のテーマ：紺の背景、角の丸い盤面、つやのある立体のブロック
// 色、角の丸さ、つやの強さ、文字の書体と大きさ、配置の大きさをここにまとめる
// コースの大きさ、速さ、時間などのゲームの値は config.js
export const THEME = {
  // 画面の下地の色（ゲーム画面、遊び方の画面、ボール選択の画面の背景は、config.js の gameBackground の画像）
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

  // ブロックの画像（js/course.js）：灰色の床を奥に、色のブロックを手前に見せる
  blockImage: {
    floorTint: 0xb3b3b3, // 灰色の床に掛けて暗くする色（明るさ約70%）
    shadowColor: 0x000000, // 色のブロックの下の、右下にずらした濃い影
    shadowAlpha: 0.7,
    shadowOffset: 0.12, // 影のずれ（1マスの大きさに対する割合）
    shadowBlur: 4, // 影のふちのぼかし
    edgeLight: 0xffffff, // 障害物全体のふちの、上と左の明るい細い線
    edgeLightAlpha: 0.55,
    edgeDark: 0x000000, // 下と右の暗い細い線
    edgeDarkAlpha: 0.6,
    edgeWidth: 2.5, // 線の太さ（px）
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
    heightPx: 92, // 上の帯の高さの最小（px）。看板が下に出るときは、看板の下の端に合わせて広げる
    margin: 18, // 画面の端からのすき間（px）
    gap: 6, // 看板の下の端と、コースの盤面のすき間（px）
  },

  // 上部の平均点の看板（config.js の ui.averageSign の画像）
  // 鎖の上の端（画像の上の端の、左右の中央）を中心に、ゆっくり小さく左右に揺れる
  averageSign: {
    height: 140, // 画像全体の高さ（px）。縦横比を保って縮める
    hide: 0.18, // 画面の上の外に出す部分（画像の高さに対する割合）。鎖の上の端が画面の外に出て、上から吊られているように見せる
    numberX: 0.5, // 平均点の数字の中心（画像の幅に対する割合）
    numberY: 0.72, // 平均点の数字の中心（画像の高さに対する割合）。「AVERAGE SCORE」の下の木の部分
    numberMaxW: 0.7, // 数字の幅の上限（画像の幅に対する割合）。木の部分からはみ出さないように
    numberMaxH: 0.3, // 数字の高さの上限（画像の高さに対する割合）
    numberShadow: { color: 0x000000, alpha: 0.75, blur: 3, distance: 2, angle: Math.PI / 3 }, // 数字の黒い影
    swingDeg: 2, // いつもの揺れの角度（度）
    swingPeriodMs: 3000, // いつもの揺れの周期（ミリ秒）
    bumpDeg: 7, // 平均点が更新されたときの、大きな揺れの角度（度）
    bumpMs: 1400, // 大きな揺れが収まるまでの時間（ミリ秒）
    bumpSwings: 2, // 大きな揺れの間に、何回往復するか
  },

  // 盤面の下の帯（入力、答え合わせ、結果）
  // 枠は config.js の ui.panel の画像（NineSliceSprite）。画像全体を帯の高さに合わせて縮小してから、横幅を合わせる
  band: {
    radius: 14, // 遊び方の画面で、Enter を押したときに帯を光らせる形の角の丸さ
    heightPx: 200, // 帯の高さ（px）。枠の飾りの内側に、予想・実際・差の数字と2本のバーが収まる高さ
    cursorBlinkMs: 500, // 入力のカーソルが点いている（消えている）時間（ミリ秒）
    cursorWidth: 4, // 入力のカーソルの太さ（px）
    cursorColor: 0xf3d48a,
    gap: 14, // 文字のまとまりの間のすき間（px）。ラベルと数字の間はこの半分
  },

  // 答え合わせのバー
  bars: {
    track: 0x0f1a14, // バーの画像の管の、まだ伸びていない部分の暗い溝
    trackAlpha: 0.55,
    gap: 6, // バーとバーのすき間（px）
    nameWidth: 92, // 左のラベルの幅（px）
    valueWidth: 130, // 右の秒数の幅（px）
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
      plaqueTint: 0x5a3a1c, // 札の文字：ビットマップフォントの色に掛けて濃い茶色にし、真ちゅうの札に刻んだように見せる
    },
    backdrop: 0x000000, // 背景の画像の上に重ねて、ほんの少し暗くする色
    backdropAlpha: 0.2,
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

  // ホールが切り替わるときの演出（js/transition.js）：濃い緑の背景、3枚の緑の歯車、歯車のビットマップフォントの文字
  transition: {
    background: 0x1e3a2b, // 背景：いちばん濃い緑
    gearColors: [0x548a69, 0x3d6e54, 0x2b5240], // 歯車1（明るめの緑）、歯車2（中くらいの緑）、歯車3（濃い緑）
    textSize: 160, // 「HOLE 3」の文字の大きさ（px。フォントを変える前と同じ：ロゴの文字 128px × 1.25）
    textX: 0.07, // 文字の左の端の位置（画面の幅に対する割合）
    textGap: 0.03, // 文字と歯車1のすき間の最小（画面の幅に対する割合）。収まらないときは文字を縮める
  },

  // スタート画面（js/startScreen.js）：壁が割れて、画像のロゴと画像の START ボタンが出る
  startScreen: {
    background: { top: 0x1c3029, bottom: 0x0d1714 }, // 壁が開いたあとの背景（暗い緑の、ごく弱い縦のグラデーション）
    logoHeight: 0.6, // 時計（ロゴ）の高さ（画面の高さに対する割合）
    logoMaxWidth: 0.8, // 時計（ロゴ）の幅の上限（画面の幅に対する割合）
    logoY: 0.4, // 時計（ロゴ）の中心の高さ（画面の高さに対する割合）
    // 時計が開いてロゴが現れる演出（js/startScreen.js）。時間はミリ秒、角度は度。全体で約3秒
    clock: {
      // 1. 閉じている：閉じた時計が画面の中央にフェードインする
      fadeInMs: 600,
      // 2. ガチャン、ガチャン：閉じた時計が、歯車の歯がかみ合うように時計回りに2回カクッと回る
      clickCount: 2,
      clickMs: 500, // 1回あたりの時間（回って、止まって、少し戻って、次まで待つ）
      clickTurnMs: 110, // 素早く回る時間
      clickBackMs: 140, // 止まってから少し戻る時間
      clickDeg: 8, // 1回に回る角度
      clickBackDeg: 1.5, // 止まったあと戻る角度
      clickShake: { px: 10, ms: 220 }, // 止まる瞬間ごとの、時計全体の強い揺れ
      // 3. ガガガ：上半分は時計回り、下半分は反時計回りに、小刻みにカクカク回りながら上下に離れ、フェードアウトする
      openMs: 1200,
      openDeg: 30, // 回る角度
      openDistance: 0.4, // 上下の半分が離れる距離（時計の高さに対する割合。上と下で合わせて）
      openSteps: 12, // カクカクの回数
      openStepMove: 0.35, // 1回のカクッのうち、動いている時間の割合（残りは止まっている）
      openFadeFrom: 0.25, // 離れはじめてから、この割合だけ進んだところからフェードアウトする
      openTremblePx: 3, // 回っている間の、全体の細かい震え（px）
      // 4. ガチャン：上下の半分が消えきった瞬間に、ロゴの時計が少し大きくなって戻り、一瞬強く揺れる
      landMs: 300,
      landScale: 1.08, // いちばん大きくなるときの倍率
      landShake: { px: 14, ms: 300 },
      // 真鍮色の光が、ロゴの上を左から右へ一度だけ走る
      sweepMs: 650,
      sweepColor: 0xf3d48a,
      sweepAlpha: 0.75,
      sweepWidth: 0.16, // 光の帯の幅（時計の幅に対する割合）
      sweepBlur: 10,
      // 5. 開き終わったら：ロゴがゆっくり上下にふわふわ動き、その下に START ボタンがフェードインする
      floatPx: 6, // ふわふわ上下に動く幅（px）
      floatPeriodMs: 3200, // ふわふわの1往復の時間
      buttonFadeMs: 600, // START ボタンのフェードイン
    },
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
    glowColor: 0xf3d48a, // ボタンのまわりの柔らかい光
    glowBlur: 18,
    glowAlpha: 0.75,
  },

  // ボタンの動き（画像のボタン START と NEXT、ブロックと同じ質感の TITLE）
  button: {
    back: { width: 200, height: 54, color: 'blue' }, // スコアカードの TITLE
    hoverBright: 0.16, // 画像のボタンにマウスを乗せたときの明るさ（同じ画像を加算合成で重ねる濃さ）
    radius: 22, // 角の丸さ（px）
    outline: 0x22285e, // 縁取り
    outlineWidth: 5,
    depth: 0x121638, // 下の厚みの影
    depthPx: 9, // 厚みの影の高さ（px）
    gloss: 0.42, // 上側のつや（ブロックの light の色）の範囲
    shade: 0.26, // 下側の影（ブロックの dark の色）の範囲
    hoverScale: 1.07, // マウスを乗せたときの大きさ
    pressPx: 6, // 押したときに沈む深さ（px）
    easeMs: 70, // 大きさや沈み方が目標に近づく速さ（ミリ秒。小さいほど速い）
  },

  // 遊び方の画面（js/howToPlay.js）
  howToPlay: {
    heading: 'HOW TO PLAY', // 見出し（ビットマップフォントの大見出し）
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
    dotOffAlpha: 0.55, // ほかの印の数字の濃さ
    dotOutline: 0x22285e,
    dotOutlineWidth: 4,
    dotLine: 0x56679e, // 印をつなぐ線
    captionGap: 22, // 印と説明文、説明文とボタンのすき間（px）
    captions: ['Watch the course and the ball\'s speed', 'Guess the time and type it in', 'The closer you are, the higher your score (out of 100)'],
    margin: 18, // 画面の上と下のすき間（px）
    gap: 14, // 部品どうしのすき間（px）
  },

  // ボール選択の画面（js/ballSelect.js）
  ballSelect: {
    heading: 'CHOOSE YOUR BALL', // 見出し（ビットマップフォントの大見出し）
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
    nameGap: 26, // ボールと名前のすき間（px）
    nameDim: 0xb0b0b0, // 選んでいないボールの名前を暗くする色（ビットマップフォントの色に掛ける）
    margin: 18, // 画面の上と下のすき間（px）
  },

  // 速さの見本の盤面
  // 枠は config.js の ui.gauge の画像。目盛りは画像に印刷されたもの（飾り）
  sample: {
    gaugeHeight: 100, // 枠の画像の高さ（px）
  },

  // 盤面どうしのすき間（px）
  // side：盤面と上部の表示の、画面の左右の端からのすき間（画面の幅に対する割合）。背景の四隅の時計と額縁の線が隠れすぎないように
  layout: { gap: 12, bottom: 12, side: 0.05 },

  // 文字（js/gloss.js の typeText、setType）
  // 4つの大きさは、画面の高さが baseHeight（1080px）のときの値。実際の画面の高さに合わせて比率で縮める
  // 文字が長くて幅に収まらないときは、max から min までの間で小さくする
  type: {
    baseHeight: 1080,
    display: { min: 64, max: 90 }, // 特大：9ホールのまとめの平均点
    heading: { min: 44, max: 56 }, // 大見出し：HOW TO PLAY、CHOOSE YOUR BALL、切り替えの HOLE 3 と RESULT、スコアカードの見出し
    subheading: { min: 32, max: 40 }, // 中見出し：上のホール番号と平均点、入力の数字、ボールの名前、予想・実際・差の数字、札の文字、表の数字、ボタンの文字
    label: { min: 22, max: 26 }, // 最小ラベル：GUESS などのラベル、キー操作の案内、遊び方の説明文、目盛りの数字
    // 大きさの段階ごとのフォントの使い分け：'bitmap'（歯車のビットマップフォント）か 'web'（Cormorant Garamond）
    // 歯車のビットマップフォントは、メインの大きい文字（特大と大見出し）だけに使う
    fontFor: { display: 'bitmap', heading: 'bitmap', subheading: 'web', label: 'web' },
    // 歯車のビットマップフォント（config.js の fonts.bitmap）。大文字にして出す
    bitmapFont: 'TimeGuesser',
    bitmapGlyphTop: 0.03, // 1行の高さに対する、文字の上の端の位置（縦の真ん中をそろえるため）
    bitmapGlyphBottom: 0.78, // 文字の下の端の位置
    // それ以外の文字：Web フォント（index.html で読み込む Cormorant Garamond の Bold）
    // 真ちゅうの色（上が明るい金、下が少し暗い金の縦のグラデーション）に、濃い茶色の縁取り
    // 見出しやラベルは大文字、説明文は普通の文の書き方（文の頭だけ大文字）で書く
    labelFont: '"Cormorant Garamond", Georgia, serif',
    labelWeight: '700',
    labelTop: 0xe8c877, // グラデーションの上の色（明るい金）
    labelBottom: 0xa67c2e, // グラデーションの下の色（少し暗い金）
    labelOutline: 0x2a1a0a, // 縁取りの濃い茶色
    labelOutlineWidth: 4,
  },

  // 9ホールのまとめの画面（js/resultScreen.js）：上からランプ時計の平均点、称号の名前、称号の懐中時計
  result: {
    dim: 0x000000, // 背景の画像の上に重ねて暗くする色
    dimAlpha: 0.35,
    margin: 0.035, // 画面の上と下のすき間（画面の高さに対する割合）
    gap: 0.018, // ランプ時計と称号の名前のすき間（画面の高さに対する割合）
    titleMargin: 24, // TITLE ボタンと画面の右下の端のすき間（px）
    // 1. ランプ時計：真鍮の枠（上の中央が少し丸く盛り上がる）に、縦長の窓を5つ（百の位〜小数第2位）。3つ目と4つ目の間に小数点
    lamp: {
      height: 0.2, // 枠全体の高さ（画面の高さに対する割合）
      maxWidth: 0.6, // 枠全体の幅の上限（画面の幅に対する割合）
      windowW: 0.62, // 窓の幅（窓の高さに対する割合。以下も窓の高さに対する割合）
      windowGap: 0.16, // 窓どうしのすき間
      pointGap: 0.34, // 3つ目と4つ目の窓のすき間（小数点が入る）
      pad: 0.22, // 枠のふちの太さ
      bump: 0.3, // 上の中央の盛り上がりの高さ
      bumpWidth: 0.3, // 盛り上がりの幅（枠の幅に対する割合）
      radius: 0.14, // 枠の角の丸さ
      windowRadius: 0.1, // 窓の角の丸さ
      brass: 0xb08a3e, // 枠の真鍮の色
      brassLight: 0xe8c877, // 枠の上側のつや、ふちの明るい線
      brassDark: 0x5c4520, // 枠のふちの暗い線
      window: 0x120a05, // 暗い窓の色
      windowRim: 0x3a2a14, // 窓のふち
      digitH: 0.62, // 数字の高さ（窓の高さに対する割合）
      coreColor: 0xffc46b, // 数字の芯（明るい黄色がかったオレンジ）
      coreWidth: 0.045, // 芯の線の太さ（窓の高さに対する割合）
      glowColor: 0xff6a12, // 数字のまわりの、ぼんやりした光のにじみ
      glowWidth: 0.13, // にじみの線の太さ（窓の高さに対する割合。これをぼかす）
      glowBlur: 8,
      glowAlpha: 0.95,
      windowGlowAlpha: 0.22, // 灯った窓の内側の、ほんのりしたオレンジの光
      flashLevel: 1.9, // 止まった瞬間に、パッと明るくなる倍率
      flashMs: 280, // パッと明るくなってから落ち着くまで（ミリ秒）
      darkMs: 400, // 窓が暗い状態で見せる時間（ミリ秒）
      spinDigitsPerSec: 22, // 回っている速さ（1秒に何個の数字が通り過ぎるか）
      stopIntervalMs: 350, // 1桁が止まるまでの間（ミリ秒）
      popScale: 1.25, // 止まる瞬間に、桁が大きくなる倍率
      popMs: 220,
      spinLevel: 0.75, // 回っている間の光の強さ
    },
    // 2. 称号の名前：「RANK :」の文字のあとに、称号の札の画像
    rank: {
      height: 0.075, // 段の高さ（画面の高さに対する割合）。札の高さはこれに合わせる
      gap: 16, // 文字と札のすき間（px）
      delayMs: 250, // 数字がすべて止まってから出るまで（ミリ秒）
      popFrom: 1.7, // 出たときの大きさ（この倍率から縮む）
      popMs: 320,
      popOvershoot: 1.4, // 止まる直前に、少し小さくなりすぎる強さ
    },
    // 3. 称号の懐中時計：鎖の上の端を「RANK」の段のすぐ下に吊る
    watch: {
      chainGap: 4, // 「RANK」の段と鎖の上の端のすき間（px）
      delayMs: 150, // 称号の名前が出てから、下りてくるまで（ミリ秒）
      dropMs: 650, // 上から下りてくる時間（ミリ秒）
      dropFrom: 0.5, // 下りてくる距離（画面の高さに対する割合）
      swingDeg: 14, // 揺れ始めの角度（度）
      swingPeriodMs: 1500, // 1往復の時間（ミリ秒）
      swingDecayMs: 900, // 揺れが小さくなる速さ（ミリ秒。小さいほど早く止まる）
      swingMs: 3200, // 揺れ始めてから止まるまで（ミリ秒）
      shineMs: 600, // 止まった瞬間に、光がキラッと走る時間（ミリ秒）
      shineColor: 0xffffff,
      shineAlpha: 0.7,
      shineWidth: 0.25, // 光の帯の幅（時計の幅に対する割合）
      shineBlur: 10,
      sparkleMs: 2600, // BLACK DIAMOND と DIAMOND のとき、まわりに光の粒を散らす時間（ミリ秒）
      sparkleCount: 28, // 光の粒の数
      sparkleColor: 0xffffff,
      sparkleSize: [3, 8], // 光の粒の大きさ（px）
      sparkleSpread: 0.75, // 粒を散らす範囲（時計の大きさに対する割合）
      sparkleTwinkleMs: 700, // 1粒がまたたく周期（ミリ秒）
    },
  },
};
