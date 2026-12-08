// Teams, formations and player AI. The human controls one Garuda Kampung
// outfield player at a time (auto-switches to the ball carrier / nearest
// chaser); everyone else — teammates, opponents, both goalkeepers — is AI.
import { PITCH, CY, CX, FORMATION, TEAMS, SKINS, GOAL_HALF } from './config.js';
import { clamp, dist } from './rng.js';

export function createTeams() {
  const players = [];
  TEAMS.forEach((team, t) => {
    FORMATION.forEach((f, i) => {
      // Away team mirrors the formation (they attack left).
      const fx = t === 0 ? f.fx : 1 - f.fx;
      players.push({
        team: t, idx: i, role: f.role,
        name: team.names[i], num: team.numbers[i],
        skin: SKINS[(t * 2 + i) % SKINS.length],
        x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.fy * PITCH.h,
        hx: PITCH.x + fx * PITCH.w, hy: PITCH.y + f.fy * PITCH.h,
        vx: 0, vy: 0, face: team.attack, stamina: 100,
        speed: f.role === 'FW' ? 178 : f.role === 'MF' ? 172 : 168,
        kickCd: 0, dive: 0,
      });
    });
  });
  return players;
}

export function resetPositions(S, kickoffTeam) {
  S.players.forEach((p) => {
    p.x = p.hx; p.y = p.hy; p.vx = 0; p.vy = 0; p.stamina = 100; p.dive = 0;
    p.face = TEAMS[p.team].attack;
  });
  S.ball.x = CX; S.ball.y = CY; S.ball.z = 0;
  S.ball.vx = 0; S.ball.vy = 0; S.ball.vz = 0;
  S.ball.owner = null; S.ball.receiver = null; S.ball.lastTouch = kickoffTeam;
  S.controlled = S.players.find((p) => p.team === 0 && p.role === 'FW');
}

export function teamHasBall(S, t) {
  return S.ball.owner !== null && S.ball.owner.team === t;
}

export function nearestToBall(S, team, role) {
  let best = null, bd = 1e9;
  for (const p of S.players) {
    if (p.team !== team) continue;
    if (role && p.role !== role) continue;
    const d = dist(p.x, p.y, S.ball.x, S.ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function goalX(team) {
  // The goal a team attacks: home (0) attacks right, away (1) attacks left.
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}
function ownGoalX(team) { return team === 0 ? PITCH.x : PITCH.x + PITCH.w; }

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const s = Math.min(speed, d / dt);
  p.vx = (dx / d) * s; p.vy = (dy / d) * s;
  p.face = dx >= 0 ? 1 : -1;
}

// Steer the controlled player from keyboard input.
export function stepControlled(S, p, dir, sprint, dt) {
  dir = dir || { x: 0, y: 0 };
  const tired = p.stamina <= 5;
  const sp = (sprint && !tired ? p.speed * 1.45 : p.speed) * (S.ball.owner === p ? 0.92 : 1);
  p.vx = dir.x * sp; p.vy = dir.y * sp;
  if (dir.x) p.face = dir.x > 0 ? 1 : -1;
  if (sprint && (dir.x || dir.y) && !tired) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + 13 * dt);
}

// One AI brain for every non-controlled outfield player and goalkeeper.
function stepAI(S, p, dt) {
  const ball = S.ball;
  const myGoal = ownGoalX(p.team);
  const atkGoal = goalX(p.team);
  const hasBall = ball.owner === p;
  const mateHas = teamHasBall(S, p.team);
  const chase = nearestToBall(S, p.team, null);
  const iAmChaser = chase === p && p.role !== 'GK';

  if (p.role === 'GK') {
    // A keeper with the ball distributes it upfield, like everyone else.
    if (ball.owner === p && p.kickCd <= 0) { S.aiPass = p; return; }
    // Stay on the goal line, track the ball, rush out on a close loose ball.
    const gx = myGoal + (p.team === 0 ? 16 : -16);
    let ty = clamp(ball.y, CY - GOAL_HALF, CY + GOAL_HALF);
    let tx = gx;
    const ballDist = dist(p.x, p.y, ball.x, ball.y);
    const comingAtMe = !ball.owner && ((p.team === 0 && ball.vx < -80) || (p.team === 1 && ball.vx > 80));
    if (!ball.owner && ballDist < 320 && (Math.abs(ball.x - myGoal) < 320 || comingAtMe)) {
      // Cut the angle: meet the ball a beat early, on its line.
      tx = ball.x + (ball.vx || 0) * 0.3; ty = ball.y + (ball.vy || 0) * 0.3;
    }
    moveToward(p, tx, ty, 190, dt);
    p.stamina = Math.min(100, p.stamina + 13 * dt);
    return;
  }

  if (hasBall) {
    // Dribble upfield, pass if pressed, shoot if in range.
    const dGoal = dist(p.x, p.y, atkGoal, CY);
    const presser = nearestToBall(S, 1 - p.team, null);
    const pressed = presser && dist(p.x, p.y, presser.x, presser.y) < 40 && (p.graceT || 0) <= 0;
    if (dGoal < 300 && p.kickCd <= 0) { S.aiShoot = p; return; }
    if (pressed && p.kickCd <= 0) {
      // Pressed: usually pass, sometimes dodge past the defender instead.
      if (S.rng() < 0.62) { S.aiPass = p; return; }
      p.dodgeT = 0.5;
      p.dodgeDir = presser.y < p.y ? 1 : -1;
    }
    if ((p.dodgeT || 0) > 0) {
      // Sidestep away from the presser, still heading upfield.
      p.dodgeT -= dt;
      moveToward(p, p.x + TEAMS[p.team].attack * 120, p.y + p.dodgeDir * 160, p.speed * 0.95, dt);
      p.stamina = Math.min(100, p.stamina + 10 * dt);
      return;
    }
    // Dribble toward goal, steering around the nearest defender.
    let ty = CY + (p.y - CY) * 0.4;
    if (presser) ty = p.y + (presser.y < p.y ? 60 : -60);
    moveToward(p, atkGoal, ty, p.speed * 0.88, dt);
    p.stamina = Math.min(100, p.stamina + 10 * dt);
    return;
  }

  if (mateHas) {
    // Attack: push to a spot ahead of the ball, spread out, stay onside-ish.
    const shift = clamp((ball.x - CX) / CX, -1, 1) * 130;
    const tx = clamp(p.hx + shift + TEAMS[p.team].attack * 90, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    const ty = clamp(p.hy + (ball.y - CY) * 0.35, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    moveToward(p, tx, ty, p.speed * 0.8, dt);
  } else {
    // Defend: nearest presses the carrier, the rest drop goal-side.
    if (iAmChaser) {
      const b = ball.owner || ball;
      moveToward(p, b.x + (b.vx || 0) * 0.25, b.y + (b.vy || 0) * 0.25, p.speed * 1.02, dt);
    } else {
      const tx = clamp((p.hx + myGoal) / 2 + (ball.x - myGoal) * 0.18, PITCH.x + 30, PITCH.x + PITCH.w - 30);
      const ty = clamp(p.hy + (ball.y - CY) * 0.3, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      moveToward(p, tx, ty, p.speed * 0.75, dt);
    }
  }
  p.stamina = Math.min(100, p.stamina + 12 * dt);
}

export function stepPlayers(S, ctrl, dt) {
  S.aiPass = null; S.aiShoot = null;
  for (const p of S.players) {
    p.kickCd = Math.max(0, p.kickCd - dt);
    p.graceT = Math.max(0, (p.graceT || 0) - dt);
    // Goalkeepers always use the AI (they distribute at once); the human
    // never gets stuck holding the ball in his own box.
    if (p === ctrl && S.screen === 'play' && p.role !== 'GK') stepControlled(S, p, ctrl.dir, ctrl.sprint, dt);
    else stepAI(S, p, dt);
    p.x += p.vx * dt; p.y += p.vy * dt;
    clampPlayer(S, p);
  }
  // Gentle separation so players never stack on one spot.
  for (let i = 0; i < S.players.length; i++) {
    for (let j = i + 1; j < S.players.length; j++) {
      const a = S.players[i], b = S.players[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 22) {
        const push = (22 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
  // Separation can push a player out of bounds; clamp again.
  for (const p of S.players) clampPlayer(S, p);
}

function clampPlayer(S, p) {
  if (p.role === 'GK') {
    const myGoal = ownGoalX(p.team);
    p.x = clamp(p.x, Math.min(myGoal, myGoal + (p.team === 0 ? 150 : -150)), Math.max(myGoal, myGoal + (p.team === 0 ? 150 : -150)));
    p.y = clamp(p.y, CY - 150, CY + 150);
  } else {
    p.x = clamp(p.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
    p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
  }
}

// After a pass or a loose ball, control switches to the right Garuda player.
// The keeper never takes control: he distributes at once on his own.
export function pickControlled(S) {
  if (S.ball.owner && S.ball.owner.team === 0 && S.ball.owner.role !== 'GK') return S.ball.owner;
  if (S.ball.receiver && S.ball.receiver.team === 0 && S.ball.receiver.role !== 'GK') return S.ball.receiver;
  const c = nearestToBall(S, 0, null);
  return c && c.role !== 'GK' ? c : S.controlled;
}
