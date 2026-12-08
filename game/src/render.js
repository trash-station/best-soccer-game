// All canvas drawing of the pitch, stands, players and ball.
import { W, H, PITCH, CY, CX, GOAL_HALF, GOAL_DEPTH, TEAMS, BALL_R } from './config.js';
import { clamp } from './rng.js';

function crowdDots(ctx, rng, y0, y1, excitement, t) {
  // Two stands of dots; they jump when the crowd is excited (after a goal).
  const jump = excitement * 5;
  for (let y = y0; y < y1; y += 9) {
    for (let x = 8; x < W - 8; x += 9) {
      const h = ((x * 31 + y * 17) % 100) / 100;
      const j = h < 0.5 ? Math.sin(t * 9 + x * 0.11 + y) * jump * h * 2 : 0;
      ctx.fillStyle = h < 0.25 ? '#e8b64c' : h < 0.5 ? '#d66' : h < 0.75 ? '#7fb3e8' : '#e8e8e8';
      ctx.fillRect(x, y + j, 5, 5);
    }
  }
}

export function drawPitch(ctx, S) {
  const t = S.time;
  // Night stands.
  ctx.fillStyle = '#101c33';
  ctx.fillRect(0, 0, W, H);
  crowdDots(ctx, S.rng, 76, 106, S.crowd, t);
  crowdDots(ctx, S.rng, 660, 712, S.crowd, t);
  // Floodlight glow.
  const g = ctx.createRadialGradient(CX, 380, 80, CX, 380, 700);
  g.addColorStop(0, 'rgba(255,244,200,0.10)'); g.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // Grass with mowing stripes.
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  for (let i = 0; i < 10; i++) {
    if (i % 2) continue;
    ctx.fillStyle = '#35ad4d';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  // Lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath(); ctx.moveTo(CX, PITCH.y); ctx.lineTo(CX, PITCH.y + PITCH.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(CX, CY, 78, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(CX, CY, 4, 0, Math.PI * 2); ctx.fill();
  // Boxes and penalty spots, both ends.
  for (const s of [1, -1]) {
    const x0 = s === 1 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = s === 1 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), CY - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), CY - 78, 62, 156);
    ctx.beginPath(); ctx.arc(x0 + dir * 105, CY, 46, s === 1 ? -Math.PI / 3 : Math.PI * 2 / 3, s === 1 ? Math.PI / 3 : Math.PI * 4 / 3); ctx.stroke();
    ctx.beginPath(); ctx.arc(x0 + dir * 105, CY, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
  }
  // Goals: white frame + net, drawn outside the pitch line.
  for (const s of [1, -1]) {
    const gx = s === 1 ? PITCH.x : PITCH.x + PITCH.w;
    const nx = s === 1 ? gx - GOAL_DEPTH : gx;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(nx, gx), CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.strokeRect(Math.min(nx, gx), CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(Math.min(nx, gx), CY - GOAL_HALF + (i * GOAL_HALF * 2) / 6); ctx.lineTo(Math.max(nx, gx), CY - GOAL_HALF + (i * GOAL_HALF * 2) / 6); ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      const vx = Math.min(nx, gx) + (i * GOAL_DEPTH) / 3;
      ctx.beginPath(); ctx.moveTo(vx, CY - GOAL_HALF); ctx.lineTo(vx, CY + GOAL_HALF); ctx.stroke();
    }
  }
}

function drawPlayer(ctx, S, p) {
  const team = TEAMS[p.team];
  const controlled = S.controlled === p && p.team === 0 && S.screen === 'play';
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 5, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Controlled-player ring.
  if (controlled) {
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 30); ctx.lineTo(p.x - 7, p.y - 40); ctx.lineTo(p.x + 7, p.y - 40); ctx.closePath(); ctx.fill();
  }
  // Body: shirt circle, head, kit number.
  ctx.fillStyle = team.shirt;
  ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(p.x, p.y - 2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 8);
  // Facing tick.
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.face * 12, p.y); ctx.stroke();
  // Stamina bar over the controlled player; tired players slow down.
  if (controlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - 20, p.y - 48, 40, 6);
    ctx.fillStyle = p.stamina > 30 ? '#69db7c' : '#ffa94d';
    ctx.fillRect(p.x - 19, p.y - 47, 38 * clamp(p.stamina / 100, 0, 1), 4);
  }
  // Name tag for the ball carrier.
  if (S.ball.owner === p) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(p.name).width + 12;
    ctx.fillRect(p.x - w / 2, p.y + 20, w, 16);
    ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif';
    ctx.fillText(p.name, p.x, p.y + 28);
  }
}

export function drawBall(ctx, S) {
  const b = S.ball;
  // Motion trail so the ball reads at speed.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath();
  b.trail.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
  ctx.stroke();
  // Shadow on the ground, shrinking as the ball rises.
  const sh = Math.max(0.35, 1 - b.z / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, BALL_R * sh, (BALL_R * sh) / 2, 0, 0, Math.PI * 2); ctx.fill();
  // Ball itself, lifted by its height.
  const by = b.y - b.z;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(b.x - 2, by - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 3, by + 3, 1.8, 0, Math.PI * 2); ctx.fill();
}

export function drawWorld(ctx, S) {
  drawPitch(ctx, S);
  // Draw players sorted so lower ones overlap upper ones.
  const sorted = [...S.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, S, p);
  drawBall(ctx, S);
}
