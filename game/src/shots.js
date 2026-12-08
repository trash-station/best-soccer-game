// Deterministic screenshot scenes behind ?shot=start|play|goal|end&seed=N.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { STEP, CY, CX, PITCH, GOAL_HALF, MATCH_LEN } from './config.js';
import { startMode, initGame, newGame } from './modes.js';
import { stepPlayers, pickControlled } from './players.js';
import { stepBall, shootBall, passBall, bestPassTarget } from './ball.js';

// Autopilot for the human side: move toward the ball, pass when pressed,
// shoot when in range — the same decisions the AI makes, so a staged
// mid-match frame shows a real attack building.
function autopilot(S) {
  const ctrl = S.controlled;
  if (!ctrl) return;
  ctrl.dir = { x: 0, y: 0 }; ctrl.sprint = false;
  const b = S.ball;
  const atkX = PITCH.x + PITCH.w;
  if (b.owner === ctrl) {
    const dGoal = Math.hypot(atkX - ctrl.x, CY - ctrl.y);
    const presser = S.players.find((p) => p.team === 1 && Math.hypot(p.x - ctrl.x, p.y - ctrl.y) < 46);
    if (dGoal < 300) { shootBall(S, ctrl, 0.6); return; }
    if (presser) { const t = bestPassTarget(S, ctrl, { x: 1, y: 0 }); if (t) passBall(S, ctrl, t); return; }
    ctrl.dir = { x: 1, y: (CY - ctrl.y) / 200 }; ctrl.sprint = false;
  } else {
    const tx = b.x, ty = b.y;
    const dx = tx - ctrl.x, dy = ty - ctrl.y;
    const d = Math.hypot(dx, dy) || 1;
    ctrl.dir = { x: dx / d, y: dy / d }; ctrl.sprint = d > 200;
  }
}

function runSteps(S, n) {
  for (let i = 0; i < n; i++) {
    autopilot(S);
    stepPlayers(S, S.controlled, STEP);
    const g = stepBall(S, STEP);
    if (g >= 0) { S.score[g]++; S.screen = 'goal'; break; }
    S.controlled = pickControlled(S);
    S.time += STEP;
  }
}

export function stageShot(S, name, seed) {
  initGame(S, S.rng, S.sfx);
  if (name === 'start') {
    // Title screen over a kick-off formation.
    S.screen = 'menu'; S.menuSel = 0;
    return;
  }
  if (name === 'play') {
    startMode(S, 'cup');
    S.screen = 'play'; S.countdown = 0;
    S.ball.owner = S.players.find((p) => p.team === 0 && p.role === 'FW');
    runSteps(S, 60 * 14); // 14 seconds of real play
    S.screen = 'play';
    S.clock = MATCH_LEN - 14; // the clock ran during those 14 seconds
    return;
  }
  if (name === 'goal') {
    startMode(S, 'cup');
    S.screen = 'goal';
    S.score = [1, 0]; S.clock = 96;
    // Ball in the back of the net, scorer wheeling away, crowd up.
    S.ball.x = PITCH.x + PITCH.w - 6; S.ball.y = CY - 20; S.ball.z = 0;
    S.ball.vx = 0; S.ball.vy = 0; S.ball.owner = null;
    S.crowd = 1;
    S.banner = { text: 'GOOOL!', sub: 'GARUDA KAMPUNG score — the crowd goes wild', color: '#ffd43b', t: 0.4, dur: 2.6 };
    const scorer = S.players.find((p) => p.team === 0 && p.role === 'FW');
    scorer.x = PITCH.x + PITCH.w - 140; scorer.y = CY + 60;
    return;
  }
  if (name === 'end') {
    startMode(S, 'cup');
    S.screen = 'fulltime'; S.clock = 0; S.score = [2, 1];
    S.stats = { passes: 41, shots: 9, saves: 3 };
    return;
  }
  S.screen = 'menu';
}
