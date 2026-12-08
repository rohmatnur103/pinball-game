// physics.js -- ball physics for Neon Nova Pinball: gravity, wall and
// arc bounces, flipper hits, bumper and slingshot kicks, drop targets,
// rollover sensors, the ramp ride and the drain. The stepper never draws
// and never scores; it reports what happened as events and the rules
// module turns those into points.

import {
  BALL_RADIUS, GRAVITY, MAX_BALL_SPEED, DRAIN_Y, TOP_ARC, WALLS, PLATFORM,
  BUMPERS, TARGETS, ROLLOVERS, SLINGSHOTS, FLIPPERS, FLIPPER_RADIUS,
  RAMP, rampPointAt, closestOnSegment, PLUNGE, OUTLANE_POSTS,
} from './table.js';

export function createBall(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    lane: false, // riding in the plunger lane
    rampT: -1, // >= 0 while riding the ramp tube
    dead: false,
    trail: [],
  };
}

export function createFlipper(def) {
  return {
    pivotX: def.pivotX, pivotY: def.pivotY, length: def.length,
    restAngle: def.restAngle, activeAngle: def.activeAngle,
    flipSpeed: def.flipSpeed, returnSpeed: def.returnSpeed,
    angle: def.restAngle, omega: 0, down: false,
  };
}

export function updateFlipper(flipper, dt) {
  const target = flipper.down ? flipper.activeAngle : flipper.restAngle;
  const speed = flipper.down ? flipper.flipSpeed : flipper.returnSpeed;
  const before = flipper.angle;
  const diff = target - flipper.angle;
  const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
  flipper.angle += step;
  flipper.omega = dt > 0 ? (flipper.angle - before) / dt : 0;
}

function flipperTip(flipper) {
  return {
    x: flipper.pivotX + Math.cos(flipper.angle) * flipper.length,
    y: flipper.pivotY + Math.sin(flipper.angle) * flipper.length,
  };
}

// Bounce a ball off a wall segment. Returns true when a bounce happened.
function collideSegment(ball, x1, y1, x2, y2, restitution, onHit) {
  const c = closestOnSegment(ball.x, ball.y, x1, y1, x2, y2);
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  const d2 = dx * dx + dy * dy;
  const r = BALL_RADIUS;
  if (d2 >= r * r || d2 === 0) return false;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  ball.x = c.x + nx * r;
  ball.y = c.y + ny * r;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    if (onHit) onHit(nx, ny);
    return true;
  }
  return false;
}

// Bounce a ball off a circle (bumper or target). Returns the hit normal
// or null when there was no hit.
function collideCircle(ball, cx, cy, cr, restitution) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const d = Math.hypot(dx, dy);
  const r = cr + BALL_RADIUS;
  if (d >= r || d === 0) return null;
  const nx = dx / d;
  const ny = dy / d;
  ball.x = cx + nx * r;
  ball.y = cy + ny * r;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  return { nx, ny };
}

function clampSpeed(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_BALL_SPEED) {
    ball.vx = (ball.vx / speed) * MAX_BALL_SPEED;
    ball.vy = (ball.vy / speed) * MAX_BALL_SPEED;
  }
}

function stepRampRide(ball, dt) {
  ball.rampT += dt / RAMP.rideSeconds;
  if (ball.rampT >= 1) {
    const end = RAMP.path[RAMP.path.length - 1];
    ball.x = end[0];
    ball.y = end[1];
    ball.vx = RAMP.exitVelocity.x;
    ball.vy = RAMP.exitVelocity.y;
    ball.rampT = -1;
    return;
  }
  const p = rampPointAt(ball.rampT);
  ball.x = p.x;
  ball.y = p.y;
  ball.vx = 0;
  ball.vy = 0;
}

// Step one ball one fixed step. `world` carries the flippers, the
// per-rollover cooldowns and the drop-target states; `events` collects
// what happened this step for the rules module.
export function stepBall(ball, world, dt, events) {
  if (ball.dead) return;
  if (ball.rampT >= 0) {
    stepRampRide(ball, dt);
    pushTrail(ball);
    return;
  }

  ball.vy += GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // The rounded top: keep the ball inside the big arc circle.
  const adx = ball.x - TOP_ARC.x;
  const ady = ball.y - TOP_ARC.y;
  const ad = Math.hypot(adx, ady);
  const arcLimit = TOP_ARC.r - BALL_RADIUS;
  if (ad > arcLimit && ad > 0) {
    const nx = adx / ad;
    const ny = ady / ad;
    ball.x = TOP_ARC.x + nx * arcLimit;
    ball.y = TOP_ARC.y + ny * arcLimit;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn > 0) {
      ball.vx -= 1.45 * vn * nx;
      ball.vy -= 1.45 * vn * ny;
    }
  }

  // Static walls.
  for (const w of WALLS) {
    collideSegment(ball, w.x1, w.y1, w.x2, w.y2, 0.35, null);
  }

  // The plunger platform only catches a ball riding in the lane.
  if (ball.lane) {
    collideSegment(ball, PLATFORM.x1, PLATFORM.y1, PLATFORM.x2, PLATFORM.y2, 0.2, null);
  }

  // Outlane posts: static pegs that bounce the ball back toward play.
  for (const p of OUTLANE_POSTS) {
    collideCircle(ball, p.x, p.y, p.r, 0.55);
  }

  // Pop bumpers: a hard kick straight out from the bumper centre.
  for (let i = 0; i < BUMPERS.length; i += 1) {
    const b = BUMPERS[i];
    const hit = collideCircle(ball, b.x, b.y, b.r, 0);
    if (hit) {
      const kick = 560;
      ball.vx = hit.nx * kick + ball.vx * 0.15;
      ball.vy = hit.ny * kick + ball.vy * 0.15;
      clampSpeed(ball);
      events.push({ type: 'bumper', index: i, x: b.x, y: b.y });
    }
  }

  // Drop targets: a hit knocks the target down and bounces the ball.
  for (let i = 0; i < TARGETS.length; i += 1) {
    if (world.targetsDown[i]) continue;
    const t = TARGETS[i];
    const hit = collideCircle(ball, t.x, t.y, t.r, 0.6);
    if (hit) events.push({ type: 'target', index: i, x: t.x, y: t.y });
  }

  // Slingshots: the two exposed faces kick the ball along their
  // outward normal and flash.
  for (const sling of SLINGSHOTS) {
    const cx = (sling.points[0][0] + sling.points[1][0] + sling.points[2][0]) / 3;
    const cy = (sling.points[0][1] + sling.points[1][1] + sling.points[2][1]) / 3;
    for (const [a, b] of sling.faces) {
      const p1 = sling.points[a];
      const p2 = sling.points[b];
      const before = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy };
      const hit = collideSegment(ball, p1[0], p1[1], p2[0], p2[1], 0.3, null);
      if (!hit) continue;
      // Outward normal: from the triangle centroid toward the face.
      const mx = (p1[0] + p2[0]) / 2;
      const my = (p1[1] + p2[1]) / 2;
      let nx = mx - cx;
      let ny = my - cy;
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl;
      ny /= nl;
      ball.vx = before.vx + nx * 380;
      ball.vy = before.vy + ny * 380;
      clampSpeed(ball);
      events.push({ type: 'sling', side: sling.side, x: mx, y: my });
    }
  }

  // Flippers: a capsule that shoves the ball with the flipper's own
  // surface velocity, so a well-timed flip launches the ball.
  for (const side of ['left', 'right']) {
    const flipper = world.flippers[side];
    const tip = flipperTip(flipper);
    const c = closestOnSegment(ball.x, ball.y, flipper.pivotX, flipper.pivotY, tip.x, tip.y);
    const dx = ball.x - c.x;
    const dy = ball.y - c.y;
    const d = Math.hypot(dx, dy);
    const reach = BALL_RADIUS + FLIPPER_RADIUS;
    if (d >= reach || d === 0) continue;
    const nx = dx / d;
    const ny = dy / d;
    ball.x = c.x + nx * reach;
    ball.y = c.y + ny * reach;
    const rx = c.x - flipper.pivotX;
    const ry = c.y - flipper.pivotY;
    const cvx = -flipper.omega * ry;
    const cvy = flipper.omega * rx;
    const rvx = ball.vx - cvx;
    const rvy = ball.vy - cvy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      ball.vx -= 1.25 * vn * nx;
      ball.vy -= 1.25 * vn * ny;
      ball.vx += cvx * 0.1;
      ball.vy += cvy * 0.1;
      clampSpeed(ball);
      events.push({ type: 'flipper', side, x: ball.x, y: ball.y });
    }
  }

  // Rollover sensors: light the letter when the ball rolls through.
  for (let i = 0; i < ROLLOVERS.length; i += 1) {
    const r = ROLLOVERS[i];
    if (world.rolloverCool[i] > 0) continue;
    const d = Math.hypot(ball.x - r.x, ball.y - r.y);
    if (d < r.r + BALL_RADIUS) {
      world.rolloverCool[i] = 0.6;
      events.push({ type: 'rollover', index: i, x: r.x, y: r.y });
    }
  }

  // The ramp gate: fast enough through the gate and the ball rides the
  // tube instead of the table.
  const re = RAMP.entry;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > RAMP.entryMinSpeed && Math.hypot(ball.x - re.x, ball.y - re.y) < re.r + BALL_RADIUS) {
    ball.rampT = 0;
    ball.vx = 0;
    ball.vy = 0;
    events.push({ type: 'ramp', x: re.x, y: re.y });
  }

  // A ball that leaves the lane has left it for good this ride.
  if (ball.lane && (ball.x < PLUNGE.laneLeft - 5 || ball.y < 130)) ball.lane = false;

  clampSpeed(ball);
  pushTrail(ball);

  // The drain: below the flippers, out of the table.
  if (ball.y > DRAIN_Y || ball.y > 800 || ball.x < -30 || ball.x > 710) {
    ball.dead = true;
    events.push({ type: 'drain', x: ball.x, y: Math.min(ball.y, 780) });
  }
}

function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();
}
