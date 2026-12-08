// Match flow: kick-off, goals, full time — plus the two set-piece modes
// (Penalty Duel and Free-Kick Challenge) that reuse the same ball physics.
import { PITCH, CY, CX, MATCH_LEN, GOAL_HALF, TEAMS } from './config.js';
import { clamp, dist, range } from './rng.js';
import { createTeams, resetPositions, stepPlayers, pickControlled, nearestToBall } from './players.js';
import { stepBall, passBall, shootBall, bestPassTarget } from './ball.js';
import { moveDir, sprinting, passPressed, shootPressed, keys, pressed, mouse } from './input.js';

export function newGame(seed) {
  return {
    screen: 'menu', modeId: 'cup', modeLabel: 'Kampung Cup',
    menuSel: 0, time: 0, clock: MATCH_LEN, score: [0, 0],
    players: [], ball: null, controlled: null,
    banner: null, countdown: 0, crowd: 0.15,
    stats: { passes: 0, shots: 0, saves: 0 },
    setpiece: null, paused: false, aiShoot: null, aiPass: null,
    rng: null, sfx: null, seed,
  };
}

export function initGame(S, rng, sfx) {
  S.rng = rng; S.sfx = sfx;
  S.players = createTeams();
  S.ball = { x: CX, y: CY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, receiver: null, lastTouch: 0, trail: [] };
  resetPositions(S, 0);
  S.controlled = pickControlled(S);
}

function showBanner(S, text, sub, color, dur) {
  S.banner = { text, sub: sub || '', color: color || '#ffd43b', t: 0, dur: dur || 2.6 };
}

export function startMode(S, modeId) {
  S.modeId = modeId;
  S.score = [0, 0];
  S.stats = { passes: 0, shots: 0, saves: 0 };
  S.crowd = 0.15; S.banner = null; S.setpiece = null;
  if (modeId === 'cup') {
    S.modeLabel = 'Kampung Cup';
    S.clock = MATCH_LEN;
    resetPositions(S, 0);
    S.screen = 'countdown'; S.countdown = 3;
    S.sfx.whistle(1);
  } else if (modeId === 'shootout') {
    S.modeLabel = 'Penalty Duel';
    startSetPiece(S, 'shootout');
  } else {
    S.modeLabel = 'Free-Kick Challenge';
    startSetPiece(S, 'freekick');
  }
}

// --- set pieces -----------------------------------------------------------

function setPieceSpot(S, kind, round) {
  const gx = PITCH.x + PITCH.w; // home attacks the right goal
  if (kind === 'shootout') return { x: gx - 150, y: CY };
  const spots = [
    { x: gx - 260, y: CY - 120 }, { x: gx - 320, y: CY + 90 },
    { x: gx - 380, y: CY - 40 }, { x: gx - 240, y: CY + 150 },
    { x: gx - 430, y: CY + 10 },
  ];
  return spots[round % spots.length];
}

function startSetPiece(S, kind) {
  const rounds = kind === 'shootout' ? 10 : 5; // shootout: 5 kicks each, alternating
  S.setpiece = {
    kind, phase: 'aim', round: 0, rounds: Array(rounds).fill(null),
    scored: 0, saved: 0, aimX: PITCH.x + PITCH.w, aimY: CY,
    power: 0, powerDir: 1, timer: 0, flightT: 0,
    shooterTeam: 0, wall: [],
  };
  placeSetPiece(S);
  S.screen = 'play';
}

function placeSetPiece(S) {
  const sp = S.setpiece;
  const spot = setPieceSpot(S, sp.kind, Math.floor(sp.round / (sp.kind === 'shootout' ? 2 : 1)));
  // Reset everyone to a neutral shape, then place the shooter and keeper.
  resetPositions(S, 0);
  const gx = PITCH.x + PITCH.w;
  const shooter = sp.shooterTeam === 0
    ? S.players.find((p) => p.team === 0 && p.role === 'FW')
    : S.players.find((p) => p.team === 1 && p.role === 'FW');
  const keeper = sp.shooterTeam === 0
    ? S.players.find((p) => p.team === 1 && p.role === 'GK')
    : S.players.find((p) => p.team === 0 && p.role === 'GK');
  shooter.x = spot.x - 26; shooter.y = spot.y;
  keeper.x = gx - 14; keeper.y = CY;
  S.ball.x = spot.x; S.ball.y = spot.y; S.ball.z = 0;
  S.ball.vx = 0; S.ball.vy = 0; S.ball.vz = 0;
  S.ball.owner = shooter; S.ball.receiver = null;
  sp.aimX = gx; sp.aimY = CY; sp.phase = 'aim'; sp.timer = 0; sp.flightT = 0;
  sp.kicker = shooter; sp.keeper = keeper;
  // A three-man wall for free kicks, between ball and goal.
  sp.wall = [];
  if (sp.kind === 'freekick') {
    for (let i = 0; i < 3; i++) {
      const w = S.players.find((p) => p.team === 1 && p.role !== 'GK' && !sp.wall.includes(p));
      if (!w) break;
      w.x = spot.x + 90; w.y = spot.y - 40 + i * 40;
      sp.wall.push(w);
    }
  }
  S.controlled = sp.shooterTeam === 0 ? shooter : keeper;
}

function strikeSetPiece(S) {
  const sp = S.setpiece;
  const b = S.ball;
  const kicker = sp.kicker;
  // Aim error: power far from the sweet spot (0.55–0.85) sprays the shot.
  const err = Math.abs(sp.power - 0.7) * 170;
  const aimY = clamp(sp.aimY + (S.rng() - 0.5) * err, CY - GOAL_HALF - 30, CY + GOAL_HALF + 30);
  const gx = PITCH.x + PITCH.w;
  const d = Math.max(1, dist(b.x, b.y, gx, aimY));
  const speed = 620 + sp.power * 260;
  b.owner = null; b.receiver = null;
  b.vx = ((gx - b.x) / d) * speed; b.vy = ((aimY - b.y) / d) * speed;
  b.vz = 90 + sp.power * 170; b.z = 2; b.lastTouch = kicker.team;
  S.stats.shots++;
  S.sfx.kick(sp.power);
  // Keeper reads the shot: dives to the aim side most of the time.
  const side = aimY < CY ? -1 : 1;
  const readsIt = S.rng() < (sp.kind === 'freekick' ? 0.45 : 0.55);
  const diveSide = readsIt ? side : -side;
  const nearPost = Math.abs(aimY - (CY + side * GOAL_HALF)) < 20;
  sp.keeperDive = diveSide;
  sp.unsavable = nearPost && sp.power > 0.6;
  sp.keeper.vx = diveSide * 260; sp.keeper.vy = diveSide * 200;
  sp.phase = 'flight'; sp.flightT = 0;
}

function aiSetPieceKick(S) {
  // Away team's kick: the human is the keeper, positioned with the arrows.
  const sp = S.setpiece;
  const gx = PITCH.x + PITCH.w;
  const side = S.rng() < 0.5 ? -1 : 1;
  sp.aimY = CY + side * GOAL_HALF * (0.5 + S.rng() * 0.4);
  sp.power = 0.55 + S.rng() * 0.3;
  sp.keeperDive = 0;
  sp.unsavable = Math.abs(sp.aimY - (CY + side * GOAL_HALF)) < 14;
  const b = S.ball;
  const d = Math.max(1, dist(b.x, b.y, gx, sp.aimY));
  const speed = 640 + sp.power * 240;
  b.owner = null; b.receiver = null;
  b.vx = ((gx - b.x) / d) * speed; b.vy = ((sp.aimY - b.y) / d) * speed;
  b.vz = 120; b.z = 2; b.lastTouch = 1;
  S.sfx.kick(sp.power);
  sp.phase = 'flight'; sp.flightT = 0;
}

function resolveSetPiece(S, result) {
  // result: 'goal' | 'save' | 'miss'
  const sp = S.setpiece;
  sp.rounds[sp.round] = result === 'goal';
  if (result === 'goal') { sp.scored++; S.crowd = 1; S.sfx.cheer(); showBanner(S, 'GOAL!', '', '#69db7c', 1.6); }
  else if (result === 'save') { sp.saved++; S.stats.saves++; S.sfx.groan(); showBanner(S, 'SAVED!', '', '#ffa94d', 1.6); }
  else { S.sfx.groan(); showBanner(S, 'OFF TARGET', '', '#b8c4d8', 1.6); }
  sp.round++;
  if (sp.round >= sp.rounds.length) {
    // Done: full-time screen shows the tally.
    S.screen = 'fulltime';
    S.score = [sp.scored, sp.rounds.length - sp.scored];
    return;
  }
  if (sp.kind === 'shootout') sp.shooterTeam = sp.round % 2 === 0 ? 0 : 1;
  sp.phase = 'aim';
  placeSetPiece(S);
  // Away kicks happen on their own after a short beat.
  if (sp.kind === 'shootout' && sp.shooterTeam === 1) { sp.phase = 'wait'; sp.timer = 1.1; }
}

function stepSetPiece(S, dt) {
  const sp = S.setpiece;
  if (!sp) return;
  if (sp.phase === 'wait') {
    sp.timer -= dt;
    if (sp.timer <= 0) aiSetPieceKick(S);
    return;
  }
  if (sp.phase === 'aim') {
    if (sp.shooterTeam === 0) {
      // Move the aim marker with arrows or mouse.
      const dir = moveDir();
      sp.aimY = clamp(sp.aimY + dir.y * 320 * dt, CY - GOAL_HALF - 20, CY + GOAL_HALF + 20);
      sp.aimX = PITCH.x + PITCH.w;
      if (mouse.x > PITCH.x + PITCH.w - 260) sp.aimY = clamp(mouse.y, CY - GOAL_HALF - 20, CY + GOAL_HALF + 20);
      if (shootPressed()) { sp.phase = 'power'; sp.power = 0; sp.powerDir = 1; S.sfx.click(); }
    } else {
      // Human keeper: shuffle along the line with the arrows.
      const dir = moveDir();
      sp.keeper.y = clamp(sp.keeper.y + dir.y * 260 * dt, CY - GOAL_HALF, CY + GOAL_HALF);
    }
    return;
  }
  if (sp.phase === 'power') {
    sp.power += sp.powerDir * dt * 1.6;
    if (sp.power >= 1) { sp.power = 1; sp.powerDir = -1; }
    if (sp.power <= 0) { sp.power = 0; sp.powerDir = 1; }
    if (shootPressed()) strikeSetPiece(S);
    return;
  }
  if (sp.phase === 'flight') {
    sp.flightT += dt;
    // Keeper dive animation.
    if (sp.keeperDive) {
      sp.keeper.x += sp.keeper.vx * dt * 0.4;
      sp.keeper.y += sp.keeper.vy * dt * 0.4;
    }
    // Interception: the keeper (or the wall) smothers the ball mid-flight.
    const b0 = S.ball;
    if (!sp.unsavable && b0.z < 45 && dist(sp.keeper.x, sp.keeper.y, b0.x, b0.y) < 36) {
      b0.vx = -Math.abs(b0.vx) * 0.35; b0.vy = (b0.vy >= 0 ? 1 : -1) * 200; b0.vz = 180;
      sp.keeperSave = true;
    }
    if (!sp.keeperSave && sp.wall) {
      for (const w of sp.wall) {
        if (b0.z < 35 && dist(w.x, w.y, b0.x, b0.y) < 26) {
          b0.vx = -Math.abs(b0.vx) * 0.3; b0.vy = 220; b0.vz = 120;
          sp.keeperSave = true; break;
        }
      }
    }
    const g = stepBall(S, dt);
    if (g >= 0) { resolveSetPiece(S, 'goal'); return; }
    if (g === -2) { resolveSetPiece(S, 'miss'); return; }
    if (sp.keeperSave && sp.flightT > 0.45) { resolveSetPiece(S, 'save'); return; }
    if (sp.flightT > 1.6) {
      // Ball stopped or was smothered: save if the keeper got close.
      const kd = dist(sp.keeper.x, sp.keeper.y, S.ball.x, S.ball.y);
      resolveSetPiece(S, kd < 55 ? 'save' : 'miss');
    }
  }
}

// --- match flow -----------------------------------------------------------

function onGoal(S, team) {
  S.score[team]++;
  S.crowd = 1;
  if (team === 0) { S.sfx.cheer(); showBanner(S, 'GOOOL!', TEAMS[0].name + ' score — the crowd goes wild', '#ffd43b', 2.6); }
  else { S.sfx.groan(); showBanner(S, 'GOAL — KOMODO', TEAMS[1].name + ' silence the home crowd', '#ffa94d', 2.6); }
  S.sfx.whistle(1);
  S.screen = 'goal';
  S.ball.owner = null;
}

function goalKick(S, forTeam) {
  // Over the bar: the defending keeper restarts from his own box.
  const gk = S.players.find((p) => p.team === forTeam && p.role === 'GK');
  S.ball.x = gk.x + (forTeam === 0 ? 30 : -30); S.ball.y = CY;
  S.ball.z = 0; S.ball.vx = 0; S.ball.vy = 0; S.ball.vz = 0;
  S.ball.owner = gk; S.ball.receiver = null;
}

function stepCup(S, dt) {
  // Human control.
  const ctrl = S.controlled;
  const dir = moveDir();
  ctrl.dir = dir; ctrl.sprint = sprinting();
  stepPlayers(S, ctrl, dt);
  // Human pass / shoot.
  if (S.ball.owner === ctrl) {
    if (passPressed()) {
      const tgt = bestPassTarget(S, ctrl, dir.x || dir.y ? dir : { x: ctrl.face, y: 0 });
      if (tgt) passBall(S, ctrl, tgt);
    } else if (shootPressed()) {
      shootBall(S, ctrl, 0.4 + S.rng() * 0.4);
    }
  }
  // AI pass / shoot decisions.
  if (S.aiPass) { const t = bestPassTarget(S, S.aiPass, { x: TEAMS[S.aiPass.team].attack, y: 0 }); if (t) passBall(S, S.aiPass, t); }
  if (S.aiShoot) shootBall(S, S.aiShoot, 0.4 + S.rng() * 0.45);
  // Ball + goal.
  const g = stepBall(S, dt);
  if (g >= 0) { onGoal(S, g); return; }
  if (g === -2) goalKick(S, S.ball.lastTouch === 0 ? 1 : 0);
  // Clock.
  S.clock -= dt;
  if (S.clock <= 0) { S.clock = 0; S.screen = 'fulltime'; S.sfx.whistle(3); return; }
  // Control switches to the carrier / nearest chaser.
  S.controlled = pickControlled(S);
}

export function stepGame(S, dt) {
  S.time += dt;
  S.crowd = Math.max(0.12, S.crowd - dt * 0.22);
  if (S.banner) { S.banner.t += dt; if (S.banner.t >= S.banner.dur) S.banner = null; }

  if (S.screen === 'menu') {
    if (pressed.has('ArrowUp') || pressed.has('KeyW')) S.menuSel = (S.menuSel + 2) % 3;
    if (pressed.has('ArrowDown') || pressed.has('KeyS')) S.menuSel = (S.menuSel + 1) % 3;
    if (pressed.has('Digit1')) startMode(S, 'cup');
    if (pressed.has('Digit2')) startMode(S, 'shootout');
    if (pressed.has('Digit3')) startMode(S, 'freekick');
    if (pressed.has('Enter') || pressed.has('Space')) startMode(S, ['cup', 'shootout', 'freekick'][S.menuSel]);
    // Idle kick-about behind the menu.
    stepPlayers(S, S.controlled, dt);
    stepBall(S, dt);
    return;
  }

  if (pressed.has('KeyP') && (S.screen === 'play' || S.paused)) { S.paused = !S.paused; S.sfx.click(); }
  if (S.paused) return;
  if (pressed.has('KeyM')) { S.sfx.muted = !S.sfx.muted; }
  if (pressed.has('KeyR')) { startMode(S, S.modeId); return; }
  if (pressed.has('KeyT')) { S.screen = 'menu'; S.setpiece = null; resetPositions(S, 0); return; }

  if (S.screen === 'countdown') {
    S.countdown -= dt;
    stepPlayers(S, S.controlled, 0); // hold formation
    if (S.countdown <= 0) { S.screen = 'play'; S.ball.owner = S.players.find((p) => p.team === 0 && p.role === 'FW'); S.sfx.whistle(1); }
    return;
  }

  if (S.screen === 'goal') {
    // Players drift back; then kick off again.
    S._goalT = (S._goalT || 0) + dt;
    if (S._goalT > 2.6) {
      S._goalT = 0;
      if (S.clock <= 0) { S.screen = 'fulltime'; S.sfx.whistle(3); return; }
      resetPositions(S, S.score[0] > S.score[1] ? 1 : 0);
      S.screen = 'countdown'; S.countdown = 1.2;
    }
    return;
  }

  if (S.screen === 'fulltime') {
    if (pressed.has('KeyR') || pressed.has('Enter')) startMode(S, S.modeId);
    if (pressed.has('KeyT')) { S.screen = 'menu'; S.setpiece = null; }
    return;
  }

  if (S.screen === 'play') {
    if (S.modeId === 'cup') stepCup(S, dt);
    else stepSetPiece(S, dt);
  }
}
