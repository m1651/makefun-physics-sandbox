// Tumbleworks — physics engine.
// A small impulse solver written for this game: circles and oriented boxes,
// rod / rope / spring constraints, and a sequential-impulse collision pass.
// Nothing here is copied from a physics library; the shapes are simple on
// purpose, so the sandbox stays predictable when it gets chaotic.
import { WORLD } from './config.js';

let nextBodyId = 1;

export function makeCircle(x, y, radius, material, opts = {}) {
  const density = material.density;
  const mass = density * Math.PI * radius * radius * 0.004;
  return {
    id: nextBodyId,
    kind: 'circle',
    x, y, vx: opts.vx || 0, vy: opts.vy || 0,
    angle: opts.angle || 0, angVel: opts.angVel || 0,
    r: radius,
    mass, invMass: opts.static ? 0 : 1 / mass,
    inertia: 0.5 * mass * radius * radius,
    invInertia: opts.static ? 0 : 1 / (0.5 * mass * radius * radius),
    restitution: material.restitution,
    friction: material.friction,
    material: opts.materialName || 'rubber',
    color: material.color, dark: material.dark, light: material.light,
    isStatic: !!opts.static,
    isBalloon: !!opts.balloon,
    isStar: !!opts.star,
    isSensor: !!opts.sensor,
    dead: false,
    sleep: 0,
  };
}

export function makeBox(x, y, w, h, material, opts = {}) {
  const density = material.density;
  const mass = density * w * h * 0.004;
  return {
    id: nextBodyId,
    kind: 'box',
    x, y, vx: opts.vx || 0, vy: opts.vy || 0,
    angle: opts.angle || 0, angVel: opts.angVel || 0,
    w, h,
    mass, invMass: opts.static ? 0 : 1 / mass,
    inertia: (mass * (w * w + h * h)) / 12,
    invInertia: opts.static ? 0 : 12 / (mass * (w * w + h * h)),
    restitution: material.restitution,
    friction: material.friction,
    material: opts.materialName || 'wood',
    color: material.color, dark: material.dark, light: material.light,
    isStatic: !!opts.static,
    isStar: !!opts.star,
    dead: false,
    sleep: 0,
  };
}

function bodyVertices(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  return [
    { x: b.x - hw * c + hh * s, y: b.y - hw * s - hh * c },
    { x: b.x + hw * c + hh * s, y: b.y + hw * s - hh * c },
    { x: b.x + hw * c - hh * s, y: b.y + hw * s + hh * c },
    { x: b.x - hw * c - hh * s, y: b.y - hw * s + hh * c },
  ];
}

function projectOnto(vertices, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of vertices) {
    const d = v.x * ax + v.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

export class Engine {
  constructor(onImpact) {
    this.bodies = [];
    this.constraints = [];
    this.onImpact = onImpact || (() => {});
    this.wind = 0;
    this.gravityScale = 1;
    this.time = 0;
  }

  addBody(body) {
    body.id = nextBodyId;
    nextBodyId += 1;
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    body.dead = true;
  }

  addConstraint(c) {
    this.constraints.push(c);
    return c;
  }

  clearDynamic() {
    for (const b of this.bodies) if (!b.isStatic) b.dead = true;
    this.constraints.length = 0;
  }

  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.isStatic || b.dead) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > radius) continue;
      const fall = 1 - d / radius;
      const impulse = power * fall;
      b.vx += (dx / d) * impulse * b.invMass * 60;
      b.vy += (dy / d) * impulse * b.invMass * 60 - impulse * 0.35;
      b.angVel += (Math.random() - 0.5) * 6 * fall;
    }
  }

  step(dt) {
    // Substeps: smaller steps keep stacked boxes stable, because each
    // sequential-impulse pass then corrects a smaller velocity error and the
    // residual rotation that tips a stack stays tiny.
    const substeps = 4;
    const sub = dt / substeps;
    for (let i = 0; i < substeps; i += 1) this.stepOnce(sub);
    // Drop dead bodies and anything that fell out of the world.
    this.bodies = this.bodies.filter((b) => {
      if (b.dead) return false;
      if (b.y > WORLD.height + 400 || b.x < -400 || b.x > WORLD.width + 400) return false;
      return true;
    });
    this.constraints = this.constraints.filter((c) => !c.a.dead && !c.b.dead && !c.broken);
  }

  stepOnce(dt) {
    this.time += dt;
    const g = WORLD.gravity * this.gravityScale;
    for (const b of this.bodies) {
      if (b.isStatic || b.dead) continue;
      b.vy += g * dt;
      if (b.isBalloon) {
        // Gentle lift, capped: a balloon drifts up slowly instead of rocketing off.
        b.vy -= g * 1.9 * dt;
        b.vy = Math.max(-120, Math.min(200, b.vy));
      }
      b.vx += this.wind * dt;
      b.vx *= 1 - WORLD.airDrag * dt;
      b.vy *= 1 - WORLD.airDrag * dt * 0.4;
      b.angVel *= 1 - WORLD.angularDrag * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.angVel * dt;
    }
    for (let i = 0; i < WORLD.solverIterations; i += 1) this.solveConstraints();
    // Several collision passes per step: one pass cannot settle a stack,
    // because each body is pushed by the one above it in the same step.
    for (let i = 0; i < 4; i += 1) this.collide(dt);
    // Drop dead bodies and anything that fell out of the world.
    this.bodies = this.bodies.filter((b) => {
      if (b.dead) return false;
      if (b.y > WORLD.height + 400 || b.x < -400 || b.x > WORLD.width + 400) return false;
      return true;
    });
    this.constraints = this.constraints.filter((c) => !c.a.dead && !c.b.dead && !c.broken);
  }

  solveConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const ax = c.a.x + (c.ax || 0) * Math.cos(c.a.angle) - (c.ay || 0) * Math.sin(c.a.angle);
      const ay = c.a.y + (c.ax || 0) * Math.sin(c.a.angle) + (c.ay || 0) * Math.cos(c.a.angle);
      const bx = c.b.x + (c.bx || 0) * Math.cos(c.b.angle) - (c.by || 0) * Math.sin(c.b.angle);
      const by = c.b.y + (c.bx || 0) * Math.sin(c.b.angle) + (c.by || 0) * Math.cos(c.b.angle);
      let dx = bx - ax;
      let dy = by - ay;
      const dist = Math.hypot(dx, dy) || 0.0001;
      dx /= dist;
      dy /= dist;
      if (c.type === 'rope' && dist <= c.rest) continue;
      const error = dist - c.rest;
      const stiffness = c.type === 'spring' ? 0.08 : 0.5;
      const totalInv = c.a.invMass + c.b.invMass;
      if (totalInv === 0) continue;
      const correction = error * stiffness;
      const impulse = correction / totalInv;
      if (c.type === 'rod' && c.rest > 1 && Math.abs(error) > c.rest * 0.9) {
        c.broken = true;
        continue;
      }
      c.a.x += dx * impulse * c.a.invMass;
      c.a.y += dy * impulse * c.a.invMass;
      c.b.x -= dx * impulse * c.b.invMass;
      c.b.y -= dy * impulse * c.b.invMass;
    }
  }

  collide(dt) {
    const list = this.bodies;
    for (let i = 0; i < list.length; i += 1) {
      const a = list[i];
      if (a.dead) continue;
      for (let j = i + 1; j < list.length; j += 1) {
        const b = list[j];
        if (b.dead) continue;
        if (a.isStatic && b.isStatic) continue;
        if (a.isSensor || b.isSensor) continue;
        this.collidePair(a, b, dt);
      }
    }
  }

  collidePair(a, b, dt) {
    if (a.kind === 'circle' && b.kind === 'circle') return this.circleCircle(a, b, dt);
    if (a.kind === 'circle' && b.kind === 'box') return this.circleBox(a, b, dt);
    if (a.kind === 'box' && b.kind === 'circle') return this.circleBox(b, a, dt);
    return this.boxBox(a, b, dt);
  }

  circleCircle(a, b, dt) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min || dist === 0) return;
    const nx = dx / dist;
    const ny = dy / dist;
    this.resolveImpulse(a, b, nx, ny, min - dist, a.x + nx * a.r, a.y + ny * a.r, dt);
  }

  circleBox(circle, box, dt) {
    const c = Math.cos(-box.angle);
    const s = Math.sin(-box.angle);
    const relX = circle.x - box.x;
    const relY = circle.y - box.y;
    const localX = relX * c - relY * s;
    const localY = relX * s + relY * c;
    const hw = box.w / 2;
    const hh = box.h / 2;
    const clampedX = Math.max(-hw, Math.min(hw, localX));
    const clampedY = Math.max(-hh, Math.min(hh, localY));
    let dx = localX - clampedX;
    let dy = localY - clampedY;
    let dist = Math.hypot(dx, dy);
    let nx;
    let ny;
    let depth;
    if (dist === 0) {
      // Circle centre is inside the box: push out along the smallest axis.
      // The normal points from the circle toward the box, so the correction
      // moves the circle out of the box instead of deeper into it.
      const pushX = hw - Math.abs(localX);
      const pushY = hh - Math.abs(localY);
      if (pushX < pushY) {
        nx = localX > 0 ? -1 : 1;
        ny = 0;
        depth = pushX + circle.r;
      } else {
        nx = 0;
        ny = localY > 0 ? -1 : 1;
        depth = pushY + circle.r;
      }
    } else {
      if (dist >= circle.r) return;
      // (dx, dy) runs from the box surface toward the circle centre, so the
      // normal from the circle to the box is its negation.
      nx = -dx / dist;
      ny = -dy / dist;
      depth = circle.r - dist;
    }
    const wc = Math.cos(box.angle);
    const ws = Math.sin(box.angle);
    const worldNx = nx * wc - ny * ws;
    const worldNy = nx * ws + ny * wc;
    const contactX = box.x + (clampedX * wc - clampedY * ws);
    const contactY = box.y + (clampedX * ws + clampedY * wc);
    this.resolveImpulse(circle, box, worldNx, worldNy, depth, contactX, contactY, dt);
  }

  boxBox(a, b, dt) {
    const va = bodyVertices(a);
    const vb = bodyVertices(b);
    const axes = [];
    // One axis per box edge direction (two per box are enough).
    const pushAxis = (p, q) => {
      const ex = q.x - p.x;
      const ey = q.y - p.y;
      const len = Math.hypot(ex, ey) || 1;
      axes.push({ x: -ey / len, y: ex / len });
    };
    pushAxis(va[0], va[1]);
    pushAxis(va[1], va[2]);
    pushAxis(vb[0], vb[1]);
    pushAxis(vb[1], vb[2]);
    let bestOverlap = Infinity;
    let bestAxis = null;
    for (const axis of axes) {
      const pa = projectOnto(va, axis.x, axis.y);
      const pb = projectOnto(vb, axis.x, axis.y);
      const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
      if (overlap <= 0) return;
      if (overlap < bestOverlap) {
        bestOverlap = overlap;
        bestAxis = axis;
      }
    }
    if (!bestAxis) return;
    // Point the normal from A toward B.
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (dx * bestAxis.x + dy * bestAxis.y < 0) {
      bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
    }
    // Contact manifold: the vertices of each box that push past the other's
    // face along the normal, deepest first, at most two — and only where the
    // vertex sits inside the other box's span along the tangent, so a wide
    // ground slab does not lend its far corners as contact points. One
    // contact at the midpoint of the two centres would sit far from either
    // body and turn every resting box into a spinner; two real contact
    // points let a stack stand.
    const dot = (v) => v.x * bestAxis.x + v.y * bestAxis.y;
    const tangent = { x: -bestAxis.y, y: bestAxis.x };
    const tdot = (v) => v.x * tangent.x + v.y * tangent.y;
    let minB = Infinity;
    let maxA = -Infinity;
    let minTB = Infinity;
    let maxTB = -Infinity;
    let minTA = Infinity;
    let maxTA = -Infinity;
    for (const v of vb) { minB = Math.min(minB, dot(v)); minTB = Math.min(minTB, tdot(v)); maxTB = Math.max(maxTB, tdot(v)); }
    for (const v of va) { maxA = Math.max(maxA, dot(v)); minTA = Math.min(minTA, tdot(v)); maxTA = Math.max(maxTA, tdot(v)); }
    const points = [];
    for (const v of va) {
      const depth = dot(v) - minB;
      const t = tdot(v);
      if (depth > 0 && t >= minTB - 1 && t <= maxTB + 1) points.push({ x: v.x, y: v.y, depth });
    }
    for (const v of vb) {
      const depth = maxA - dot(v);
      const t = tdot(v);
      if (depth > 0 && t >= minTA - 1 && t <= maxTA + 1) points.push({ x: v.x, y: v.y, depth });
    }
    points.sort((p, q) => q.depth - p.depth);
    const manifold = points.slice(0, 2);
    if (manifold.length === 0) {
      manifold.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, depth: bestOverlap });
    }
    this.resolveManifold(a, b, bestAxis.x, bestAxis.y, bestOverlap, manifold, dt);
  }

  resolveManifold(a, b, nx, ny, depth, points, dt) {
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) return;
    // Positional correction once for the pair, split by inverse mass.
    const percent = 0.8;
    const slop = 0.5;
    const correction = (Math.max(depth - slop, 0) / totalInv) * percent;
    a.x -= nx * correction * a.invMass;
    a.y -= ny * correction * a.invMass;
    b.x += nx * correction * b.invMass;
    b.y += ny * correction * b.invMass;
    for (const p of points) this.resolveImpulse(a, b, nx, ny, p.depth, p.x, p.y, dt, true);
  }

  resolveImpulse(a, b, nx, ny, depth, cx, cy, dt, skipCorrection) {
    const totalInv = a.invMass + b.invMass;
    if (totalInv === 0) return;
    if (!skipCorrection) {
      // Positional correction, split by inverse mass.
      const percent = 0.8;
      const slop = 0.5;
      const correction = (Math.max(depth - slop, 0) / totalInv) * percent;
      a.x -= nx * correction * a.invMass;
      a.y -= ny * correction * a.invMass;
      b.x += nx * correction * b.invMass;
      b.y += ny * correction * b.invMass;
    }
    // Relative velocity at the contact point, with rotation.
    const rax = cx - a.x;
    const ray = cy - a.y;
    const rbx = cx - b.x;
    const rby = cy - b.y;
    const avx = a.vx - a.angVel * ray;
    const avy = a.vy + a.angVel * rax;
    const bvx = b.vx - b.angVel * rby;
    const bvy = b.vy + b.angVel * rbx;
    const rvx = bvx - avx;
    const rvy = bvy - avy;
    const velAlong = rvx * nx + rvy * ny;
    const impactSpeed = -velAlong;
    if (velAlong < 0) {
      // No bounce for gentle resting contacts: a resting body that bounces
      // a little every step never settles and the stack jitters apart.
      const restitution = impactSpeed > 80 ? Math.min(a.restitution, b.restitution) : 0;
      const angularA = a.invInertia * (rax * ny - ray * nx) ** 2;
      const angularB = b.invInertia * (rbx * ny - rby * nx) ** 2;
      const denom = totalInv + angularA + angularB;
      let j = (-(1 + restitution) * velAlong) / denom;
      const jx = j * nx;
      const jy = j * ny;
      a.vx -= jx * a.invMass;
      a.vy -= jy * a.invMass;
      a.angVel -= a.invInertia * (rax * jy - ray * jx);
      b.vx += jx * b.invMass;
      b.vy += jy * b.invMass;
      b.angVel += b.invInertia * (rbx * jy - rby * jx);
      // Tangential friction.
      const tx = -ny;
      const ty = nx;
      const rvTx = (b.vx - b.angVel * rby - (a.vx - a.angVel * ray)) * tx
        + (b.vy + b.angVel * rbx - (a.vy + a.angVel * rax)) * ty;
      const friction = Math.sqrt(a.friction * b.friction);
      let jt = -rvTx / denom;
      jt = Math.max(-j * friction, Math.min(j * friction, jt));
      a.vx -= jt * tx * a.invMass;
      a.vy -= jt * ty * a.invMass;
      b.vx += jt * tx * b.invMass;
      b.vy += jt * ty * b.invMass;
      if (impactSpeed > 260) this.onImpact(a, b, impactSpeed, cx, cy);
    }
    void dt;
  }
}
