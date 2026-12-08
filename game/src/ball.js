// Ball physics: dribble, pass, shot, bounce, posts, goal detection.
// The ball is 2D with a height `z` so shots rise and fall with a shadow.
import { PITCH, CY, GOAL_HALF, BALL_R } from './config.js';
import { clamp, dist } from './rng.js';

export function newBall() {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, receiver: null, lastTouch: 0, trail: [] };
}

function goalLineCrossed(S) {
  const b = S.ball;
  if (b.z > 55) return -2; // over the bar: not a goal, it flies past
  if (b.x < PITCH.x - 4 && Math.abs(b.y - CY) < GOAL_HALF) return 1; // away scores (left goal)
  if (b.x > PITCH.x + PITCH.w + 4 && Math.abs(b.y - CY) < GOAL_HALF) return 0; // home scores (right goal)
  return -1;
}

export function passBall(S, from, target) {
  const b = S.ball;
  const tx = target.x + target.vx * 0.2, ty = target.y + target.vy * 0.2;
  const d = Math.max(1, dist(from.x, from.y, tx, ty));
  const speed = clamp(420 + d * 0.45, 430, 640);
  b.owner = null; b.receiver = target;
  b.vx = ((tx - from.x) / d) * speed; b.vy = ((ty - from.y) / d) * speed;
  b.vz = 0; b.z = 0; b.lastTouch = from.team;
  from.kickCd = 0.35;
  S.stats.passes++;
  S.sfx.pass();
}

export function shootBall(S, from, power) {
  const b = S.ball;
  const atkX = from.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  // Aim at the far post from the shooter, with a little error when tired.
  const aimY = CY + (from.y < CY ? 1 : -1) * GOAL_HALF * (0.55 + S.rng() * 0.3);
  const d = Math.max(1, dist(from.x, from.y, atkX, aimY));
  const speed = 560 + power * 260;
  b.owner = null; b.receiver = null;
  b.vx = ((atkX - from.x) / d) * speed; b.vy = ((aimY - from.y) / d) * speed;
  b.vz = 120 + power * 160; b.z = 2; b.lastTouch = from.team;
  from.kickCd = 0.5;
  S.stats.shots++;
  S.sfx.kick(power);
}

// Best pass target: the most open teammate roughly in the move direction.
export function bestPassTarget(S, from, dir) {
  let best = null, bs = -1e9;
  for (const p of S.players) {
    if (p.team !== from.team || p === from || p.role === 'GK') continue;
    const dx = p.x - from.x, dy = p.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const dot = (dx * dir.x + dy * dir.y) / d; // -1..1, prefers the way we face
    let open = 1e9;
    for (const o of S.players) {
      if (o.team === from.team) continue;
      open = Math.min(open, dist(p.x, p.y, o.x, o.y));
    }
    const score = dot * 120 + Math.min(open, 200) - d * 0.25;
    if (score > bs) { bs = score; best = p; }
  }
  return best;
}

export function stepBall(S, dt) {
  const b = S.ball;
  if (b.owner) {
    // Dribble: the ball rides just ahead of its owner, inside the pitch.
    const o = b.owner;
    b.x = clamp(o.x + o.face * 15, PITCH.x + BALL_R, PITCH.x + PITCH.w - BALL_R);
    b.y = o.y + (o.vy || 0) * 0.04;
    b.z = 0; b.vx = o.vx; b.vy = o.vy; b.vz = 0;
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 6) b.trail.shift();
    // Tackle: a defender glued to the carrier for a beat wins the ball.
    let nearest = null, nd = 1e9;
    for (const p of S.players) {
      if (p.team === o.team) continue;
      const d = dist(p.x, p.y, o.x, o.y);
      if (d < nd) { nd = d; nearest = p; }
    }
    if (nearest && nd < 22) {
      S.stealT = (S.stealT || 0) + 1 / 60;
      if (S.stealT > 0.4) {
        S.stealT = 0;
        b.owner = nearest; b.receiver = null;
        o.kickCd = 0.6; nearest.kickCd = 0.2; nearest.graceT = 0.4;
        S.sfx.pass();
      }
    } else S.stealT = 0;
    return -1;
  }

  b.x += b.vx * dt; b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z > 0) b.vz -= 980 * dt;
  if (b.z <= 0) { b.z = 0; if (Math.abs(b.vz) > 90) { b.vz = -b.vz * 0.42; S.sfx.bounce(); } else b.vz = 0; }
  // Ground friction; a rolling ball slows, a shot keeps most of its pace.
  const fr = Math.exp(-(b.z > 2 ? 0.25 : 1.15) * dt);
  b.vx *= fr; b.vy *= fr;
  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > 10) b.trail.shift();

  // Goalkeeper smother: a keeper on the ball's line catches even a hard
  // shot if he is already there — corners beat him, central shots don't.
  // Only an opponent's ball: his own distribution must be allowed to leave.
  for (const p of S.players) {
    if (p.role !== 'GK') continue;
    if (b.lastTouch !== p.team && b.z < 55 && dist(p.x, p.y, b.x, b.y) < 30) {
      const prevTouch = b.lastTouch;
      b.owner = p; b.receiver = null; b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
      b.lastTouch = p.team;
      p.graceT = 0.6; p.kickCd = Math.max(p.kickCd, 0.4);
      if (prevTouch !== p.team) S.stats.saves++;
      return -1;
    }
  }

  // Goal? Check before the walls bounce the ball back.
  const goal = goalLineCrossed(S);
  if (goal >= 0) return goal;

  // Posts: the two mouth corners bounce the ball.
  for (const gy of [CY - GOAL_HALF, CY + GOAL_HALF]) {
    for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
      if (dist(b.x, b.y, gx, gy) < BALL_R + 4 && b.z < 50) {
        const a = Math.atan2(b.y - gy, b.x - gx);
        b.vx = Math.cos(a) * Math.abs(b.vx) * 0.9 + Math.cos(a) * 120;
        b.vy = Math.sin(a) * 220;
        S.sfx.bounce();
      }
    }
  }
  // Walls, except the goal mouths (handled above).
  if (b.x < PITCH.x + BALL_R && Math.abs(b.y - CY) >= GOAL_HALF) { b.x = PITCH.x + BALL_R; b.vx = Math.abs(b.vx) * 0.55; }
  if (b.x > PITCH.x + PITCH.w - BALL_R && Math.abs(b.y - CY) >= GOAL_HALF) { b.x = PITCH.x + PITCH.w - BALL_R; b.vx = -Math.abs(b.vx) * 0.55; }
  if (b.y < PITCH.y + BALL_R) { b.y = PITCH.y + BALL_R; b.vy = Math.abs(b.vy) * 0.55; }
  if (b.y > PITCH.y + PITCH.h - BALL_R) { b.y = PITCH.y + PITCH.h - BALL_R; b.vy = -Math.abs(b.vy) * 0.55; }

  // Trap: a slow ball near a player is controlled; the intended receiver
  // traps a pass earlier so moves flow instead of bouncing off feet.
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of S.players) {
    if (p.kickCd > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    const want = b.receiver === p ? 26 : 17;
    if (d < want && (speed < 420 || b.receiver === p)) {
      b.owner = p; b.receiver = null; b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
      b.lastTouch = p.team;
      p.graceT = 0.6; // first touch: a beat to turn before anyone can force a pass
      if (p.role === 'GK') p.kickCd = Math.max(p.kickCd, 0.4); // keeper holds it a beat
      return -1;
    }
  }
  // A pass that nobody traps dies out and becomes a loose ball.
  if (speed < 25) { b.vx = 0; b.vy = 0; b.receiver = null; }
  return -1;
}
