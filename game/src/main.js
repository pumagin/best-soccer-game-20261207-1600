// Sunset Strikers — bootstrap: canvas, input, the frame loop and the
// screenshot presets. The match object is exposed as window.__game so a
// play-test can read the score, the clock and the ball without guessing.
import { VIEW_H, VIEW_W } from './config.js';
import {
  bindInput, endFrameInput, isSprinting, keys, mouse, moveVector, wasPressed,
} from './input.js';
import { applyShotPreset, createMatch, updateMatch } from './game.js';
import { makeCrowd, render } from './render.js';
import { ensureAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const canvas = document.getElementById('pitch');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

bindInput(canvas);

const match = createMatch(seed);
const crowd = makeCrowd(seed);

if (shot) applyShotPreset(match, shot);

// Any first gesture unlocks audio (browsers block it before interaction).
window.addEventListener('pointerdown', ensureAudio, { once: true });
window.addEventListener('keydown', ensureAudio, { once: true });

// The input API the match reads each tick.
const inputApi = { wasPressed, moveVector, isSprinting, mouse };

// Expose the match for headless play-tests and debugging.
window.__game = {
  match,
  keys,
  mouse,
  forceGoal(team) {
    match.score[team] += 1;
    match.lastGoal = team;
    match.phase = 'goal';
    match.goalTimer = 1000;
  },
  setClock(seconds) { match.clock = seconds; },
  state() {
    return {
      phase: match.phase,
      score: { ...match.score },
      clock: match.clock,
      ball: {
        x: match.ball.x, y: match.ball.y,
        vx: match.ball.vx, vy: match.ball.vy,
      },
      controlled: match.controlled ? match.controlled.name : null,
      controlledPos: match.controlled
        ? { x: Math.round(match.controlled.x), y: Math.round(match.controlled.y) }
        : null,
      stats: { ...match.stats },
    };
  },
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  // The real mouse only takes over the aim once it has actually moved,
  // so a screenshot preset keeps its aim line.
  if (mouse.moved) {
    match.mouse.x = mouse.x;
    match.mouse.y = mouse.y;
    match.mouse.moved = true;
  }
  updateMatch(match, inputApi, dt);
  render(ctx, match, crowd, now);
  endFrameInput();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
