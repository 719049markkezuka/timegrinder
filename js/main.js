import { CONFIG } from './config.js';

// PixiJS アプリを画面いっぱいに作る
const app = new PIXI.Application();
await app.init({
  background: CONFIG.backgroundColor,
  resizeTo: window,
  antialias: true,
});
document.body.appendChild(app.canvas);

// 中央にボールを1つ描く
const ball = new PIXI.Graphics()
  .circle(0, 0, CONFIG.ball.radius)
  .fill(CONFIG.ball.color);
app.stage.addChild(ball);

// 画面サイズが変わっても中央に置く
function centerBall() {
  ball.position.set(app.screen.width / 2, app.screen.height / 2);
}
centerBall();
app.renderer.on('resize', centerBall);
