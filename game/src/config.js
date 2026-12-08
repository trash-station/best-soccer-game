// Kampung Cup — shared constants.
// A 5v5 street-soccer game: Garuda Kampung (red, attacks right) vs
// Komodo United (blue, attacks left). One match lasts 120 seconds.
export const W = 1280;
export const H = 720;
export const STEP = 1 / 60;
export const MATCH_LEN = 120;

export const PITCH = { x: 70, y: 112, w: 1140, h: 540 };
export const CY = PITCH.y + PITCH.h / 2; // 382, pitch centre line
export const CX = PITCH.x + PITCH.w / 2;
export const GOAL_HALF = 78; // goal-mouth half height
export const GOAL_DEPTH = 30;
export const BALL_R = 8;

export const TEAMS = [
  {
    name: 'GARUDA KAMPUNG', short: 'GRD',
    shirt: '#e33b2f', shorts: '#f5f0e6', socks: '#e33b2f',
    names: ['Budi', 'Agus', 'Slamet', 'Joko', 'Rizky'],
    numbers: [1, 4, 7, 9, 11], attack: 1,
  },
  {
    name: 'KOMODO UNITED', short: 'KMD',
    shirt: '#2456d6', shorts: '#0f2a6b', socks: '#2456d6',
    names: ['Dewa', 'Fajar', 'Made', 'Putu', 'Kadek'],
    numbers: [1, 3, 6, 8, 10], attack: -1,
  },
];

export const SKINS = ['#8d5a3b', '#a06a42', '#6f4526', '#c98d5f', '#7a4a2b'];

export const MODES = [
  { id: 'cup', key: '1', name: 'Kampung Cup', desc: 'Full 5v5 match, 2 minutes. Win the cup.' },
  { id: 'shootout', key: '2', name: 'Penalty Duel', desc: 'Best of 5 penalties. You shoot, then you keep.' },
  { id: 'freekick', key: '3', name: 'Free-Kick Challenge', desc: '5 free kicks vs a wall. Bend it, top bins.' },
];

// Kick-off formation, in fractions of the pitch (home attacks right).
// [GK, DF, DF, MF, FW]
export const FORMATION = [
  { fx: 0.04, fy: 0.5, role: 'GK' },
  { fx: 0.24, fy: 0.28, role: 'DF' },
  { fx: 0.24, fy: 0.72, role: 'DF' },
  { fx: 0.44, fy: 0.5, role: 'MF' },
  { fx: 0.6, fy: 0.5, role: 'FW' },
];
