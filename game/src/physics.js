// TUMBLEWORKS — a small custom 2D rigid-body engine.
// Circles and oriented boxes, gravity, impulse collisions with friction,
// distance joints that can snap under stress, and a mouse spring.
// Fixed-step, no allocations in the hot loop beyond scratch vectors.

import { WORLD } from './config.js';

let nextId = 1;

export function makeCircle(x, y, radius, opts = {}) {
  const density = opts.density ?? 1;
  const mass = opts.static ? 0 : density * Math.PI * radius * radius / 1000;
  return {
    id: nextId++, kind: 'circle', x, y, vx: 0, vy: 0,
    angle: 0, angVel: 0, radius,
    mass, invMass: mass > 0 ? 1 / mass : 0,
    inertia: mass > 0 ? 0.5 * mass * radius * radius : 0,
    invInertia: mass > 0 ? 1 / (0.5 * mass * radius * radius) : 0,
    rest: opts.rest ?? 0.35, fric: opts.fric ?? 0.5,
    color: opts.color ?? '#e4572e', label: opts.label ?? 'ball',
    isStatic: !!opts.static, dead: false, asleep: false,
    collide: opts.collide !== false,
  };
}

export function makeBox(x, y, w, h, angle = 0, opts = {}) {
  const density = opts.density ?? 1;
  const mass = opts.static ? 0 : density * w * h / 1000;
  const body = {
    id: nextId++, kind: 'box', x, y, vx: 0, vy: 0,
    angle, angVel: 0, w, h,
    mass, invMass: mass > 0 ? 1 / mass : 0,
    inertia: mass > 0 ? (mass * (w * w + h * h)) / 12 : 0,
    invInertia: 0, rest: opts.rest ?? 0.15, fric: opts.fric ?? 0.6,
    color: opts.color ?? '#c98f4e', label: opts.label ?? 'beam',
    isStatic: !!opts.static, dead: false, asleep: false,
    collide: opts.collide !== false, fuse: opts.fuse ?? 0,
  };
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

// A pin between two anchor points (given in each body's local frame).
// Solved as a distance constraint; `breakAt` is the impulse above which
// the joint snaps and reports itself broken. A rigid pin also resists the
// two bodies rotating apart from the relative angle they had when pinned —
// without that, a chain of beams is a folding mechanism, not a structure.
// Axles (the cart's wheels) are pinned with rigid: false so they spin free.
export function makeJoint(a, b, ax, ay, bx, by, breakAt = Infinity, opts = {}) {
  const dx = (b.x + bx) - (a.x + ax);
  const dy = (b.y + by) - (a.y + ay);
  return {
    a, b, ax, ay, bx, by,
    restLength: Math.hypot(dx, dy),
    restAngle: b.angle - a.angle,
    rigid: opts.rigid !== false,
    // soft < 1 makes a springy joint: each solver pass closes only part of
    // the gap, so the joint can deflect under load. Axles use it as
    // suspension: a wheel can ride up a small step while the body stays
    // level, instead of the rigid axle wedging the whole cart against it.
    soft: opts.soft ?? 1,
    breakAt, broken: false, peak: 0,
  };
}

export class Engine {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.gravity = WORLD.gravity;
    this.time = 0;
    this.onImpact = null; // (strength, x, y) => void
    this.onJointBreak = null; // (joint) => void
  }

  add(body) {
    if (this.bodies.length >= WORLD.maxBodies) return null;
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    body.dead = true;
  }

  pin(a, b, ax, ay, bx, by, breakAt, opts) {
    const j = makeJoint(a, b, ax, ay, bx, by, breakAt, opts);
    this.joints.push(j);
    return j;
  }

  clear() {
    this.bodies = [];
    this.joints = [];
    this.time = 0;
  }

  aliveBodies() {
    return this.bodies.filter((b) => !b.dead);
  }

  step(dt) {
    this.time += dt;
    const bodies = this.bodies;
    for (const b of bodies) {
      if (b.dead || b.isStatic) continue;
      b.vy += this.gravity * dt;
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.angVel *= 0.995;
    }
    this._solveJoints();
    this._integrate(dt);
    this._collide();
    this._sweepDead();
  }

  _integrate(dt) {
    for (const b of this.bodies) {
      if (b.dead || b.isStatic) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.angVel * dt;
      // Keep everything inside the arena; the floor and walls are bodies too,
      // but clamping stops a fast part tunnelling out of the world entirely.
      if (b.y > WORLD.height + 200 || b.x < -300 || b.x > WORLD.width + 300) {
        b.dead = true;
      }
    }
  }

  _sweepDead() {
    if (this.bodies.some((b) => b.dead)) {
      this.bodies = this.bodies.filter((b) => !b.dead);
    }
    if (this.joints.some((j) => j.broken || j.a.dead || j.b.dead)) {
      this.joints = this.joints.filter((j) => !j.broken && !j.a.dead && !j.b.dead);
    }
  }

  _anchor(body, lx, ly) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
  }

  _solveJoints() {
    for (let iter = 0; iter < 4; iter++) {
      for (const j of this.joints) {
        if (j.broken || j.a.dead || j.b.dead) continue;
        const pa = this._anchor(j.a, j.ax, j.ay);
        const pb = this._anchor(j.b, j.bx, j.by);
        let dx = pb.x - pa.x;
        let dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        dx /= dist;
        dy /= dist;
        const diff = dist - j.restLength;
        const impulse = diff * 0.55 * (j.soft ?? 1);
        j.peak = Math.max(j.peak, Math.abs(impulse));
        if (Math.abs(impulse) > j.breakAt) {
          j.broken = true;
          if (this.onJointBreak) this.onJointBreak(j);
          continue;
        }
        const totalInv = j.a.invMass + j.b.invMass;
        if (totalInv === 0) continue;
        const corr = impulse / totalInv;
        if (!j.a.isStatic) {
          j.a.x += dx * corr * j.a.invMass;
          j.a.y += dy * corr * j.a.invMass;
        }
        if (!j.b.isStatic) {
          j.b.x -= dx * corr * j.b.invMass;
          j.b.y -= dy * corr * j.b.invMass;
        }
      }
    }
    for (const j of this.joints) j.peak = 0;
    // Angle pass: a rigid pin holds the relative angle the two bodies had
    // when pinned. Two passes a step nudge the angle most of the way back,
    // so a joint bends slowly under a sustained load and snaps (with a
    // sound) once it is bent too far, instead of folding instantly like a
    // hinge. Without this a chain of beams is a mechanism, not a bridge.
    for (let pass = 0; pass < 2; pass++) {
      for (const j of this.joints) {
        if (j.broken || !j.rigid || j.a.dead || j.b.dead) continue;
        // Only box-to-box joints hold an angle: a wheel or a rope node must
        // spin or swing free under a beam instead of twisting it apart.
        if (j.a.kind !== 'box' || j.b.kind !== 'box') continue;
        let d = (j.b.angle - j.a.angle) - j.restAngle;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) > 1.0) {
          j.broken = true;
          if (this.onJointBreak) this.onJointBreak(j);
          continue;
        }
        const totalInvI = j.a.invInertia + j.b.invInertia;
        if (totalInvI === 0) continue;
        const shareA = j.a.invInertia / totalInvI;
        const shareB = j.b.invInertia / totalInvI;
        if (!j.a.isStatic) j.a.angle += d * 0.5 * shareA;
        if (!j.b.isStatic) j.b.angle -= d * 0.5 * shareB;
      }
    }
  }

  _collide() {
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead || !a.collide) continue;
      for (let k = i + 1; k < list.length; k++) {
        const b = list[k];
        if (b.dead || !b.collide) continue;
        if (a.isStatic && b.isStatic) continue;
        if (a.kind === 'circle' && b.kind === 'circle') this._circleCircle(a, b);
        else if (a.kind === 'circle' && b.kind === 'box') this._circleBox(a, b);
        else if (a.kind === 'box' && b.kind === 'circle') this._circleBox(b, a);
        else this._boxBox(a, b);
      }
    }
  }

  _applyImpulse(a, b, nx, ny, px, py, penetration) {
    const raX = px - a.x;
    const raY = py - a.y;
    const rbX = px - b.x;
    const rbY = py - b.y;
    const vaX = a.vx - a.angVel * raY;
    const vaY = a.vy + a.angVel * raX;
    const vbX = b.vx - b.angVel * rbY;
    const vbY = b.vy + b.angVel * rbX;
    const rvx = vbX - vaX;
    const rvy = vbY - vaY;
    const velAlong = rvx * nx + rvy * ny;
    const rest = Math.min(a.rest, b.rest);
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) return;
    // Positional correction first, so resting stacks stop sinking.
    const percent = 0.6;
    const slop = 0.5;
    const corrMag = (Math.max(penetration - slop, 0) / totalInv) * percent;
    if (!a.isStatic) { a.x -= nx * corrMag * a.invMass; a.y -= ny * corrMag * a.invMass; }
    if (!b.isStatic) { b.x += nx * corrMag * b.invMass; b.y += ny * corrMag * b.invMass; }
    if (velAlong > 0) return;
    const raCross = raX * ny - raY * nx;
    const rbCross = rbX * ny - rbY * nx;
    const denom = totalInv + raCross * raCross * a.invInertia + rbCross * rbCross * b.invInertia;
    let jImp = -(1 + rest) * velAlong / denom;
    const normalImpulse = Math.abs(jImp);
    const jx = jImp * nx;
    const jy = jImp * ny;
    if (!a.isStatic) {
      a.vx -= jx * a.invMass;
      a.vy -= jy * a.invMass;
      a.angVel -= a.invInertia * (raX * jy - raY * jx);
    }
    if (!b.isStatic) {
      b.vx += jx * b.invMass;
      b.vy += jy * b.invMass;
      b.angVel += b.invInertia * (rbX * jy - rbY * jx);
    }
    // Friction along the tangent.
    const tx = -ny;
    const ty = nx;
    const vt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.fric * b.fric);
    // Friction is capped by the normal impulse just applied, not by itself.
    jImp = -vt / denom;
    const maxFriction = mu * normalImpulse;
    jImp = Math.max(-maxFriction, Math.min(maxFriction, jImp));
    const fx = jImp * tx;
    const fy = jImp * ty;
    if (!a.isStatic) {
      a.vx -= fx * a.invMass;
      a.vy -= fy * a.invMass;
      a.angVel -= a.invInertia * (raX * fy - raY * fx);
    }
    if (!b.isStatic) {
      b.vx += fx * b.invMass;
      b.vy += fy * b.invMass;
      b.angVel += b.invInertia * (rbX * fy - rbY * fx);
    }
    const impact = Math.abs(velAlong);
    if (impact > 90 && this.onImpact) this.onImpact(impact / 600, px, py);
  }

  _circleCircle(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minDist = a.radius + b.radius;
    if (dist >= minDist || dist === 0) return;
    const nx = dx / dist;
    const ny = dy / dist;
    this._applyImpulse(a, b, nx, ny, a.x + nx * a.radius, a.y + ny * a.radius, minDist - dist);
  }

  _circleBox(circle, box) {
    const c = Math.cos(-box.angle);
    const s = Math.sin(-box.angle);
    const relX = circle.x - box.x;
    const relY = circle.y - box.y;
    const localX = relX * c - relY * s;
    const localY = relX * s + relY * c;
    const hx = box.w / 2;
    const hy = box.h / 2;
    const clampedX = Math.max(-hx, Math.min(hx, localX));
    const clampedY = Math.max(-hy, Math.min(hy, localY));
    let dx = localX - clampedX;
    let dy = localY - clampedY;
    let dist = Math.hypot(dx, dy);
    let nx;
    let ny;
    let depth;
    if (dist === 0) {
      // Circle centre is inside the box: push out along the shallowest axis.
      const px = hx - Math.abs(localX);
      const py = hy - Math.abs(localY);
      if (px < py) {
        nx = localX >= 0 ? 1 : -1;
        ny = 0;
        depth = px + circle.radius;
      } else {
        nx = 0;
        ny = localY >= 0 ? 1 : -1;
        depth = py + circle.radius;
      }
    } else {
      if (dist >= circle.radius) return;
      nx = dx / dist;
      ny = dy / dist;
      depth = circle.radius - dist;
    }
    // Rotate the normal back into world space.
    const wnX = nx * Math.cos(box.angle) - ny * Math.sin(box.angle);
    const wnY = nx * Math.sin(box.angle) + ny * Math.cos(box.angle);
    const contactX = box.x + (clampedX * Math.cos(box.angle) - clampedY * Math.sin(box.angle));
    const contactY = box.y + (clampedX * Math.sin(box.angle) + clampedY * Math.cos(box.angle));
    this._applyImpulse(box, circle, wnX, wnY, contactX, contactY, depth);
  }

  _boxBox(a, b) {
    const axes = this._boxAxes(a).concat(this._boxAxes(b));
    let minOverlap = Infinity;
    let bestAxis = null;
    for (const axis of axes) {
      const projA = this._projectBox(a, axis);
      const projB = this._projectBox(b, axis);
      const overlap = Math.min(projA.max, projB.max) - Math.max(projA.min, projB.min);
      if (overlap <= 0) return;
      if (overlap < minOverlap) {
        minOverlap = overlap;
        bestAxis = axis;
      }
    }
    if (!bestAxis) return;
    let nx = bestAxis.x;
    let ny = bestAxis.y;
    if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    // Contact points sit on the faces that actually touch: take the overlap
    // interval along the tangent axis and use its two ends, so a box resting
    // flat gets two contacts instead of one corner. One contact far from a
    // body's centre turns every impulse into a spin; two spread contacts
    // hold a stack still. Each call carries half the penetration so the two
    // positional corrections add up to one.
    const tx = -ny;
    const ty = nx;
    const cornersA = this._boxCorners(a);
    const cornersB = this._boxCorners(b);
    const dotT = (p) => p.x * tx + p.y * ty;
    const minA = Math.min(...cornersA.map(dotT));
    const maxA = Math.max(...cornersA.map(dotT));
    const minB = Math.min(...cornersB.map(dotT));
    const maxB = Math.max(...cornersB.map(dotT));
    const lo = Math.max(minA, minB);
    const hi = Math.min(maxA, maxB);
    let supportA = cornersA[0];
    let bestDotA = -Infinity;
    for (const p of cornersA) {
      const d = p.x * nx + p.y * ny;
      if (d > bestDotA) {
        bestDotA = d;
        supportA = p;
      }
    }
    let supportB = cornersB[0];
    let bestDotB = Infinity;
    for (const p of cornersB) {
      const d = p.x * nx + p.y * ny;
      if (d < bestDotB) {
        bestDotB = d;
        supportB = p;
      }
    }
    const slideTo = (p, s) => {
      const shift = s - dotT(p);
      return { x: p.x + tx * shift, y: p.y + ty * shift };
    };
    const contactAt = (s) => {
      const pa = slideTo(supportA, s);
      const pb = slideTo(supportB, s);
      return { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
    };
    if (hi - lo > 4) {
      const c1 = contactAt(lo + 1);
      const c2 = contactAt(hi - 1);
      this._applyImpulse(a, b, nx, ny, c1.x, c1.y, minOverlap / 2);
      this._applyImpulse(a, b, nx, ny, c2.x, c2.y, minOverlap / 2);
    } else {
      const c = contactAt((lo + hi) / 2);
      this._applyImpulse(a, b, nx, ny, c.x, c.y, minOverlap);
    }
  }

  _boxAxes(box) {
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    return [{ x: c, y: s }, { x: -s, y: c }];
  }

  _projectBox(box, axis) {
    const corners = this._boxCorners(box);
    let min = Infinity;
    let max = -Infinity;
    for (const p of corners) {
      const d = p.x * axis.x + p.y * axis.y;
      if (d < min) min = d;
      if (d > max) max = d;
    }
    return { min, max };
  }

  _boxCorners(box) {
    const c = Math.cos(box.angle);
    const s = Math.sin(box.angle);
    const hx = box.w / 2;
    const hy = box.h / 2;
    const out = [];
    for (const [lx, ly] of [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]]) {
      out.push({ x: box.x + lx * c - ly * s, y: box.y + lx * s + ly * c });
    }
    return out;
  }
}
