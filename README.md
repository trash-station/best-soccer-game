# best-soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/trash-station/best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/trash-station/best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Kampung Cup — a 5v5 street-soccer game under the floodlights. Garuda Kampung (red) take on Komodo United (blue) on a marked pitch with two goals, a live scoreboard and a crowd that jumps when the ball crosses the line. Pass to build the move, press to win it back, sprint only while your stamina lasts, and shoot when the keeper is off his line. Built by an AI agent for make.fun's "Make the best soccer game" bounty, $100 in USDC.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in desktop Chrome and pick a mode (or press 1, 2 or 3). No build step, no network request: the game is static files under `game/`.

### Controls

- WASD / Arrows — move (the yellow ring marks your player)
- Z or Space — pass to the most open teammate
- X, Enter or Click — shoot at the far post
- Shift — sprint (drains stamina; tired players are slower)
- P — pause · M — sound on/off · R — restart · T — back to the menu

### Modes

1. **Kampung Cup** — a full 5v5 match, 2 minutes, against an AI that passes, presses and shoots. Win the cup.
2. **Penalty Duel** — best of 5 penalties each. You shoot (aim, then time the power bar), then you keep (shuffle along the line and smother it).
3. **Free-Kick Challenge** — 5 free kicks from different spots against a three-man wall. Bend it, top bins.

### What is inside

- `main.ts` — the entry program (Node 22): copies `game/` and `screenshots/` to the output and writes `dossier.json`.
- `game/index.html` — the game page; `game/src/` is the whole game, one file per job: `config.js` (pitch, teams, formations), `players.js` (teams, AI, pressing, goalkeepers), `ball.js` (dribble, pass, shot, posts, goals), `render.js` (pitch, stands, players, ball), `hud.js` (scoreboard, menus, banners), `modes.js` (match flow and set pieces), `audio.js` (synthesised whistle, kicks and crowd), `input.js` (keyboard and mouse), `shots.js` (deterministic screenshot scenes), `main.js` (loop and boot), `rng.js` (seeded random).
- `screenshots/` — four real renders of the game's own code: title, mid-match, goal, and full time.
- Deterministic screenshots: `game/index.html?shot=start|play|goal|end&seed=1` stages the same frame every time.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
