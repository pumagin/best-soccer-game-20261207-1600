// Sunset Strikers — everything the eye sees, drawn on one canvas.
// The pitch under a sunset sky: striped turf, chalk lines, two goals with
// nets, a dotted crowd that jumps when a goal goes in, shadows, particles
// and the scoreboard. Screens (menu, pause, goal, full time) are drawn here
// too, so a screenshot always shows the game's own code at work.
import {
  BALL_R, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS, PITCH, PLAYER_R,
  TEAMS, VIEW_H, VIEW_W,
} from './config.js';

const STRIPES = 12;
const CROWD_COLORS = ['#ffd166', '#ef476f', '#8ecae6', '#f4f1de', '#90be6d', '#f9c74f', '#ffffff', '#ff9f1c'];

// A seeded crowd, so the same seed draws the same stands every run.
export function makeCrowd(seed) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const dots = [];
  const ring = (x0, y0, x1, y1, step) => {
    for (let y = y0; y < y1; y += step) {
      for (let x = x0; x < x1; x += step) {
        dots.push({
          x: x + next() * 6, y: y + next() * 5,
          c: CROWD_COLORS[Math.floor(next() * CROWD_COLORS.length)],
          ph: next() * Math.PI * 2,
        });
      }
    }
  };
  ring(28, 26, VIEW_W - 28, 78, 15); // top stand
  ring(28, VIEW_H - 78, VIEW_W - 28, VIEW_H - 26, 15); // bottom stand
  ring(16, 96, 78, VIEW_H - 96, 15); // left stand
  ring(VIEW_W - 78, 96, VIEW_W - 16, VIEW_H - 96, 15); // right stand
  return dots;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, crowd, now, celebrating) {
  // Sunset gradient sky above and below the stands.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#2b1a4d');
  sky.addColorStop(0.45, '#7c2d5e');
  sky.addColorStop(1, '#e85d3d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlight glow.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#fff8d6';
  ctx.beginPath();
  ctx.ellipse(180, 60, 260, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(VIEW_W - 180, 60, 260, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Stands.
  ctx.fillStyle = '#241a3a';
  roundRect(ctx, 12, 12, VIEW_W - 24, 72, 12);
  ctx.fill();
  roundRect(ctx, 12, VIEW_H - 84, VIEW_W - 24, 72, 12);
  ctx.fill();
  roundRect(ctx, 8, 92, 72, VIEW_H - 184, 12);
  ctx.fill();
  roundRect(ctx, VIEW_W - 80, 92, 72, VIEW_H - 184, 12);
  ctx.fill();
  // The crowd: dots that hop together while a goal is celebrated.
  for (const d of crowd) {
    const hop = celebrating ? Math.abs(Math.sin(now / 130 + d.ph)) * 7 : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - hop, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359436';
    ctx.fillRect(x + (w / STRIPES) * i, y, w / STRIPES + 1, h);
  }
  // Touchline border.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes and penalty arcs, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), y + h / 2 - 150, 150, 300);
    ctx.strokeRect(Math.min(bx, bx + dir * 62), y + h / 2 - 88, 62, 176);
    ctx.beginPath();
    ctx.arc(bx + dir * 108, y + h / 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + dir * 108, y + h / 2, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const cy = PITCH.y + PITCH.h / 2;
  const top = cy - GOAL_MOUTH / 2;
  const gx = side === 'left' ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
  const gw = GOAL_DEPTH;
  // Net, drawn as a fine mesh.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(gx, top, gw, GOAL_MOUTH);
  ctx.strokeStyle = 'rgba(120,120,120,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(gx + (gw / 5) * i, top);
    ctx.lineTo(gx + (gw / 5) * i, top + GOAL_MOUTH);
    ctx.stroke();
  }
  for (let i = 1; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(gx, top + (GOAL_MOUTH / 9) * i);
    ctx.lineTo(gx + gw, top + (GOAL_MOUTH / 9) * i);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.fillStyle = '#f8f8f8';
  ctx.fillRect(gx - 3, top - 4, gw + 6, 7);
  ctx.fillRect(gx - 3, top + GOAL_MOUTH - 3, gw + 6, 7);
  const postX = side === 'left' ? gx - 3 : gx + gw - 4;
  ctx.fillRect(postX, top - 4, 7, GOAL_MOUTH + 8);
}

function drawShadow(ctx, x, y, r, lift) {
  ctx.save();
  ctx.globalAlpha = Math.max(0.08, 0.28 - lift * 0.002);
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.55, r * (1 - lift * 0.002), r * 0.42 * (1 - lift * 0.002), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, p, isControlled, now) {
  const team = TEAMS[p.team];
  drawShadow(ctx, p.x, p.y, PLAYER_R, 0);
  // Direction tick: where the player faces.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * (PLAYER_R + 2), p.y + p.faceY * (PLAYER_R + 2));
  ctx.lineTo(p.x + p.faceX * (PLAYER_R + 10), p.y + p.faceY * (PLAYER_R + 10));
  ctx.stroke();
  // Body: shirt circle with a darker ring, shorts arc below.
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 3, 7.5, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 8);
  // Name tag for the keeper and the controlled player.
  if (p.role === 'GK' || isControlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(p.name, p.x, p.y - PLAYER_R - 12);
  }
  if (isControlled) {
    // Pulsing ring plus a stamina arc under the controlled Fox.
    const pulse = 3 + Math.sin(now / 240) * 1.5;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 6 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = p.stamina < 25 ? '#ff5a3c' : '#7CFC9A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 11, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z || 0;
  drawShadow(ctx, ball.x, ball.y, BALL_R, lift);
  const bx = ball.x;
  const by = ball.y - lift * 0.55;
  const r = BALL_R + lift * 0.02;
  ctx.fillStyle = '#fdfdfd';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Pentagon patches that spin with the ball, so it reads at speed.
  ctx.fillStyle = '#222';
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ball.spin);
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    if (pt.shape === 'confetti') {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawAim(ctx, from, mouse, show) {
  if (!show) return;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(255,209,102,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(mouse.x, mouse.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(mouse.x, mouse.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  const w = 420;
  const h = 52;
  const x = (VIEW_W - w) / 2;
  const y = 14;
  ctx.save();
  ctx.fillStyle = 'rgba(12,10,28,0.85)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('FOX', x + 52, y + h / 2);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${state.score.home}  :  ${state.score.away}`, x + w / 2, y + h / 2 + 1);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('SHK', x + w - 52, y + h / 2);
  // Clock chip on the right of the board, opaque so the crowd never shows through.
  ctx.fillStyle = 'rgba(12,10,28,0.92)';
  roundRect(ctx, x + w + 10, y, 86, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = state.clock <= 10 && state.phase === 'play' ? '#ff5a3c' : '#fff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(fmtClock(state.clock), x + w + 53, y + h / 2 + 1);
  ctx.restore();
}

function drawHints(ctx, phase) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = 'WASD / Arrows — move    •    SHIFT — sprint    •    SPACE / CLICK — shoot toward the mouse    •    X — pass    •    P — pause    •    M — mute';
  ctx.font = '13px system-ui, sans-serif';
  const tw = ctx.measureText(label).width;
  // A dark pill centred in the bottom stand, so the hint never clips the edge.
  ctx.fillStyle = 'rgba(12,10,28,0.72)';
  roundRect(ctx, VIEW_W / 2 - tw / 2 - 14, VIEW_H - 62, tw + 28, 26, 13);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  if (phase === 'play') {
    ctx.fillText(label, VIEW_W / 2, VIEW_H - 49);
  }
  ctx.restore();
}

function centrePanel(ctx, w, h, alpha = 0.88) {
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.save();
  ctx.fillStyle = `rgba(14,11,32,${alpha})`;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  return { x, y, w, h };
}

function drawMenu(ctx, state) {
  centrePanel(ctx, 640, 420);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', cx, 218);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Ember Foxes  vs  Azure Sharks  —  a two-minute derby at dusk', cx, 258);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('You are the Foxes, in red, attacking to the right.', cx, 296);
  ctx.fillText('Move with WASD or the arrow keys. SPACE or a mouse click shoots', cx, 324);
  ctx.fillText('toward the mouse. X passes to a teammate. SHIFT sprints.', cx, 348);
  ctx.fillText('The nearest Fox to the ball is yours — switch by chasing play.', cx, 372);
  // Kick-off button.
  const bw = 260;
  const bh = 54;
  const bx = cx - bw / 2;
  const by = 404;
  ctx.fillStyle = '#e8491d';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('KICK OFF  ▶', cx, by + bh / 2 + 1);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('or press ENTER', cx, 486);
  state.buttons = [{ id: 'kickoff', x: bx, y: by, w: bw, h: bh }];
}

function drawPause(ctx, state) {
  centrePanel(ctx, 420, 220);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.fillText('PAUSED', cx, 320);
  ctx.fillStyle = '#fff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('P or ESC to resume  •  R to restart the match', cx, 366);
  ctx.fillText('M to mute the sound', cx, 394);
  state.buttons = [];
}

function drawGoalBanner(ctx, state) {
  const scorer = state.lastGoal === 'home' ? TEAMS.home : TEAMS.away;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = 0.95;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = scorer.shirt;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 8;
  const label = `GOAL!  ${scorer.name.toUpperCase()}`;
  ctx.strokeText(label, VIEW_W / 2, 150);
  ctx.fillText(label, VIEW_W / 2, 150);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${TEAMS.home.short} ${state.score.home} — ${state.score.away} ${TEAMS.away.short}`, VIEW_W / 2, 204);
  ctx.restore();
}

function drawEnd(ctx, state) {
  centrePanel(ctx, 640, 430);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const { home, away } = state.score;
  const result = home > away ? 'FOXES WIN!' : home < away ? 'SHARKS WIN!' : 'A DRAW!';
  const resultColor = home > away ? '#ffd166' : home < away ? '#6fb1ff' : '#fff';
  ctx.fillStyle = resultColor;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(result, cx, 208);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${TEAMS.home.name}  ${home} — ${away}  ${TEAMS.away.name}`, cx, 272);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Full time at the sunset ground.  Shots: Foxes ${state.stats.shotsHome} — Sharks ${state.stats.shotsAway}.`, cx, 322);
  ctx.fillText('Goals change games. Come back and take the derby.', cx, 350);
  const bw = 280;
  const bh = 54;
  const bx = cx - bw / 2;
  const by = 396;
  ctx.fillStyle = '#e8491d';
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PLAY AGAIN  ↻', cx, by + bh / 2 + 1);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('or press ENTER', cx, 478);
  state.buttons = [{ id: 'again', x: bx, y: by, w: bw, h: bh }];
}

/** Draw one frame. `state` is the match object from game.js. */
export function render(ctx, state, crowd, now) {
  const celebrating = state.phase === 'goal';
  drawBackdrop(ctx, crowd, now, celebrating);
  drawPitch(ctx);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
  // Aim line under the players so it never hides the ball.
  if (state.phase === 'play') {
    drawAim(ctx, state.controlled, state.mouse, state.mouse.moved);
  }
  for (const p of [...state.away, ...state.home]) {
    drawPlayer(ctx, p, p === state.controlled, now);
  }
  drawBall(ctx, state.ball);
  drawParticles(ctx, state.particles);
  drawScoreboard(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'paused') drawPause(ctx, state);
  if (state.phase === 'goal') drawGoalBanner(ctx, state);
  if (state.phase === 'end') drawEnd(ctx, state);
  if (state.phase === 'play' || state.phase === 'goal') drawHints(ctx, state.phase);
  // A short-lived toast, e.g. for mute toggles.
  if (state.messageTimer > 0) {
    ctx.save();
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(state.message).width;
    ctx.fillStyle = 'rgba(12,10,28,0.8)';
    roundRect(ctx, VIEW_W - tw - 34, 84, tw + 24, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(state.message, VIEW_W - 22, 99);
    ctx.restore();
  }
  // Match length note, for the record.
  void MATCH_SECONDS;
}
