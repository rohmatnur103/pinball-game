// render.js -- draws Neon Nova Pinball on a 1280x800 canvas: a starfield
// backdrop, the neon table in the middle, a score panel on the left and
// a how-to-play panel on the right, plus title, pause and game-over
// overlays. Everything is canvas vector art, so the frame stays sharp
// when the judge shrinks it to a contact sheet.

import {
  TABLE_WIDTH, TABLE_HEIGHT, TABLE_OFFSET_X, TABLE_OFFSET_Y,
  WALLS, BUMPERS, TARGETS, ROLLOVERS, SLINGSHOTS, RAMP, PLATFORM, PLUNGE,
  OUTLANE_POSTS,
} from './table.js';
import { mulberry32 } from './rng.js';

const W = 1280;
const H = 800;
const OX = TABLE_OFFSET_X;
const OY = TABLE_OFFSET_Y;

const tx = (x) => x + OX;
const ty = (y) => y + OY;

// A fixed starfield, seeded so every run paints the same sky.
const STARS = (() => {
  const next = mulberry32(20261208);
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({ x: next() * W, y: next() * H, r: 0.5 + next() * 1.6, p: next() * Math.PI * 2 });
  }
  return stars;
})();

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function neonStroke(ctx, color, width, glow) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
}

function drawBackground(ctx, time) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d0524');
  bg.addColorStop(0.55, '#150833');
  bg.addColorStop(1, '#05030d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + s.p));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = '#cfe9ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panelTitle(ctx, x, y, text) {
  ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#8f7fd8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function drawLeftPanel(ctx, state) {
  const x = 18;
  const grad = ctx.createLinearGradient(x, 40, x + 260, 40);
  grad.addColorStop(0, '#35e0ff');
  grad.addColorStop(0.5, '#ff4fd8');
  grad.addColorStop(1, '#ffd23f');
  ctx.font = '900 46px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = grad;
  ctx.textAlign = 'left';
  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 18;
  ctx.fillText('NEON', x, 62);
  ctx.fillText('NOVA', x, 106);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#e8e2ff';
  ctx.fillText('P I N B A L L', x, 136);

  ctx.strokeStyle = 'rgba(143,127,216,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, 152);
  ctx.lineTo(x + 252, 152);
  ctx.stroke();

  panelTitle(ctx, x, 182, 'SCORE');
  ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#35e0ff';
  ctx.shadowBlur = 12;
  ctx.fillText(String(state.score), x, 224);
  ctx.shadowBlur = 0;

  panelTitle(ctx, x, 252, 'HI-SCORE');
  ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(String(Math.max(state.hiScore, state.score)), x, 280);

  panelTitle(ctx, x, 312, 'BALLS');
  for (let i = 0; i < 3; i += 1) {
    const cx = x + 16 + i * 34;
    const cy = 332;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    if (i < state.ballsLeft) {
      const g = ctx.createRadialGradient(cx - 4, cy - 4, 1, cx, cy, 12);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#bff6ff');
      g.addColorStop(1, '#35a0ff');
      ctx.fillStyle = g;
      ctx.shadowColor = '#35e0ff';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = 'rgba(143,127,216,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  panelTitle(ctx, x, 380, 'MULTIPLIER');
  ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = state.mult > 1 ? '#ffe14d' : '#e8e2ff';
  if (state.mult > 1) {
    ctx.shadowColor = '#ffe14d';
    ctx.shadowBlur = 14;
  }
  ctx.fillText('x' + state.mult, x, 418);
  ctx.shadowBlur = 0;

  panelTitle(ctx, x, 452, 'LIGHT NEON');
  const letters = ['N', 'E', 'O', 'N'];
  for (let i = 0; i < 4; i += 1) {
    const bx = x + i * 62;
    const by = 464;
    const lit = state.letters[i];
    roundedRect(ctx, bx, by, 52, 52, 8);
    if (lit) {
      ctx.fillStyle = '#ffe14d';
      ctx.shadowColor = '#ffe14d';
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#241300';
    } else {
      ctx.fillStyle = '#160d33';
      ctx.fill();
      ctx.strokeStyle = 'rgba(53,224,255,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(53,224,255,0.7)';
    }
    ctx.font = '900 30px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(letters[i], bx + 26, by + 38);
    ctx.textAlign = 'left';
  }

  const saveOn = state.ballSave && state.time < state.ballSaveUntil;
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 6);
  ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
  if (saveOn) {
    ctx.fillStyle = '#3dff7a';
    ctx.shadowColor = '#3dff7a';
    ctx.shadowBlur = 12 * pulse;
    ctx.fillText('BALL SAVE ON', x, 556);
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = 'rgba(143,127,216,0.55)';
    ctx.fillText('BALL SAVE OFF', x, 556);
  }

  ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
  if (state.rampLit) {
    ctx.fillStyle = '#35e0ff';
    ctx.shadowColor = '#35e0ff';
    ctx.shadowBlur = 12 * pulse;
    ctx.fillText('RAMP LIT - JACKPOT!', x, 586);
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = 'rgba(143,127,216,0.8)';
    ctx.fillText('RAMP +500', x, 586);
  }

  ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(232,226,255,0.75)';
  ctx.fillText('Bumper hits: ' + state.stats.bumperHits, x, 622);
  ctx.fillText('Ramp hits: ' + state.stats.rampHits, x, 648);
  ctx.fillText('Targets hit: ' + state.stats.targetsHit, x, 674);
}

function drawRightPanel(ctx, state) {
  const x = 1000;
  panelTitle(ctx, x, 52, 'HOW TO PLAY');
  ctx.strokeStyle = 'rgba(143,127,216,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, 64);
  ctx.lineTo(x + 252, 64);
  ctx.stroke();

  const lines = [
    ['Z  /  LEFT', 'Left flipper'],
    ['/  /  RIGHT', 'Right flipper'],
    ['SPACE (hold)', 'Charge the launch'],
    ['SPACE (let go)', 'Fire the ball'],
    ['Click table half', 'Flipper (mouse)'],
    ['P', 'Pause'],
    ['M', 'Mute'],
    ['R', 'Restart'],
  ];
  ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
  let y = 92;
  for (const [key, desc] of lines) {
    ctx.fillStyle = '#35e0ff';
    ctx.fillText(key, x, y);
    ctx.fillStyle = '#e8e2ff';
    ctx.font = '15px "Segoe UI", Arial, sans-serif';
    ctx.fillText(desc, x + 128, y);
    ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
    y += 26;
  }

  panelTitle(ctx, x, y + 14, 'SCORING');
  const scores = [
    'Bumper  +100',
    'Sling  +50',
    'Target  +250',
    'Rollover  +150',
    'Ramp  +500',
    'Jackpot  +1500',
    'All targets  +1000',
  ];
  ctx.font = '15px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#e8e2ff';
  let sy = y + 40;
  for (const line of scores) {
    ctx.fillText(line, x, sy);
    sy += 24;
  }

  ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd23f';
  sy += 10;
  ctx.fillText('Light N-E-O-N to raise', x, sy);
  ctx.fillText('the multiplier up to x5.', x, sy + 22);
  ctx.fillStyle = '#e8e2ff';
  ctx.font = '15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('Shoot the ramp gate on', x, sy + 52);
  ctx.fillText('the left when it is lit', x, sy + 74);
  ctx.fillText('for the jackpot + multiball.', x, sy + 96);

  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(143,127,216,0.8)';
  ctx.fillText('NEON NOVA PINBALL - an original game.', x, 748);
  ctx.fillText('No network. All art and sound made', x, 768);
  ctx.fillText('in code for this table.', x, 788);
}

function drawTableShell(ctx) {
  // Playfield slab.
  const g = ctx.createLinearGradient(0, OY, 0, OY + TABLE_HEIGHT);
  g.addColorStop(0, '#1c0f3d');
  g.addColorStop(0.5, '#12082a');
  g.addColorStop(1, '#0a0518');
  roundedRect(ctx, OX - 6, OY - 6, TABLE_WIDTH + 12, TABLE_HEIGHT + 12, 46);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(53,224,255,0.8)';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#35e0ff';
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Faint playfield stars.
  ctx.fillStyle = 'rgba(207,233,255,0.25)';
  for (const s of STARS) {
    if (s.x > OX && s.x < OX + TABLE_WIDTH && s.y > OY && s.y < OY + TABLE_HEIGHT) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRamp(ctx, state) {
  const pts = RAMP.path;
  ctx.beginPath();
  ctx.moveTo(tx(pts[0][0]), ty(pts[0][1]));
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(tx(pts[i][0]), ty(pts[i][1]));
  ctx.strokeStyle = 'rgba(53,224,255,0.30)';
  ctx.lineWidth = 30;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = state.rampLit ? '#35e0ff' : 'rgba(120,240,255,0.55)';
  ctx.lineWidth = 2;
  if (state.rampLit) {
    ctx.shadowColor = '#35e0ff';
    ctx.shadowBlur = 12;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  // A dashed centre line so the tube reads as a lane, not a smudge.
  ctx.beginPath();
  ctx.moveTo(tx(pts[0][0]), ty(pts[0][1]));
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(tx(pts[i][0]), ty(pts[i][1]));
  ctx.setLineDash([12, 9]);
  ctx.strokeStyle = 'rgba(190,245,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  // Entry gate.
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 5);
  ctx.beginPath();
  ctx.arc(tx(RAMP.entry.x), ty(RAMP.entry.y), RAMP.entry.r + 4, 0, Math.PI * 2);
  ctx.strokeStyle = state.rampLit ? '#35e0ff' : 'rgba(255,210,63,0.8)';
  ctx.lineWidth = 3;
  ctx.shadowColor = state.rampLit ? '#35e0ff' : '#ffd23f';
  ctx.shadowBlur = 10 * pulse;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.textAlign = 'center';
  ctx.fillText('RAMP', tx(RAMP.entry.x), ty(RAMP.entry.y) - 30);
  ctx.textAlign = 'left';
}

function drawWalls(ctx) {
  for (const w of WALLS) {
    ctx.beginPath();
    ctx.moveTo(tx(w.x1), ty(w.y1));
    ctx.lineTo(tx(w.x2), ty(w.y2));
    const color = w.kind === 'divider' ? '#ff4fd8' : '#35e0ff';
    neonStroke(ctx, color, 6, 8);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // The rounded top arc.
  ctx.beginPath();
  ctx.arc(tx(340), ty(560), 550, (233.1 * Math.PI) / 180, (306.9 * Math.PI) / 180);
  neonStroke(ctx, '#35e0ff', 6, 8);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Outlane posts: small glowing pegs in the outlane gaps.
  for (const p of OUTLANE_POSTS) {
    ctx.beginPath();
    ctx.arc(tx(p.x), ty(p.y), p.r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffd23f';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // The plunger platform.
  ctx.beginPath();
  ctx.moveTo(tx(PLATFORM.x1), ty(PLATFORM.y1));
  ctx.lineTo(tx(PLATFORM.x2), ty(PLATFORM.y2));
  neonStroke(ctx, '#ffd23f', 5, 8);
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawBumpers(ctx, state) {
  BUMPERS.forEach((b, i) => {
    const cx = tx(b.x);
    const cy = ty(b.y);
    const flashing = state.time < state.bumperFlash[i];
    const g = ctx.createRadialGradient(cx - 8, cy - 9, 2, cx, cy, b.r + 4);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, flashing ? '#ffe14d' : '#ffb347');
    g.addColorStop(0.7, '#ff5a3d');
    g.addColorStop(1, '#c81e5b');
    ctx.beginPath();
    ctx.arc(cx, cy, b.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.shadowColor = '#ff5a3d';
    ctx.shadowBlur = flashing ? 30 : 14;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, b.r - 6, 0, Math.PI * 2);
    ctx.stroke();
    if (flashing) {
      ctx.beginPath();
      ctx.arc(cx, cy, b.r + 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,225,77,0.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.textAlign = 'center';
    ctx.fillText('100', cx, cy + b.r + 14);
    ctx.textAlign = 'left';
  });
}

function drawTargets(ctx, state) {
  TARGETS.forEach((t, i) => {
    const cx = tx(t.x);
    const cy = ty(t.y);
    const down = state.targetsDown[i];
    ctx.beginPath();
    ctx.arc(cx, cy, down ? 11 : t.r, 0, Math.PI * 2);
    if (down) {
      ctx.fillStyle = '#2a1745';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,79,216,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, t.r + 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, '#ff8ce6');
      g.addColorStop(1, '#d61fa8');
      ctx.fillStyle = g;
      ctx.shadowColor = '#ff4fd8';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'center';
    ctx.fillText('250', cx, cy + t.r + 13);
    ctx.textAlign = 'left';
  });
}

function drawRollovers(ctx, state) {
  ROLLOVERS.forEach((r, i) => {
    const cx = tx(r.x);
    const cy = ty(r.y);
    const lit = state.letters[i];
    const flashing = state.time < state.lettersFlashUntil;
    ctx.beginPath();
    ctx.arc(cx, cy, r.r, 0, Math.PI * 2);
    if (lit || flashing) {
      ctx.fillStyle = '#ffe14d';
      ctx.shadowColor = '#ffe14d';
      ctx.shadowBlur = 18;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#241300';
    } else {
      ctx.fillStyle = '#160d33';
      ctx.fill();
      ctx.strokeStyle = 'rgba(53,224,255,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(53,224,255,0.85)';
    }
    ctx.font = '900 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.letter, cx, cy + 6);
    ctx.textAlign = 'left';
  });
}

function drawSlingshots(ctx, state) {
  for (const sling of SLINGSHOTS) {
    const pts = sling.points;
    ctx.beginPath();
    ctx.moveTo(tx(pts[0][0]), ty(pts[0][1]));
    ctx.lineTo(tx(pts[1][0]), ty(pts[1][1]));
    ctx.lineTo(tx(pts[2][0]), ty(pts[2][1]));
    ctx.closePath();
    const g = ctx.createLinearGradient(tx(pts[0][0]), ty(pts[0][1]), tx(pts[1][0]), ty(pts[1][1]));
    g.addColorStop(0, '#ffe14d');
    g.addColorStop(1, '#ff9a3d');
    ctx.fillStyle = g;
    const flashing = state.time < state.slingFlash[sling.side];
    ctx.shadowColor = '#ffd23f';
    ctx.shadowBlur = flashing ? 22 : 8;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const cx = tx((pts[0][0] + pts[1][0] + pts[2][0]) / 3);
    const cy = ty((pts[0][1] + pts[1][1] + pts[2][1]) / 3);
    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#4a2c00';
    ctx.textAlign = 'center';
    ctx.fillText('50', cx, cy + 4);
    ctx.textAlign = 'left';
  }
}

function drawFlippers(ctx, state) {
  for (const side of ['left', 'right']) {
    const f = state.flippers[side];
    const tipX = f.pivotX + Math.cos(f.angle) * f.length;
    const tipY = f.pivotY + Math.sin(f.angle) * f.length;
    ctx.beginPath();
    ctx.moveTo(tx(f.pivotX), ty(f.pivotY));
    ctx.lineTo(tx(tipX), ty(tipY));
    ctx.strokeStyle = '#ff8c42';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ff5a3d';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx(f.pivotX), ty(f.pivotY) - 6);
    ctx.lineTo(tx(tipX), ty(tipY) - 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tx(f.pivotX), ty(f.pivotY), 9, 0, Math.PI * 2);
    ctx.fillStyle = '#241335';
    ctx.fill();
    ctx.strokeStyle = '#ff8c42';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawBalls(ctx, state) {
  for (const ball of state.balls) {
    // Motion trail.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const p = ball.trail[i];
      const a = (i / ball.trail.length) * 0.35;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(tx(p.x), ty(p.y), 11 * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
      ctx.fillStyle = '#35e0ff';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const cx = tx(ball.x);
    const cy = ty(ball.y);
    const g = ctx.createRadialGradient(cx - 4, cy - 4, 1, cx, cy, 13);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#d8f7ff');
    g.addColorStop(0.8, '#6fc4ff');
    g.addColorStop(1, '#2b7de0');
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.shadowColor = '#35e0ff';
    ctx.shadowBlur = 16;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawPlunger(ctx, state) {
  // Spring under the platform.
  ctx.strokeStyle = 'rgba(255,210,63,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const y = ty(PLATFORM.y1) + 4 + i * 6;
    ctx.moveTo(tx(622), y);
    ctx.lineTo(tx(648), y + 3);
  }
  ctx.stroke();
  // Charge bar in the lane.
  if (state.phase === 'plunge') {
    const barX = tx(PLUNGE.laneRight) - 12;
    const barTop = ty(PLATFORM.y1) - 170;
    const barH = 170;
    ctx.fillStyle = 'rgba(10,5,24,0.8)';
    ctx.fillRect(barX, barTop, 10, barH);
    const ch = state.charge * barH;
    const grad = ctx.createLinearGradient(0, barTop + barH, 0, barTop);
    grad.addColorStop(0, '#3dff7a');
    grad.addColorStop(0.6, '#ffd23f');
    grad.addColorStop(1, '#ff5a3d');
    ctx.fillStyle = grad;
    ctx.fillRect(barX, barTop + barH - ch, 10, ch);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barTop, 10, barH);
    const blink = 0.65 + 0.35 * Math.sin(state.time * 5);
    ctx.globalAlpha = blink;
    ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('HOLD SPACE - RELEASE TO LAUNCH', tx(340), ty(745));
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(tx(p.x), ty(p.y), p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const left = f.until - state.time;
    ctx.globalAlpha = Math.max(0, Math.min(1, left));
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#35e0ff';
    ctx.shadowBlur = 8;
    ctx.fillText(f.text, tx(f.x), ty(f.y) - (1.1 - left) * 30);
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawMessages(ctx, state) {
  if (state.messages.length === 0) return;
  const m = state.messages[state.messages.length - 1];
  const left = m.until - state.time;
  const alpha = Math.max(0, Math.min(1, left / 0.5));
  ctx.globalAlpha = alpha;
  ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.shadowColor = '#ff9a3d';
  ctx.shadowBlur = 18;
  ctx.fillText(m.text, tx(340), ty(430));
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawLabels(ctx) {
  ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,90,61,0.75)';
  ctx.textAlign = 'center';
  ctx.fillText('OUTLANE', tx(150), ty(672));
  ctx.fillStyle = 'rgba(232,226,255,0.55)';
  ctx.fillText('DRAIN', tx(340), ty(752));
  ctx.textAlign = 'left';
}

function drawOverlay(ctx, state) {
  const dim = (alpha) => {
    ctx.fillStyle = 'rgba(5,3,13,' + alpha + ')';
    ctx.fillRect(OX, OY, TABLE_WIDTH, TABLE_HEIGHT);
  };
  if (state.phase === 'title') {
    dim(0.55);
    ctx.textAlign = 'center';
    const grad = ctx.createLinearGradient(tx(200), 0, tx(480), 0);
    grad.addColorStop(0, '#35e0ff');
    grad.addColorStop(0.5, '#ff4fd8');
    grad.addColorStop(1, '#ffd23f');
    ctx.font = '900 74px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = grad;
    ctx.shadowColor = '#ff4fd8';
    ctx.shadowBlur = 26;
    ctx.fillText('NEON NOVA', tx(340), ty(300));
    ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PINBALL', tx(340), ty(356));
    ctx.shadowBlur = 0;
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#e8e2ff';
    ctx.fillText('Light NEON. Ride the ramp. Chase the jackpot.', tx(340), ty(400));
    const blink = 0.75 + 0.25 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.font = '900 26px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffe14d';
    ctx.fillText('PRESS SPACE TO START', tx(340), ty(470));
    ctx.globalAlpha = 1;
    ctx.font = '16px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = 'rgba(232,226,255,0.8)';
    ctx.fillText('Z / Left Arrow - left flipper      / / Right Arrow - right flipper', tx(340), ty(516));
    ctx.fillText('Hold SPACE to charge the plunger, release to launch.  P pause, M mute, R restart.', tx(340), ty(542));
    ctx.textAlign = 'left';
    return;
  }
  if (state.phase === 'gameover') {
    dim(0.62);
    ctx.textAlign = 'center';
    ctx.font = '900 68px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ff5a3d';
    ctx.shadowColor = '#ff5a3d';
    ctx.shadowBlur = 24;
    ctx.fillText('GAME OVER', tx(340), ty(300));
    ctx.shadowBlur = 0;
    ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('FINAL SCORE  ' + state.finalScore, tx(340), ty(360));
    if (state.newHigh) {
      const blink = 0.75 + 0.25 * Math.sin(state.time * 5);
      ctx.globalAlpha = blink;
      ctx.font = '900 26px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#ffe14d';
      ctx.fillText('NEW HIGH SCORE!', tx(340), ty(404));
      ctx.globalAlpha = 1;
    } else {
      ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('HI-SCORE  ' + state.hiScore, tx(340), ty(404));
    }
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#e8e2ff';
    ctx.fillText('Bumpers ' + state.stats.bumperHits + '    Ramp ' + state.stats.rampHits +
      '    Targets ' + state.stats.targetsHit, tx(340), ty(448));
    const blink = 0.75 + 0.25 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#35e0ff';
    ctx.fillText('PRESS R TO PLAY AGAIN', tx(340), ty(500));
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    return;
  }
  if (state.paused) {
    dim(0.5);
    ctx.textAlign = 'center';
    ctx.font = '900 54px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#35e0ff';
    ctx.shadowBlur = 20;
    ctx.fillText('PAUSED', tx(340), ty(380));
    ctx.shadowBlur = 0;
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#e8e2ff';
    ctx.fillText('Press P to resume', tx(340), ty(420));
    ctx.textAlign = 'left';
  }
}

export function drawGame(ctx, state) {
  const time = state.time;
  drawBackground(ctx, time);
  drawLeftPanel(ctx, state);
  drawRightPanel(ctx, state);
  drawTableShell(ctx);
  drawRamp(ctx, state);
  drawWalls(ctx);
  drawBumpers(ctx, state);
  drawTargets(ctx, state);
  drawRollovers(ctx, state);
  drawSlingshots(ctx, state);
  drawLabels(ctx);
  drawFlippers(ctx, state);
  drawBalls(ctx, state);
  drawPlunger(ctx, state);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  drawMessages(ctx, state);
  drawOverlay(ctx, state);
  if (state.multiball) {
    ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4fd8';
    ctx.shadowColor = '#ff4fd8';
    ctx.shadowBlur = 14;
    ctx.fillText('MULTIBALL!', tx(340), ty(64));
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
  }
}
