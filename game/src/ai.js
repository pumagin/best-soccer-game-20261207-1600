// Sunset Strikers — the brains of the eleven players you do not control.
// Simple but real: the nearest Shark hunts the ball, a Shark with the ball
// dribbles at your goal and shoots in range, keepers guard their line, and
// your own Foxes hold a shape and offer passing lanes.
import {
  GOAL_MOUTH, PITCH, PLAYER_R, SHOOT_POWER,
} from './config.js';
import { kickBall, steerPlayer } from './physics.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestTo(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { player: best, dist: bestD };
}

/** Where a player stands when the team does not have the ball, by role. */
function defensiveSpot(p, ball) {
  const dir = p.team === 'home' ? 1 : -1;
  const shift = (ball.x - (PITCH.x + PITCH.w / 2)) / PITCH.w;
  const pull = 0.22 * shift * dir;
  const fx = Math.max(0.05, Math.min(0.9, (p.homeX - PITCH.x) / PITCH.w + pull));
  const x = PITCH.x + fx * PITCH.w;
  const fy = (p.homeY - PITCH.y) / PITCH.h;
  const y = PITCH.y + Math.max(0.08, Math.min(0.92, fy + (ball.y - (PITCH.y + PITCH.h / 2)) / PITCH.h * 0.28)) * PITCH.h;
  return { x, y };
}

function ownGoal(p) {
  const cy = PITCH.y + PITCH.h / 2;
  return p.team === 'home'
    ? { x: PITCH.x + 14, y: cy }
    : { x: PITCH.x + PITCH.w - 14, y: cy };
}

function attackGoal(p) {
  const cy = PITCH.y + PITCH.h / 2;
  return p.team === 'home'
    ? { x: PITCH.x + PITCH.w + 10, y: cy }
    : { x: PITCH.x - 10, y: cy };
}

/** The keeper shuffles along his line, tracking the ball, and rushes out. */
export function updateKeeper(p, ball, dt) {
  const goal = ownGoal(p);
  const ballDist = dist(p.x, p.y, ball.x, ball.y);
  let tx = goal.x;
  let ty = goal.y + (ball.y - goal.y) * 0.45;
  let speed = 200;
  if (ballDist < 200 && ball.lastTouch !== p.team) {
    // Rush the shooter.
    tx = ball.x;
    ty = ball.y;
    speed = 300;
  }
  ty = Math.max(goal.y - GOAL_MOUTH / 2 - 20, Math.min(goal.y + GOAL_MOUTH / 2 + 20, ty));
  steerPlayer(p, tx, ty, dt, speed);
}

/**
 * One AI outfield player. `controlled` is the Fox the human drives (skipped).
 * Returns 'shot' when this player shoots, so the match can count it.
 */
export function updateAiPlayer(p, ball, home, away, dt, controlled) {
  if (p === controlled) return null;
  if (p.role === 'GK') {
    updateKeeper(p, ball, dt);
    return null;
  }
  const mine = p.team === 'home' ? home : away;
  const theirs = p.team === 'home' ? away : home;
  const hasBall = ball.lastTouch === p.team
    && dist(p.x, p.y, ball.x, ball.y) < PLAYER_R + 26;
  const { player: closestMate } = nearestTo(mine, ball.x, ball.y);
  const { player: closestFoe, dist: foeDist } = nearestTo(theirs, ball.x, ball.y);
  const goal = attackGoal(p);
  const goalDist = dist(p.x, p.y, goal.x, goal.y);

  if (p.team === 'away') {
    // Sharks: the nearest hunts, the rest hold a compact shape.
    if (hasBall) {
      // Dribble at the goal; shoot once inside range, earlier if pressed.
      const shootRange = foeDist < 60 ? 330 : 260;
      if (goalDist < shootRange && p.kickCooldown <= 0) {
        const jitter = (goal.y - PITCH.y - PITCH.h / 2) * 0.3;
        const aimY = PITCH.y + PITCH.h / 2 + (Math.random() - 0.5) * GOAL_MOUTH * 0.7 + jitter * 0.2;
        kickBall(p, ball, goal.x, aimY, SHOOT_POWER * (0.9 + Math.random() * 0.15), 120);
        return 'shot';
      }
      steerPlayer(p, goal.x, goal.y + Math.sin(Date.now() / 700 + p.number) * 30, dt, 250);
      return null;
    }
    if (closestMate === p) {
      steerPlayer(p, ball.x, ball.y, dt, 300);
      return null;
    }
    const spot = defensiveSpot(p, ball);
    steerPlayer(p, spot.x, spot.y, dt, 215);
    return null;
  }

  // Foxes (not controlled): support. The nearest Fox presses when the
  // Sharks have it; the rest offer a lane up the pitch.
  if (ball.lastTouch === 'away') {
    if (closestMate === p) {
      steerPlayer(p, ball.x, ball.y, dt, 285);
    } else {
      const spot = defensiveSpot(p, ball);
      steerPlayer(p, spot.x, spot.y, dt, 210);
    }
    return null;
  }
  // Our ball: push up, spread wide, stay available for a pass.
  const dir = 1;
  const fx = Math.max(0.08, Math.min(0.92, (p.homeX - PITCH.x) / PITCH.w + 0.14 * dir));
  const tx = PITCH.x + fx * PITCH.w + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.15;
  const fy = (p.homeY - PITCH.y) / PITCH.h;
  const ty = PITCH.y + Math.max(0.08, Math.min(0.92, fy + (ball.y - (PITCH.y + PITCH.h / 2)) / PITCH.h * 0.2)) * PITCH.h;
  steerPlayer(p, tx, ty, dt, 220);
  return null;
}

/** The best teammate to pass to from `from`, in the direction of (`ax`, `ay`). */
export function bestPassTarget(from, mates, ax, ay) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === from) continue;
    const dx = m.x - from.x;
    const dy = m.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 560) continue;
    const align = (dx * ax + dy * ay) / (d || 1);
    const score = align * 2 - d / 400;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}
