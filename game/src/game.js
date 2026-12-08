// Sunset Strikers — the match itself: phases, the clock, goals, kick-offs,
// stamina, shooting and passing, and the particles that celebrate a goal.
// Physics lives in physics.js, brains in ai.js, pixels in render.js.
import {
  BALL_R, FORMATION, GOAL_CELEBRATION_MS, KICKOFF_FREEZE_MS,
  MATCH_SECONDS, PASS_POWER, PITCH, PLAYER_NAMES, PLAYER_R,
  SHOOT_POWER, STAMINA_DRAIN, STAMINA_MAX, STAMINA_REGEN,
  STAMINA_SHOOT_MIN, TEAMS,
} from './config.js';
import {
  playClick, playCrowdCheer, playKick, playPass, playPost, playWhistle,
  toggleMute,
} from './audio.js';
import { bestPassTarget, updateAiPlayer } from './ai.js';
import {
  drivePlayer, kickBall, makeBall, makeSquad, playerBallContact,
  separatePlayers, stepBall,
} from './physics.js';

export function createMatch(seed = 7) {
  const home = makeSquad(TEAMS.home, FORMATION, PLAYER_NAMES.home);
  const away = makeSquad(TEAMS.away, FORMATION, PLAYER_NAMES.away);
  return {
    phase: 'menu', // menu | play | goal | paused | end
    phaseBeforePause: 'play',
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    stats: { shotsHome: 0, shotsAway: 0, passes: 0 },
    home,
    away,
    ball: makeBall(),
    controlled: home[4],
    mouse: { x: 0, y: 0, moved: false },
    particles: [],
    lastGoal: null,
    goalTimer: 0,
    kickoffTimer: 0,
    kickoffTeam: 'home',
    seed,
    buttons: [],
    message: '',
    messageTimer: 0,
  };
}

function resetPositions(state, kickoffTeam) {
  for (const p of state.home) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.stamina = STAMINA_MAX;
  }
  for (const p of state.away) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.stamina = STAMINA_MAX;
  }
  state.ball = makeBall();
  // Kick-off: the ball sits at the centre spot, the kicking team's
  // forward beside it, everyone else in shape.
  const kickers = kickoffTeam === 'home' ? state.home : state.away;
  const kicker = kickers[4];
  kicker.x = state.ball.x + (kickoffTeam === 'home' ? -20 : 20);
  kicker.y = state.ball.y;
  state.ball.lastTouch = kickoffTeam;
  state.controlled = kickoffTeam === 'home' ? kicker : state.home[4];
}

export function startMatch(state) {
  state.score = { home: 0, away: 0 };
  state.stats = { shotsHome: 0, shotsAway: 0, passes: 0 };
  state.clock = MATCH_SECONDS;
  state.lastGoal = null;
  state.particles = [];
  state.kickoffTeam = 'home';
  resetPositions(state, 'home');
  state.phase = 'play';
  state.kickoffTimer = KICKOFF_FREEZE_MS;
  playWhistle(1);
}

function burstConfetti(state, x, y, teamKey) {
  const colors = teamKey === 'home'
    ? ['#e8491d', '#ffd166', '#fff3e0', '#ff8c42']
    : ['#1e6fd9', '#8ecae6', '#ffffff', '#90e0ef'];
  for (let i = 0; i < 220; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 420;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 160,
      life: 0, maxLife: 1.8 + Math.random() * 1.4,
      size: 4 + Math.random() * 6,
      color: colors[i % colors.length],
      shape: 'confetti',
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 12,
    });
  }
}

function burstGrass(state, x, y) {
  for (let i = 0; i < 8; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 140,
      vy: -40 - Math.random() * 120,
      life: 0, maxLife: 0.5,
      size: 2 + Math.random() * 2,
      color: '#2f7d2f',
      shape: 'dot',
      rot: 0, vr: 0,
    });
  }
}

function onGoal(state, teamKey) {
  state.score[teamKey] += 1;
  state.lastGoal = teamKey;
  state.phase = 'goal';
  state.goalTimer = GOAL_CELEBRATION_MS;
  const gx = teamKey === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  burstConfetti(state, gx, PITCH.y + PITCH.h / 2, teamKey);
  playCrowdCheer();
  playWhistle(1);
}

function endMatch(state) {
  state.phase = 'end';
  state.particles = [];
  playWhistle(3);
}

function nearestHomeToBall(state) {
  let best = state.home[0];
  let bestD = Infinity;
  for (const p of state.home) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function shoot(state, p) {
  const goal = { x: PITCH.x + PITCH.w + 12, y: PITCH.y + PITCH.h / 2 };
  let tx = goal.x;
  let ty = goal.y;
  if (state.mouse.moved) {
    // Aim where the mouse points, so a click can pick a corner.
    tx = state.mouse.x;
    ty = state.mouse.y;
    // A click on your own half is a clearance, not a shot at your keeper.
    if (tx < state.ball.x - 40) { tx = goal.x; ty = goal.y + (state.mouse.y - (PITCH.y + PITCH.h / 2)) * 0.4; }
  }
  const tired = p.stamina < STAMINA_SHOOT_MIN;
  const power = SHOOT_POWER * (tired ? 0.62 : 0.85 + (p.stamina / STAMINA_MAX) * 0.3);
  const lift = 90 + Math.random() * 90;
  kickBall(p, state.ball, tx, ty, power, lift);
  state.stats.shotsHome += 1;
  playKick(1);
  burstGrass(state, state.ball.x, state.ball.y);
}

function passBall(state, p) {
  const ax = state.mouse.moved ? state.mouse.x - p.x : p.faceX;
  const ay = state.mouse.moved ? state.mouse.y - p.y : p.faceY;
  const len = Math.hypot(ax, ay) || 1;
  const target = bestPassTarget(p, state.home, ax / len, ay / len);
  if (!target) return;
  // Lead the runner: aim a touch ahead of where they are going.
  const tx = target.x + target.vx * 0.35;
  const ty = target.y + target.vy * 0.35;
  kickBall(p, state.ball, tx, ty, PASS_POWER, 0);
  state.stats.passes += 1;
  playPass();
  burstGrass(state, state.ball.x, state.ball.y);
}

function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.life += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 480 * dt;
    pt.vx *= Math.max(0, 1 - 1.2 * dt);
    pt.rot += pt.vr * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life < pt.maxLife);
}

/** One tick of the match. `input` is the shared input module. */
export function updateMatch(state, input, dt) {
  // Edge-triggered keys, handled whatever the phase.
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (input.wasPressed('m')) {
    state.message = toggleMute() ? 'Sound off' : 'Sound on';
    state.messageTimer = 1.6;
  }
  if (state.phase === 'menu') {
    if (input.wasPressed('Enter') || input.mouse.clicked) {
      const b = state.buttons.find((btn) => btn.id === 'kickoff');
      const hit = b && input.mouse.x >= b.x && input.mouse.x <= b.x + b.w
        && input.mouse.y >= b.y && input.mouse.y <= b.y + b.h;
      if (input.wasPressed('Enter') || hit) {
        playClick();
        startMatch(state);
      }
    }
    return;
  }
  if (state.phase === 'end') {
    if (input.wasPressed('Enter') || input.wasPressed('r') || input.mouse.clicked) {
      const b = state.buttons.find((btn) => btn.id === 'again');
      const hit = b && input.mouse.x >= b.x && input.mouse.x <= b.x + b.w
        && input.mouse.y >= b.y && input.mouse.y <= b.y + b.h;
      if (input.wasPressed('Enter') || input.wasPressed('r') || hit) {
        playClick();
        startMatch(state);
      }
    }
    return;
  }
  if (state.phase === 'paused') {
    if (input.wasPressed('p') || input.wasPressed('Escape')) {
      state.phase = state.phaseBeforePause;
      playClick();
    } else if (input.wasPressed('r')) {
      startMatch(state);
    }
    return;
  }
  if (state.phase === 'goal') {
    state.goalTimer -= dt * 1000;
    updateParticles(state, dt);
    if (state.goalTimer <= 0) {
      state.kickoffTeam = state.lastGoal === 'home' ? 'away' : 'home';
      resetPositions(state, state.kickoffTeam);
      state.phase = 'play';
      state.kickoffTimer = KICKOFF_FREEZE_MS;
    }
    return;
  }

  // Phase 'play'.
  if (input.wasPressed('p') || input.wasPressed('Escape')) {
    state.phaseBeforePause = 'play';
    state.phase = 'paused';
    playClick();
    return;
  }
  if (input.wasPressed('r')) {
    startMatch(state);
    return;
  }

  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    endMatch(state);
    return;
  }
  if (state.kickoffTimer > 0) state.kickoffTimer -= dt * 1000;

  // The human drives the Fox nearest the ball; the switch follows play.
  const want = nearestHomeToBall(state);
  if (want !== state.controlled && state.kickoffTimer <= 0) {
    state.controlled = want;
  }
  const ctrl = state.controlled;
  const mv = input.moveVector();
  const sprint = input.isSprinting();
  drivePlayer(ctrl, mv.x, mv.y, dt, sprint);
  if (ctrl.sprinting) {
    ctrl.stamina = Math.max(0, ctrl.stamina - STAMINA_DRAIN * dt);
  } else {
    ctrl.stamina = Math.min(STAMINA_MAX, ctrl.stamina + STAMINA_REGEN * dt);
  }
  ctrl.kickCooldown = Math.max(0, ctrl.kickCooldown - dt);

  // Shoot (Space or a click) and pass (X) — only when the ball is at your feet.
  // The reach is a little generous so a sprinting dribble still counts.
  const nearBall = Math.hypot(ctrl.x - state.ball.x, ctrl.y - state.ball.y) < PLAYER_R + BALL_R + 30;
  if (nearBall && ctrl.kickCooldown <= 0 && state.kickoffTimer <= 0) {
    if (input.wasPressed(' ') || input.mouse.clicked) shoot(state, ctrl);
    else if (input.wasPressed('x')) passBall(state, ctrl);
  }

  // Everyone else thinks.
  for (const p of state.home) {
    if (p !== ctrl) updateAiPlayer(p, state.ball, state.home, state.away, dt, ctrl);
  }
  for (const p of state.away) {
    const shot = updateAiPlayer(p, state.ball, state.home, state.away, dt, ctrl);
    if (shot === 'shot') state.stats.shotsAway += 1;
  }

  // Contacts, then the ball.
  const all = [...state.home, ...state.away];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) separatePlayers(all[i], all[j]);
  }
  for (const p of all) {
    playerBallContact(p, state.ball, dt);
    p.kickCooldown = Math.max(0, (p.kickCooldown || 0) - dt);
  }
  const goalEvent = stepBall(state.ball, dt);
  if (goalEvent === 'home' || goalEvent === 'away') {
    onGoal(state, goalEvent);
  } else if (goalEvent === 'post') {
    playPost();
  }
  updateParticles(state, dt);
}

/** Deterministic scene presets for screenshots, driven by ?shot=. */
export function applyShotPreset(state, preset) {
  if (preset === 'play' || preset === 'goal' || preset === 'end') {
    startMatch(state);
  }
  if (preset === 'play') {
    state.score = { home: 1, away: 0 };
    state.clock = 72;
    state.ball.x = PITCH.x + PITCH.w * 0.58;
    state.ball.y = PITCH.y + PITCH.h * 0.45;
    state.ball.vx = 90;
    state.ball.vy = 30;
    state.ball.lastTouch = 'home';
    // The controlled Fox is right on the ball, a Shark closing in to press.
    state.home[4].x = state.ball.x - 44;
    state.home[4].y = state.ball.y + 14;
    state.away[1].x = state.ball.x + 58;
    state.away[1].y = state.ball.y - 34;
    state.away[3].x = PITCH.x + PITCH.w * 0.52;
    state.away[3].y = PITCH.y + PITCH.h * 0.62;
    state.controlled = state.home[4];
    state.mouse = { x: PITCH.x + PITCH.w - 40, y: PITCH.y + PITCH.h / 2 - 30, moved: true };
    state.kickoffTimer = 0;
  } else if (preset === 'goal') {
    state.score = { home: 2, away: 1 };
    state.clock = 48;
    state.phase = 'goal';
    state.lastGoal = 'home';
    state.goalTimer = 2000;
    burstConfetti(state, PITCH.x + PITCH.w, PITCH.y + PITCH.h / 2, 'home');
  } else if (preset === 'end') {
    state.score = { home: 3, away: 2 };
    state.clock = 0;
    state.phase = 'end';
    state.stats = { shotsHome: 7, shotsAway: 5, passes: 14 };
  }
}
