// main.js -- Neon Nova Pinball: the bootstrap and game loop. It wires
// input, physics, rules, sound and rendering together, runs the fixed
// 120 Hz physics steps, and exposes a small debug handle
// (window.__pinball) the play-test drives.

import { FLIPPERS } from './table.js';
import { createFlipper, updateFlipper, stepBall } from './physics.js';
import {
  createGame, loadHighScore, spawnPlungerBall, startGame, launchBall,
  applyEvent, ballDrained, tickGame, showMessage,
} from './rules.js';
import { createSound } from './sound.js';
import { attachInput } from './input.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';

const STEP = 1 / 120;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = createGame();
state.flippers = {
  left: createFlipper(FLIPPERS.left),
  right: createFlipper(FLIPPERS.right),
};
loadHighScore(state);
spawnPlungerBall(state);

const sound = createSound();
const rolloverCool = [0, 0, 0, 0];

// The physics world: flippers, the live drop-target states and the
// rollover cooldowns. The arrays are mutated in place so the reference
// never goes stale.
const world = {
  flippers: state.flippers,
  targetsDown: state.targetsDown,
  rolloverCool,
};

const input = attachInput(canvas, {
  onFlipperDown(side) {
    sound.unlock();
    state.flippers[side].down = true;
    state.stats.flips += 1;
  },
  onFlipperUp(side) {
    state.flippers[side].down = false;
  },
  onSpaceDown() {
    sound.unlock();
    if (state.phase === 'title') {
      startGame(state);
      return;
    }
    if (state.phase === 'gameover') {
      startGame(state);
      return;
    }
    if (state.phase === 'plunge' && !state.charging) {
      state.charging = true;
      state.charge = 0;
    }
  },
  onSpaceUp() {
    if (state.phase === 'plunge' && state.charging) {
      const power = state.charge;
      if (launchBall(state, power)) sound.launch();
    }
    state.charging = false;
  },
  onPointerDown(x) {
    sound.unlock();
    if (state.phase === 'title' || state.phase === 'gameover') {
      startGame(state);
      return;
    }
    // A press in the plunger lane charges the launch; anywhere else the
    // pointer halves work the flippers (handled by the input module).
    if (state.phase === 'plunge' && x > 900) {
      state.charging = true;
      state.charge = 0;
      state.pointerCharging = true;
    }
  },
  onPointerUp() {
    if (state.pointerCharging && state.phase === 'plunge') {
      const power = state.charge;
      if (launchBall(state, power)) sound.launch();
    }
    state.pointerCharging = false;
    state.charging = false;
  },
  onRestart() {
    if (state.phase !== 'title') startGame(state);
  },
  onPause() {
    if (state.phase === 'playing' || state.phase === 'plunge') {
      state.paused = !state.paused;
    }
  },
  onMute() {
    state.muted = !state.muted;
    sound.setMuted(state.muted);
  },
  onBlur() {
    state.charging = false;
    state.pointerCharging = false;
  },
});

function physicsStep(dt) {
  const events = [];
  updateFlipper(state.flippers.left, dt);
  updateFlipper(state.flippers.right, dt);
  for (let i = 0; i < rolloverCool.length; i += 1) {
    if (rolloverCool[i] > 0) rolloverCool[i] -= dt;
  }
  for (const ball of [...state.balls]) {
    stepBall(ball, world, dt, events);
  }
  for (const ev of events) {
    if (ev.type === 'drain') continue;
    applyEvent(state, ev, sound);
  }
  // Drains are handled after scoring so a final bumper hit still pays.
  let drained = false;
  for (const ev of events) {
    if (ev.type === 'drain') {
      drained = true;
      if (sound) sound.drain();
    }
  }
  if (drained) ballDrained(state, sound);
  // A ball that falls back down the lane rests on the plunger again.
  if (state.phase === 'playing') {
    for (const ball of state.balls) {
      if (ball.lane && !ball.dead && ball.y > 700 && Math.abs(ball.vy) < 120) {
        ball.x = 635;
        ball.y = 707;
        ball.vx = 0;
        ball.vy = 0;
        state.phase = 'plunge';
        state.charge = 0;
        showMessage(state, 'LAUNCH AGAIN!', 1.6);
      }
    }
  }
}

let lastNow = performance.now();
let accumulator = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  if (!state.shot && !state.paused) {
    tickGame(state, dt);
    accumulator += dt;
    let steps = 0;
    while (accumulator >= STEP && steps < 10) {
      physicsStep(STEP);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 10) accumulator = 0;
  } else if (state.shot) {
    // Staged scenes: the clock runs so lights blink, the table does not.
    state.time += dt;
  }
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

// Staged screenshot scenes (?shot=start|play|bonus|end&seed=N).
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) applyShot(state, shot, params.get('seed'));

// A handle for the automated play-test (and curious players in the
// console). It only reads state and drives the same inputs a player has.
window.__pinball = {
  state,
  version: 'neon-nova-1.0.0',
  start() { if (state.phase === 'title' || state.phase === 'gameover') startGame(state); },
  launch(power) { return launchBall(state, power === undefined ? 1 : power); },
  setFlipper(side, down) {
    state.flippers[side].down = Boolean(down);
    if (down) state.stats.flips += 1;
  },
  forceDrain() {
    for (const ball of state.balls) ball.dead = true;
    state.balls = [];
    ballDrained(state, null);
  },
  reset() {
    state.phase = 'title';
    state.score = 0;
    state.ballsLeft = 3;
    spawnPlungerBall(state);
  },
  snapshot() {
    return {
      phase: state.phase,
      score: state.score,
      hiScore: state.hiScore,
      ballsLeft: state.ballsLeft,
      mult: state.mult,
      letters: [...state.letters],
      balls: state.balls.map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, lane: b.lane, dead: b.dead })),
      paused: state.paused,
    };
  },
};

requestAnimationFrame(frame);
