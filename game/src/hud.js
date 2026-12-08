// Scoreboard, menus, banners and set-piece UI drawn over the pitch.
import { W, H, PITCH, CY, CX, TEAMS, MODES } from './config.js';
import { clamp } from './rng.js';

function clockText(s) {
  const m = Math.floor(s / 60), ss = Math.floor(s % 60);
  return String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
}

export function drawScoreboard(ctx, S) {
  ctx.fillStyle = '#101c33';
  ctx.fillRect(0, 0, W, 70);
  ctx.fillStyle = '#1d2f52';
  ctx.fillRect(0, 70, W, 4);
  // Home (left).
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(24, 12, 46, 46);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(TEAMS[0].short, 82, 36);
  ctx.font = '12px sans-serif'; ctx.fillStyle = '#b8c4d8';
  ctx.fillText(TEAMS[0].name, 82, 56);
  // Away (right).
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(W - 70, 12, 46, 46);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].short, W - 82, 36);
  ctx.font = '12px sans-serif'; ctx.fillStyle = '#b8c4d8';
  ctx.fillText(TEAMS[1].name, W - 82, 56);
  // Score + clock in the middle.
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(CX - 150, 8, 300, 54);
  ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2;
  ctx.strokeRect(CX - 150, 8, 300, 54);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(S.score[0] + '  -  ' + S.score[1], CX, 30);
  ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = '#ffd43b';
  ctx.fillText(S.modeId === 'cup' ? clockText(Math.max(0, S.clock)) : S.modeLabel, CX, 52);
}

export function drawBanner(ctx, S) {
  if (!S.banner) return;
  const b = S.banner;
  const a = clamp(b.t / 0.25, 0, 1) * clamp((b.dur - b.t) / 0.3, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,16,30,0.82)';
  ctx.fillRect(0, 300, W, 110);
  ctx.fillStyle = b.color || '#ffd43b';
  ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.text, CX, 338);
  if (b.sub) {
    ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif';
    ctx.fillText(b.sub, CX, 382);
  }
  ctx.restore();
}

export function drawMenu(ctx, S) {
  ctx.fillStyle = 'rgba(8,14,28,0.72)';
  ctx.fillRect(0, 74, W, H - 74);
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 72px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('KAMPUNG CUP', CX, 190);
  ctx.fillStyle = '#fff'; ctx.font = '22px sans-serif';
  ctx.fillText('Street soccer under the floodlights — 5v5, two minutes, one cup.', CX, 238);
  MODES.forEach((m, i) => {
    const y = 300 + i * 78;
    ctx.fillStyle = i === S.menuSel ? '#ffd43b' : '#1d2f52';
    ctx.fillRect(CX - 380, y, 760, 62);
    ctx.strokeStyle = i === S.menuSel ? '#fff' : '#3a4a68'; ctx.lineWidth = 2;
    ctx.strokeRect(CX - 380, y, 760, 62);
    ctx.fillStyle = i === S.menuSel ? '#111' : '#fff';
    ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(m.key + '  ' + m.name, CX - 360, y + 22);
    ctx.font = '15px sans-serif'; ctx.fillStyle = i === S.menuSel ? '#333' : '#b8c4d8';
    ctx.fillText(m.desc, CX - 360, y + 46);
  });
  ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Move  WASD / Arrows      Pass  Z or Space      Shoot  X or Click      Sprint  Shift (drains stamina)', CX, 560);
  ctx.fillText('P pause   ·   M sound   ·   R restart   ·   T menu   ·   1/2/3 pick a mode', CX, 588);
  ctx.fillStyle = '#b8c4d8'; ctx.font = '14px sans-serif';
  ctx.fillText('Garuda Kampung (red) vs Komodo United (blue) — pass to build the move, shoot when the keeper is off his line.', CX, 622);
}

export function drawCountdown(ctx, S) {
  ctx.fillStyle = 'rgba(8,14,28,0.45)';
  ctx.fillRect(0, 74, W, H - 74);
  const n = Math.ceil(S.countdown);
  ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 110px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(n > 0 ? String(n) : 'KICK OFF!', CX, 380);
}

export function drawFulltime(ctx, S) {
  ctx.fillStyle = 'rgba(8,14,28,0.78)';
  ctx.fillRect(0, 74, W, H - 74);
  const win = S.score[0] > S.score[1] ? 0 : S.score[1] > S.score[0] ? 1 : -1;
  ctx.fillStyle = '#ffd43b'; ctx.font = 'bold 58px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', CX, 200);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 40px sans-serif';
  ctx.fillText(TEAMS[0].short + '  ' + S.score[0] + ' - ' + S.score[1] + '  ' + TEAMS[1].short, CX, 268);
  ctx.font = '24px sans-serif'; ctx.fillStyle = win === 0 ? '#69db7c' : win === 1 ? '#ffa94d' : '#b8c4d8';
  ctx.fillText(win === 0 ? 'Garuda Kampung lift the Kampung Cup!' : win === 1 ? 'Komodo United steal it at the death.' : 'Dead level — a replay under the lights.', CX, 318);
  ctx.fillStyle = '#fff'; ctx.font = '18px sans-serif';
  const st = S.stats;
  ctx.fillText('Passes ' + st.passes + '   ·   Shots ' + st.shots + '   ·   Goals ' + (S.score[0] + S.score[1]) + '   ·   Saves ' + st.saves, CX, 372);
  ctx.fillStyle = '#b8c4d8'; ctx.font = '16px sans-serif';
  ctx.fillText('Press R to play again, T for the menu.', CX, 420);
}

export function drawSetPiece(ctx, S) {
  const sp = S.setpiece;
  if (!sp) return;
  // Aim marker.
  if (sp.phase === 'aim') {
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sp.aimX, sp.aimY, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sp.aimX - 20, sp.aimY); ctx.lineTo(sp.aimX + 20, sp.aimY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sp.aimX, sp.aimY - 20); ctx.lineTo(sp.aimX, sp.aimY + 20); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Aim with arrows / mouse — X to shoot', CX, 120);
  }
  // Power bar.
  if (sp.phase === 'power') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(CX - 200, 640, 400, 22);
    ctx.fillStyle = sp.power > 0.85 ? '#ff6b6b' : '#69db7c';
    ctx.fillRect(CX - 198, 642, 396 * clamp(sp.power, 0, 1), 18);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('POWER — release X to strike', CX, 632);
  }
  // Round tally.
  ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'left';
  const rounds = sp.rounds.map((r) => (r === null ? '○' : r ? '●' : '✕')).join('  ');
  ctx.fillText('Round ' + (sp.round + 1) + ' / ' + sp.rounds.length + '    ' + rounds, 24, 100);
  ctx.textAlign = 'right';
  ctx.fillText('Scored ' + sp.scored + '  ·  Saved ' + sp.saved, W - 24, 100);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,14,28,0.6)';
  ctx.fillRect(0, 74, W, H - 74);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED — press P to play', CX, 380);
}
