// Kampung Cup — boot, fixed-step loop, screenshot staging.
// Serve with any static server, e.g. `python3 -m http.server 8080
// --directory game`, then open http://localhost:8080 in desktop Chrome.
// Screenshot scenes: game/index.html?shot=start|play|goal|end&seed=1
import { W, H, STEP } from './config.js';
import { makeRng } from './rng.js';
import { Sfx } from './audio.js';
import { attachInput, endFrame, pressed } from './input.js';
import { newGame, initGame, stepGame } from './modes.js';
import { drawWorld } from './render.js';
import { drawScoreboard, drawBanner, drawMenu, drawCountdown, drawFulltime, drawSetPiece, drawPaused } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot') || '';
const seed = parseInt(params.get('seed') || '1', 10) || 1;

const S = newGame(seed);
const rng = makeRng(seed);
const sfx = new Sfx();
initGame(S, rng, sfx);
attachInput(canvas);

function render() {
  ctx.clearRect(0, 0, W, H);
  drawWorld(ctx, S);
  if (S.screen !== 'menu') drawScoreboard(ctx, S);
  if (S.screen === 'menu') drawMenu(ctx, S);
  if (S.screen === 'countdown') drawCountdown(ctx, S);
  if (S.screen === 'goal' || S.banner) drawBanner(ctx, S);
  if (S.screen === 'fulltime') drawFulltime(ctx, S);
  if (S.setpiece && S.screen === 'play') drawSetPiece(ctx, S);
  if (S.paused) drawPaused(ctx);
}

if (shotName) {
  // Stage synchronously so the first frame is already the shot.
  stageShot(S, shotName, seed);
  render();
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 5) {
    if (!shotName) stepGame(S, STEP);
    acc -= STEP; n++;
  }
  if (!shotName) render();
  endFrame();
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', () => sfx.unlock());
window.addEventListener('mousedown', () => sfx.unlock());
requestAnimationFrame(frame);
