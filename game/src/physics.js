// Sunset Strikers — the ball and the players as moving bodies.
// Pure movement and collisions: no match rules live here, only the pitch,
// the ball's flight and how a boot meets it.
import {
  BALL_FRICTION, BALL_MAX_SPEED, BALL_R, GOAL_DEPTH, GOAL_MOUTH,
  PITCH, PLAYER_ACCEL, PLAYER_R, PLAYER_SPEED, PLAYER_SPRINT,
} from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    spin: 0,
    z: 0, // height above the turf, for shots that rise
    vz: 0,
    lastTouch: null, // 'home' | 'away' | null
    speed() { return Math.hypot(this.vx, this.vy); },
  };
}

/** Create the eleven... ten outfield-and-keeper bodies for one team. */
export function makeSquad(team, formation, names) {
  return formation.map(([role, fx, fy], i) => {
    const homeSide = team.attackDir === 1;
    const x = homeSide
      ? PITCH.x + fx * PITCH.w
      : PITCH.x + (1 - fx) * PITCH.w;
    const y = PITCH.y + fy * PITCH.h;
    return {
      team: team.key,
      role,
      name: names[i],
      number: i + 1,
      x, y,
      homeX: x, homeY: y,
      vx: 0, vy: 0,
      faceX: team.attackDir, faceY: 0,
      stamina: 100,
      sprinting: false,
      kickCooldown: 0,
    };
  });
}

export function clampToPitch(p, margin = PLAYER_R) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
}

/** Steer a player toward a target at up to `speed`, with acceleration. */
export function steerPlayer(p, tx, ty, dt, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const ax = (dx / dist) * PLAYER_ACCEL;
    const ay = (dy / dist) * PLAYER_ACCEL;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) {
      p.vx = (p.vx / sp) * speed;
      p.vy = (p.vy / sp) * speed;
    }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (Math.hypot(p.vx, p.vy) > 20) {
    const sp = Math.hypot(p.vx, p.vy);
    p.faceX = p.vx / sp;
    p.faceY = p.vy / sp;
  }
  clampToPitch(p);
}

/** The controlled player runs exactly where the keys point. */
export function drivePlayer(p, mx, my, dt, sprint) {
  const top = sprint && p.stamina > 1 ? PLAYER_SPRINT : PLAYER_SPEED;
  p.sprinting = sprint && p.stamina > 1 && (mx !== 0 || my !== 0);
  const wantX = mx * top;
  const wantY = my * top;
  p.vx += (wantX - p.vx) * Math.min(1, 12 * dt);
  p.vy += (wantY - p.vy) * Math.min(1, 12 * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    p.faceX = mx / len;
    p.faceY = my / len;
  }
  clampToPitch(p);
}

function goalMouthY() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL_MOUTH / 2, bottom: cy + GOAL_MOUTH / 2 };
}

/**
 * Move the ball one step. Returns 'home' | 'away' when it crosses a goal
 * line inside the mouth, 'post' when it clips a post, or null.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / sp) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / sp) * BALL_MAX_SPEED;
  }
  // A rising shot comes back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  ball.spin += sp * dt * 0.02;

  const { top, bottom } = goalMouthY();
  const inMouth = ball.y > top + BALL_R && ball.y < bottom - BALL_R;
  const leftLine = PITCH.x;
  const rightLine = PITCH.x + PITCH.w;

  // Left goal: the Sharks' goal is on the left, the Foxes attack right,
  // so a ball over the left line is a Sharks goal, and vice versa.
  if (ball.x - BALL_R <= leftLine) {
    if (inMouth && ball.x < leftLine - GOAL_DEPTH * 0.4) return 'away';
    if (inMouth && ball.x - BALL_R < leftLine - GOAL_DEPTH) {
      ball.x = leftLine - GOAL_DEPTH + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.4;
    } else if (!inMouth) {
      // A post: bounce off the frame with a little randomness of angle.
      if (ball.y < top + BALL_R + 4 || ball.y > bottom - BALL_R - 4) {
        if (ball.vx < 0) { ball.vx = -ball.vx * 0.55; return 'post'; }
      }
      ball.x = leftLine + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.6;
    }
  }
  if (ball.x + BALL_R >= rightLine) {
    if (inMouth && ball.x > rightLine + GOAL_DEPTH * 0.4) return 'home';
    if (inMouth && ball.x + BALL_R > rightLine + GOAL_DEPTH) {
      ball.x = rightLine + GOAL_DEPTH - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.4;
    } else if (!inMouth) {
      if (ball.y < top + BALL_R + 4 || ball.y > bottom - BALL_R - 4) {
        if (ball.vx > 0) { ball.vx = -ball.vx * 0.55; return 'post'; }
      }
      ball.x = rightLine - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
  }
  if (ball.y - BALL_R < PITCH.y) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.62;
  }
  if (ball.y + BALL_R > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }
  return null;
}

/**
 * A player meeting the ball: dribble it when slow, or trap a fast ball.
 * Returns true when contact happened.
 */
export function playerBallContact(p, ball, dt) {
  const dx = ball.x - p.x;
  const dy = ball.y - p.y;
  const dist = Math.hypot(dx, dy);
  const minDist = PLAYER_R + BALL_R + 2;
  if (dist >= minDist || ball.z > 26) return false;
  const nx = dist > 0.001 ? dx / dist : p.faceX;
  const ny = dist > 0.001 ? dy / dist : p.faceY;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const playerSpeed = Math.hypot(p.vx, p.vy);
  if (ballSpeed < 260 || playerSpeed > ballSpeed * 0.5) {
    // Dribble: the ball is nudged ahead of the boot and kept close.
    // Never let it outrun the dribbler, or it rolls away from its own feet.
    const push = 300;
    ball.vx += (p.vx * 0.9 + nx * push * 0.35) * dt * 4;
    ball.vy += (p.vy * 0.9 + ny * push * 0.35) * dt * 4;
    const newSpeed = Math.hypot(ball.vx, ball.vy);
    const cap = playerSpeed + 120;
    if (newSpeed > cap) {
      ball.vx = (ball.vx / newSpeed) * cap;
      ball.vy = (ball.vy / newSpeed) * cap;
    }
    ball.x = p.x + nx * minDist;
    ball.y = p.y + ny * minDist;
    ball.lastTouch = p.team;
  } else {
    // Trap: kill most of the ball's speed on first touch.
    ball.vx *= 0.25;
    ball.vy *= 0.25;
    ball.x = p.x + nx * minDist;
    ball.y = p.y + ny * minDist;
    ball.lastTouch = p.team;
  }
  return true;
}

/** Keep two players from standing inside each other. */
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = PLAYER_R * 2 - 4;
  if (dist >= min || dist < 0.001) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const push = (min - dist) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  clampToPitch(a);
  clampToPitch(b);
}

/** Kick the ball from `p` toward (`tx`, `ty`) with `power`; a shot rises. */
export function kickBall(p, ball, tx, ty, power, lift = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * power;
  ball.vy = (dy / dist) * power;
  ball.vz = lift;
  ball.lastTouch = p.team;
  p.kickCooldown = 0.25;
}
