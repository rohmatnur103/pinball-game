// shots.js -- staged scenes for the entry's screenshots. Each scene is
// the real game with its state posed by hand (?shot=start|play|bonus|end
// plus an optional ?seed=), physics frozen so the frame is stable, and
// the lights and messages set the way a great moment of play looks.
// The first screenshot by name must be the action shot, so the play
// scene is the cover.

import { createBall } from './physics.js';
import { PLUNGE } from './table.js';

function baseBall(state, x, y, vx, vy) {
  const ball = createBall(x, y);
  ball.vx = vx;
  ball.vy = vy;
  ball.lane = false;
  state.balls = [ball];
  return ball;
}

function fillParticles(state, seed) {
  // A few frozen sparks around the bumpers, so the play scene reads
  // as a live hit rather than a posed still.
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (const [cx, cy, color] of [[340, 180, '#ff9a3d'], [250, 230, '#ff9a3d'], [430, 230, '#ff9a3d']]) {
    for (let i = 0; i < 8; i += 1) {
      const a = rnd() * Math.PI * 2;
      const d = 20 + rnd() * 40;
      state.particles.push({
        x: cx + Math.cos(a) * d,
        y: cy + Math.sin(a) * d,
        vx: 0, vy: 0,
        life: 0.8, maxLife: 0.85, color, size: 2 + rnd() * 3,
      });
    }
  }
}

export function applyShot(state, name, seed) {
  const s = Number(seed || 7) || 7;
  state.shot = true;
  state.time = 2.5;
  state.paused = false;
  state.particles = [];
  state.floaters = [];
  state.messages = [];

  if (name === 'start') {
    state.phase = 'title';
    state.score = 0;
    state.hiScore = 0;
    state.mult = 1;
    state.ballsLeft = 3;
    state.letters = [false, false, false, false];
    state.targetsDown = [false, false, false];
    state.rampLit = false;
    state.stats = { bumperHits: 0, rampHits: 0, targetsHit: 0, flips: 0 };
    const ball = createBall(PLUNGE.restX, PLUNGE.restY);
    ball.lane = true;
    state.balls = [ball];
    return;
  }

  if (name === 'play') {
    // Mid-action: the ball is screaming off the centre bumper, two
    // NEON letters are lit, the multiplier is x2 and points are flying.
    state.phase = 'playing';
    state.score = 2450;
    state.hiScore = 2450;
    state.mult = 2;
    state.ballsLeft = 3;
    state.letters = [true, true, false, false];
    state.targetsDown = [false, false, false];
    state.rampLit = false;
    state.ballSave = false;
    state.stats = { bumperHits: 12, rampHits: 1, targetsHit: 3, flips: 48 };
    const ball = baseBall(state, 330, 265, -190, -330);
    ball.trail = [
      { x: 345, y: 300 }, { x: 342, y: 292 }, { x: 338, y: 284 },
      { x: 335, y: 276 }, { x: 332, y: 270 },
    ];
    state.bumperFlash = [state.time + 0.18, state.time + 0.18, 0];
    state.floaters.push({ x: 340, y: 140, text: '+200', until: state.time + 3600 });
    state.messages.push({ text: 'NICE SHOT!', until: state.time + 3600 });
    fillParticles(state, s);
    return;
  }

  if (name === 'bonus') {
    // The jackpot moment: NEON is complete, the ramp is lit, two balls
    // are in play and the multiplier is x3.
    state.phase = 'playing';
    state.score = 8750;
    state.hiScore = 8750;
    state.mult = 3;
    state.ballsLeft = 2;
    state.letters = [true, true, true, true];
    state.targetsDown = [true, false, true];
    state.rampLit = true;
    state.multiball = true;
    state.ballSave = false;
    state.stats = { bumperHits: 31, rampHits: 4, targetsHit: 8, flips: 132 };
    const b1 = baseBall(state, 520, 210, 130, 260);
    b1.trail = [{ x: 540, y: 180 }, { x: 535, y: 190 }, { x: 528, y: 200 }];
    const b2 = createBall(280, 640);
    b2.vx = -150;
    b2.vy = -260;
    b2.trail = [{ x: 300, y: 668 }, { x: 293, y: 660 }, { x: 287, y: 650 }];
    state.balls.push(b2);
    state.bumperFlash = [0, state.time + 0.18, 0];
    state.floaters.push({ x: 340, y: 120, text: '+4500', until: state.time + 3600 });
    state.messages.push({ text: 'JACKPOT! +4500 - MULTIBALL!', until: state.time + 3600 });
    fillParticles(state, s);
    return;
  }

  if (name === 'end') {
    // Game over with a new high score, the full run behind it.
    state.phase = 'gameover';
    state.score = 12340;
    state.finalScore = 12340;
    state.hiScore = 12340;
    state.newHigh = true;
    state.mult = 3;
    state.ballsLeft = 0;
    state.letters = [true, true, true, false];
    state.targetsDown = [true, true, false];
    state.rampLit = false;
    state.multiball = false;
    state.balls = [];
    state.stats = { bumperHits: 47, rampHits: 6, targetsHit: 11, flips: 203 };
    return;
  }

  // Unknown shot name: fall back to the title scene.
  applyShot(state, 'start', s);
}
