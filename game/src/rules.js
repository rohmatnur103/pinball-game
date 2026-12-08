// rules.js -- the Neon Nova rulebook: scoring, the NEON multiplier,
// the ramp jackpot and multiball, ball save, the three-ball game flow
// and the little bursts and floating texts the table shows when a shot
// lands. Physics reports events; this module decides what they are worth.

import { PLUNGE, RAMP } from './table.js';
import { createBall } from './physics.js';

export const BALL_SAVE_SECONDS = 10;
export const MAX_MULTIPLIER = 5;

export function createGame() {
  return {
    phase: 'title', // title | plunge | playing | gameover
    paused: false,
    muted: false,
    score: 0,
    hiScore: 0,
    mult: 1,
    ballsLeft: 3,
    ballSave: false,
    ballSaveUntil: 0,
    letters: [false, false, false, false],
    lettersFlashUntil: 0,
    targetsDown: [false, false, false],
    targetsResetAt: 0,
    rampLit: false,
    rampHits: 0,
    multiball: false,
    balls: [],
    charge: 0,
    charging: false,
    particles: [],
    floaters: [],
    messages: [],
    time: 0,
    bumperFlash: [0, 0, 0],
    slingFlash: { left: 0, right: 0 },
    stats: { bumperHits: 0, rampHits: 0, targetsHit: 0, flips: 0 },
    shot: false, // a staged screenshot scene: physics frozen
    finalScore: 0,
    newHigh: false,
  };
}

export function loadHighScore(state) {
  try {
    const saved = Number(window.localStorage.getItem('neonNovaHighScore') || 0);
    if (Number.isFinite(saved) && saved > 0) state.hiScore = Math.floor(saved);
  } catch (err) {
    state.hiScore = 0;
  }
}

function saveHighScore(state) {
  try {
    window.localStorage.setItem('neonNovaHighScore', String(state.hiScore));
  } catch (err) {
    // Storage is a nicety; the game plays fine without it.
  }
}

export function spawnPlungerBall(state) {
  const ball = createBall(PLUNGE.restX, PLUNGE.restY);
  ball.lane = true;
  state.balls = [ball];
  return ball;
}

export function startGame(state) {
  state.score = 0;
  state.mult = 1;
  state.ballsLeft = 3;
  state.ballSave = true;
  state.ballSaveUntil = 0;
  state.letters.fill(false);
  state.targetsDown.fill(false);
  state.targetsResetAt = 0;
  state.rampLit = false;
  state.rampHits = 0;
  state.multiball = false;
  state.particles = [];
  state.floaters = [];
  state.messages = [];
  state.charge = 0;
  state.charging = false;
  state.stats = { bumperHits: 0, rampHits: 0, targetsHit: 0, flips: 0 };
  state.finalScore = 0;
  state.newHigh = false;
  spawnPlungerBall(state);
  state.phase = 'plunge';
  showMessage(state, 'BALL 1 - GOOD LUCK!', 2.5);
}

// Hold Space (or the lane) to charge, release to launch. Full power
// clears the top arc; a weak launch falls back to the plunger.
export function launchBall(state, power) {
  const ball = state.balls[0];
  if (!ball || state.phase !== 'plunge') return false;
  const clamped = Math.max(0, Math.min(1, power));
  ball.vy = -(PLUNGE.minLaunchSpeed + (PLUNGE.maxLaunchSpeed - PLUNGE.minLaunchSpeed) * clamped);
  ball.vx = 0;
  ball.lane = true;
  state.phase = 'playing';
  state.charging = false;
  state.charge = 0;
  if (state.ballSave && state.ballSaveUntil === 0) {
    state.ballSaveUntil = state.time + BALL_SAVE_SECONDS;
  }
  return true;
}

export function showMessage(state, text, seconds) {
  state.messages.push({ text, until: state.time + (seconds || 2) });
  if (state.messages.length > 3) state.messages.shift();
}

export function addScore(state, points, x, y) {
  const gained = points * state.mult;
  state.score += gained;
  if (x !== undefined && y !== undefined) {
    state.floaters.push({ x, y, text: '+' + gained, until: state.time + 1.1 });
  }
  return gained;
}

export function spawnBurst(state, x, y, color, count) {
  for (let i = 0; i < (count || 10); i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 260;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
      color, size: 2 + Math.random() * 3,
    });
  }
  if (state.particles.length > 240) {
    state.particles.splice(0, state.particles.length - 240);
  }
}

function allLettersLit(state) {
  return state.letters.every(Boolean);
}

function allTargetsDown(state) {
  return state.targetsDown.every(Boolean);
}

// One physics event, turned into points, lights and messages.
export function applyEvent(state, ev, sound) {
  switch (ev.type) {
    case 'bumper': {
      state.stats.bumperHits += 1;
      state.bumperFlash[ev.index] = state.time + 0.18;
      addScore(state, 100, ev.x, ev.y - 34);
      spawnBurst(state, ev.x, ev.y, '#ff9a3d', 12);
      if (sound) sound.bumper();
      break;
    }
    case 'sling': {
      state.slingFlash[ev.side] = state.time + 0.15;
      addScore(state, 50, ev.x, ev.y - 24);
      spawnBurst(state, ev.x, ev.y, '#ffd23f', 8);
      if (sound) sound.sling();
      break;
    }
    case 'target': {
      if (state.targetsDown[ev.index]) break;
      state.targetsDown[ev.index] = true;
      state.stats.targetsHit += 1;
      addScore(state, 250, ev.x - 30, ev.y - 10);
      spawnBurst(state, ev.x, ev.y, '#ff4fd8', 10);
      if (sound) sound.target();
      if (allTargetsDown(state)) {
        addScore(state, 1000, 300, 360);
        showMessage(state, 'ALL TARGETS DOWN! +1000', 2.2);
        state.targetsResetAt = state.time + 1.6;
        if (sound) sound.fanfare();
      }
      break;
    }
    case 'rollover': {
      if (!state.letters[ev.index]) {
        state.letters[ev.index] = true;
        addScore(state, 150, ev.x, ev.y - 26);
        spawnBurst(state, ev.x, ev.y, '#ffe14d', 8);
        if (sound) sound.rollover();
        if (allLettersLit(state)) {
          state.mult = Math.min(MAX_MULTIPLIER, state.mult + 1);
          state.lettersFlashUntil = state.time + 1.4;
          state.rampLit = true;
          showMessage(state, 'NEON COMPLETE! MULTIPLIER x' + state.mult + ' - RAMP LIT!', 2.6);
          if (sound) sound.fanfare();
        }
      } else {
        addScore(state, 150, ev.x, ev.y - 26);
        if (sound) sound.rollover();
      }
      break;
    }
    case 'ramp': {
      state.stats.rampHits += 1;
      state.rampHits += 1;
      addScore(state, RAMP.points, ev.x + 40, ev.y - 10);
      spawnBurst(state, ev.x, ev.y, '#35e0ff', 14);
      if (sound) sound.ramp();
      if (state.rampLit) {
        state.rampLit = false;
        state.letters.fill(false);
        addScore(state, RAMP.jackpotPoints, 340, 120);
        showMessage(state, 'JACKPOT! +' + (RAMP.jackpotPoints * state.mult) + ' - MULTIBALL!', 3);
        startMultiball(state);
        if (sound) sound.fanfare();
      } else {
        showMessage(state, 'RAMP +500', 1.4);
      }
      break;
    }
    case 'flipper': {
      // A resting ball touches the flipper every step; only snap the
      // sound when the flipper actually moves the ball.
      if (sound && state.time - (state.lastFlipperSoundAt || 0) > 0.09) {
        state.lastFlipperSoundAt = state.time;
        sound.flipper();
      }
      break;
    }
    default:
      break;
  }
}

// A second ball joins from the plunger, launched hard on its own.
export function startMultiball(state) {
  if (state.multiball) return;
  state.multiball = true;
  const extra = createBall(PLUNGE.restX, PLUNGE.restY - 30);
  extra.lane = true;
  extra.vy = -1250;
  state.balls.push(extra);
}

// A ball went down the drain. Ball save returns it; otherwise the next
// ball comes up, or the game is over.
export function ballDrained(state, sound) {
  state.balls = state.balls.filter((b) => !b.dead);
  if (state.balls.length > 0) {
    if (state.balls.length === 1) state.multiball = false;
    return;
  }
  if (state.ballSave && state.time < state.ballSaveUntil) {
    state.ballSave = false;
    showMessage(state, 'BALL SAVED!', 2.2);
    if (sound) sound.ballSave();
    spawnPlungerBall(state);
    state.phase = 'plunge';
    return;
  }
  state.ballsLeft -= 1;
  if (state.ballsLeft > 0) {
    showMessage(state, 'BALL ' + (4 - state.ballsLeft) + ' - LAUNCH!', 2);
    spawnPlungerBall(state);
    state.phase = 'plunge';
    return;
  }
  state.finalScore = state.score;
  state.newHigh = state.score > state.hiScore;
  if (state.newHigh) {
    state.hiScore = state.score;
    saveHighScore(state);
  }
  state.phase = 'gameover';
  if (sound) sound.gameOver();
}

// Per-frame housekeeping: message and floater expiry, target reset,
// the plunger charge ramp.
export function tickGame(state, dt) {
  state.time += dt;
  state.messages = state.messages.filter((m) => m.until > state.time);
  state.floaters = state.floaters.filter((f) => f.until > state.time);
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.targetsResetAt > 0 && state.time >= state.targetsResetAt) {
    state.targetsDown.fill(false);
    state.targetsResetAt = 0;
  }
  if (state.lettersFlashUntil > 0 && state.time >= state.lettersFlashUntil) {
    state.letters.fill(false);
    state.lettersFlashUntil = 0;
  }
  if (state.charging && state.phase === 'plunge') {
    state.charge = Math.min(1, state.charge + dt / 0.8);
  }
}
