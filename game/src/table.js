// table.js -- the Neon Nova playfield: every wall, bumper, target, lane,
// flipper and ramp path, in table-local coordinates. The table is 680 wide
// and 760 tall; the page draws it offset into the 1280x800 canvas.
//
// Layout (local coords, y grows downwards):
//   - a rounded top: the playfield is capped by a big circular arc whose
//     centre sits below the table, so the ball orbits the top and drops in
//   - a plunger lane on the right, closed by a divider wall, with a small
//     platform the ball rests on while the player charges the launch
//   - three pop bumpers in the upper middle, four NEON rollover lanes
//     across the top, three drop targets in a column by the divider
//   - a raised ramp on the left: shoot the lit gate and the ball rides
//     the tube over the top and drops back in on the right
//   - slingshots above the flippers, inlanes that feed the flippers, a
//     funnel wall that carries divider-hugging balls onto the right
//     flipper, and an outlane gap plus the centre drain on the left

export const TABLE_WIDTH = 680;
export const TABLE_HEIGHT = 760;
export const TABLE_OFFSET_X = 300;
export const TABLE_OFFSET_Y = 20;

export const BALL_RADIUS = 11;
export const GRAVITY = 1500;
export const MAX_BALL_SPEED = 1700;
export const DRAIN_Y = TABLE_HEIGHT - 2;

// The top cap: a circle centred below the table. The ball stays inside
// it, which rounds the top of the playfield between the side walls.
export const TOP_ARC = { x: 340, y: 560, r: 550 };

// The plunger lane: divider on its left, outer wall on its right.
export const PLUNGE = {
  laneLeft: 600,
  laneRight: 670,
  platformY: 718,
  restX: 635,
  restY: 707,
  minLaunchSpeed: 900,
  maxLaunchSpeed: 1500,
};

// Static walls. `kind` is 'wall' (plain bounce) or 'divider' (the lane
// wall, drawn in magenta). The platform is handled separately because it
// only catches a ball that is riding in the plunger lane.
export const WALLS = [
  { x1: 10, y1: 120, x2: 10, y2: 540, kind: 'wall' }, // left wall
  { x1: 670, y1: 120, x2: 670, y2: 718, kind: 'wall' }, // lane outer wall, down to the platform
  { x1: 600, y1: 140, x2: 600, y2: 640, kind: 'divider' }, // lane divider
  { x1: 10, y1: 540, x2: 150, y2: 640, kind: 'wall' }, // left outlane outer
  { x1: 185, y1: 610, x2: 223, y2: 692, kind: 'wall' }, // left inlane guide
  // Right inlane wall: one long diagonal from the divider's end to the
  // right flipper pivot. A ball anywhere above it lands on it and slides
  // down-left onto the flipper. One wall, not two: two walls converging
  // on the same pivot form a V that wedges the ball.
  { x1: 600, y1: 640, x2: 455, y2: 700, kind: 'wall' },
];

// Outlane posts: small pegs that split each outlane gap in two, so a
// ball dropping toward the drain often glances off one and back toward
// a flipper instead of falling straight through.
export const OUTLANE_POSTS = [
  { x: 180, y: 652, r: 7 },
  { x: 565, y: 652, r: 7 },
];

export const PLATFORM = { x1: 605, y1: 718, x2: 665, y2: 718 };

export const BUMPERS = [
  { x: 250, y: 230, r: 26, points: 100 },
  { x: 340, y: 180, r: 26, points: 100 },
  { x: 430, y: 230, r: 26, points: 100 },
];

export const TARGETS = [
  { x: 552, y: 300, r: 15, points: 250 },
  { x: 552, y: 360, r: 15, points: 250 },
  { x: 552, y: 420, r: 15, points: 250 },
];

// Rollover lanes spelling NEON across the upper table.
export const ROLLOVERS = [
  { x: 200, y: 140, r: 14, letter: 'N', points: 150 },
  { x: 290, y: 140, r: 14, letter: 'E', points: 150 },
  { x: 380, y: 140, r: 14, letter: 'O', points: 150 },
  { x: 470, y: 140, r: 14, letter: 'N', points: 150 },
];

// Slingshots: triangles above the flippers. `face` lists the two edges
// that kick the ball (indices into `points`); the kick runs along the
// outward normal of the edge that is hit.
export const SLINGSHOTS = [
  {
    side: 'left',
    points: [[120, 490], [215, 540], [120, 595]],
    faces: [[0, 1], [1, 2]],
    pointsValue: 50,
  },
  {
    side: 'right',
    points: [[560, 490], [465, 540], [560, 595]],
    faces: [[0, 1], [1, 2]],
    pointsValue: 50,
  },
];

// Flippers. Angles are radians from the +x axis, y downwards, so a
// positive angle tilts the tip down. The left flipper rests pointing
// down-right at 12 degrees and snaps up to -32 degrees; the right one
// mirrors it.
export const FLIPPERS = {
  left: {
    pivotX: 225, pivotY: 700, length: 95,
    restAngle: (12 * Math.PI) / 180,
    activeAngle: (-32 * Math.PI) / 180,
    flipSpeed: 26, returnSpeed: 12,
  },
  right: {
    pivotX: 455, pivotY: 700, length: 95,
    restAngle: (168 * Math.PI) / 180,
    activeAngle: (212 * Math.PI) / 180,
    flipSpeed: 26, returnSpeed: 12,
  },
};

export const FLIPPER_RADIUS = 12;

// The raised ramp: a tube the ball rides when it enters the gate fast
// enough. `path` is the ride, `exitVelocity` is the launch off the end.
export const RAMP = {
  entry: { x: 110, y: 310, r: 20 },
  entryMinSpeed: 300,
  rideSeconds: 1.15,
  path: [
    [110, 310], [70, 220], [90, 130], [200, 70],
    [340, 45], [480, 60], [560, 110], [560, 180], [545, 205],
  ],
  exitVelocity: { x: 150, y: 280 },
  points: 500,
  jackpotPoints: 1500,
};

// Closest point on a segment to (px, py). Returns {x, y, t}.
export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = 0;
  if (len2 > 0) {
    t = ((px - x1) * dx + (py - y1) * dy) / len2;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

// Point on the ramp path at parameter t (0..1), piecewise linear.
export function rampPointAt(t) {
  const pts = RAMP.path;
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(scaled));
  const f = scaled - i;
  const a = pts[i];
  const b = pts[i + 1];
  return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f };
}
