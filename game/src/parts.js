// TUMBLEWORKS — part factories: every thing the player can spawn, and the
// preset structures the challenges start with. A part is one or more engine
// bodies plus the joints that hold them together, and a small record the
// renderer and the scorer use (kind, home position, whether it moved).

import { makeBox, makeCircle } from './physics.js';
import { PALETTE, WORLD } from './config.js';

export function spawnBeam(engine, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 18) return null;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const beam = makeBox(cx, cy, Math.min(len, 320), 14, angle, {
    // Heavy for their size: a plank should stay put under a cart, not get
    // shoved along like a rug. High friction for the same reason.
    color: PALETTE.wood, label: 'beam', density: 2.2, fric: 0.8,
  });
  engine.add(beam);
  // Pin each end to whatever body already sits nearby, so beams join into
  // structures instead of sliding off each other. Static bodies count too:
  // a beam end laid on the cliff or the pillar nails down there, so a bridge
  // the cart drives over stays where it was built instead of being shoved
  // along like a rug. The pins hold under a cart; a hard hit still snaps them.
  for (const [ex, ey, lx] of [[x1, y1, -beam.w / 2], [x2, y2, beam.w / 2]]) {
    const near = nearestBody(engine, ex, ey, 26, beam, true);
    if (near) {
      const local = toLocal(near, ex, ey);
      engine.pin(beam, near, lx, 0, local.x, local.y, 60);
    }
  }
  return { kind: 'beam', bodies: [beam], homeX: cx, homeY: cy };
}

export function spawnBall(engine, x, y, radius = 26) {
  const ball = makeCircle(x, y, radius, {
    color: PALETTE.ball, label: 'ball', density: 2.2, rest: 0.45, fric: 0.4,
  });
  engine.add(ball);
  return { kind: 'ball', bodies: [ball], homeX: x, homeY: y };
}

export function spawnWheel(engine, x, y) {
  const wheel = makeCircle(x, y, 24, {
    color: PALETTE.wheel, label: 'wheel', density: 1.4, rest: 0.5, fric: 0.9,
  });
  engine.add(wheel);
  return { kind: 'wheel', bodies: [wheel], homeX: x, homeY: y };
}

export function spawnCrate(engine, x, y) {
  const crate = makeBox(x, y, 44, 44, 0, {
    color: PALETTE.crate, label: 'crate', density: 0.8, fric: 0.65,
  });
  engine.add(crate);
  return { kind: 'crate', bodies: [crate], homeX: x, homeY: y };
}

export function spawnTnt(engine, x, y) {
  const tnt = makeBox(x, y, 40, 30, 0, {
    color: PALETTE.tnt, label: 'tnt', density: 1.0, fric: 0.6, fuse: 1.6,
  });
  engine.add(tnt);
  return { kind: 'tnt', bodies: [tnt], homeX: x, homeY: y, fuse: 1.6 };
}

export function spawnRope(engine, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 30) return null;
  // Find the anchor BEFORE creating the nodes: otherwise the search finds
  // the rope's own first node (distance zero) and pins the rope to itself.
  // Static bodies count as anchors (a crane arm, a beam's end on the ground).
  const anchor = nearestBody(engine, x1, y1, 30, null, true);
  const anchorLocal = anchor ? toLocal(anchor, x1, y1) : null;
  const links = Math.max(3, Math.min(12, Math.round(len / 26)));
  const bodies = [];
  let prev = null;
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    const node = makeCircle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 5, {
      color: PALETTE.rope, label: 'rope', density: 0.4, rest: 0.1, fric: 0.3,
    });
    engine.add(node);
    bodies.push(node);
    // Links hold a swinging wrecking ball: strong enough that a heavy ball
    // cannot snap them by swinging, weak enough that a blast still can.
    if (prev) engine.pin(prev, node, 0, 0, 0, 0, 120);
    prev = node;
  }
  if (anchor && anchorLocal) {
    // The anchor never snaps: the rope hangs from it, and the links
    // themselves are the part that can break under stress.
    engine.pin(anchor, bodies[0], anchorLocal.x, anchorLocal.y, 0, 0, Infinity);
  }
  return { kind: 'rope', bodies, homeX: x1, homeY: y1 };
}

// The little cart for Bridge Run: a body on two wheels, driven by torque
// on the wheels while its motor runs. The body sits high enough that its
// underside clears the wheel tops, so only the wheels touch the bridge.
export function spawnCart(engine, x, y) {
  const body = makeBox(x, y - 26, 74, 22, 0, {
    color: PALETTE.cart, label: 'cart', density: 0.9, fric: 0.5,
  });
  const w1 = makeCircle(x - 24, y, 18, {
    color: PALETTE.wheel, label: 'wheel', density: 1.2, rest: 0.4, fric: 0.95,
  });
  const w2 = makeCircle(x + 24, y, 18, {
    color: PALETTE.wheel, label: 'wheel', density: 1.2, rest: 0.4, fric: 0.95,
  });
  engine.add(body);
  engine.add(w1);
  engine.add(w2);
  // Axle pins: rigid: false, so the wheels spin free under the body, and
  // soft, so they work as suspension over small steps.
  engine.pin(body, w1, -24, 26, 0, 0, Infinity, { rigid: false, soft: 0.3 });
  engine.pin(body, w2, 24, 26, 0, 0, Infinity, { rigid: false, soft: 0.3 });
  return { kind: 'cart', bodies: [body, w1, w2], wheels: [w1, w2], homeX: x, homeY: y, driving: false };
}

// --- preset structures -------------------------------------------------

export function buildCastle(engine, baseX, baseY) {
  // A little castle of crates and beams for Wreck Yard.
  const parts = [];
  const rows = [0, 1, 2, 3];
  for (const r of rows) {
    const count = 4 - Math.min(r, 2);
    for (let i = 0; i < count; i++) {
      const x = baseX + (i - (count - 1) / 2) * 48;
      const y = baseY - 22 - r * 46;
      parts.push(spawnCrate(engine, x, y));
    }
  }
  const roof = spawnBeam(engine, baseX - 100, baseY - 210, baseX + 100, baseY - 210);
  if (roof) parts.push(roof);
  const flag = spawnBeam(engine, baseX + 80, baseY - 210, baseX + 80, baseY - 260);
  if (flag) parts.push(flag);
  return parts;
}

export function buildTowerSeed(engine) {
  // A starter tower for Tower Trial: a crate pyramid with a beam roof and
  // two slanted beams leaning on it. Every piece rests on something, so it
  // stands on its own instead of toppling the moment play starts.
  const parts = [];
  const y = WORLD.groundY;
  parts.push(spawnCrate(engine, 615, y - 22));
  parts.push(spawnCrate(engine, 665, y - 22));
  parts.push(spawnCrate(engine, 640, y - 68));
  const roof = spawnBeam(engine, 580, y - 96, 700, y - 96);
  if (roof) parts.push(roof);
  const left = spawnBeam(engine, 600, y - 4, 640, y - 96);
  if (left) parts.push(left);
  const right = spawnBeam(engine, 680, y - 4, 640, y - 96);
  if (right) parts.push(right);
  return parts;
}

// --- helpers ------------------------------------------------------------

export function nearestBody(engine, x, y, maxDist, exclude, includeStatic = false) {
  let best = null;
  let bestD = maxDist;
  for (const b of engine.bodies) {
    if (b.dead || b === exclude) continue;
    if (b.isStatic && !includeStatic) continue;
    // Distance to the body's closest point, not its centre: a 130px beam's
    // end is 10px from the next beam's end while its centre is 55px away,
    // and centre distance would never pin the two together.
    let d;
    if (b.kind === 'circle') {
      d = Math.max(0, Math.hypot(b.x - x, b.y - y) - b.radius);
    } else {
      const local = toLocal(b, x, y);
      const cx = Math.max(-b.w / 2, Math.min(b.w / 2, local.x));
      const cy = Math.max(-b.h / 2, Math.min(b.h / 2, local.y));
      d = Math.hypot(local.x - cx, local.y - cy);
    }
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function toLocal(body, x, y) {
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  const dx = x - body.x;
  const dy = y - body.y;
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

export function explode(engine, x, y, radius, power, onBoom) {
  let hit = 0;
  for (const b of engine.bodies) {
    if (b.dead || b.isStatic) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > radius) continue;
    const fall = 1 - d / radius;
    const force = power * fall;
    b.vx += (dx / d) * force;
    b.vy += (dy / d) * force - force * 0.45;
    b.angVel += (Math.random() - 0.5) * 6 * fall;
    hit++;
  }
  if (onBoom) onBoom(x, y, radius, hit);
}
