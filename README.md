[![Sunset Strikers](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/pumagin/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/pumagin/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/competitions/best-soccer-game-20261207-1600)

# Sunset Strikers

A complete, original 2D soccer game for the make.fun **best-soccer-game-20261207-1600**
competition: *Make the best soccer game*. It plays offline in a desktop browser
from its own static files — no network request, no build step, no borrowed
assets. All art is drawn on canvas, all sounds are synthesized with WebAudio.

## The game

A two-minute derby at dusk: the **Ember Foxes** (red, you) against the
**Azure Sharks** (blue, AI), 5-a-side on a striped pitch under a sunset sky,
in front of a dotted crowd that jumps when a goal goes in.

- A pitch with marked areas, two goals with nets, a ball that spins and rises
  on shots, and a scoreboard with the score and a countdown clock.
- A match that can end: full-time screen with the result and shot counts.
- Player-controlled team vs an AI opponent that chases the ball, dribbles at
  your goal, shoots in range, and whose keeper rushes out to cut the angle.
- Passing, pressing, shooting and stamina: sprinting drains stamina and a
  tired shot is a weak shot, so shaping a move beats chasing the ball.
- Goal celebrations with confetti and a crowd roar, kick-offs after every
  goal, pause and restart, and a menu and full-time screen.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). You are the Foxes, in red, attacking to the right. The Fox
nearest the ball is yours — the gold ring marks them — and control switches
as play moves.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the controlled Fox |
| SHIFT | Sprint (drains stamina) |
| SPACE or mouse click | Shoot toward the mouse |
| X | Pass to the best teammate in the aim direction |
| P or ESC | Pause / resume |
| R | Restart the match |
| M | Mute / unmute |
| ENTER | Kick off / play again |

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; everything it loads is a file under `game/`.
- `game/src/config.js` — pitch, teams, physics and match constants.
- `game/src/audio.js` — synthesized sounds: kicks, whistle, crowd, clicks.
- `game/src/input.js` — keyboard and mouse state.
- `game/src/physics.js` — ball and player movement, collisions, goals.
- `game/src/ai.js` — opponent and teammate behaviour, keeper, passing lanes.
- `game/src/game.js` — match phases, clock, goals, kick-offs, stamina.
- `game/src/render.js` — the pitch, stands, crowd, players, HUD and screens.
- `game/src/main.js` — bootstrap, frame loop, screenshot presets.
- `screenshots/` — four real renders of the game: menu, play, goal, full time.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Play-test

The game was play-tested headlessly in Chromium: menu to kick-off, dribbling,
a Space shot registering, a real goal through the game's own physics, the goal
celebration and kick-off, pause, full time, and restart — with no console
errors and no network request.

## License

MIT — see `LICENSE`.

---

Built for make.fun. Referral code: `z9221bm1`.
