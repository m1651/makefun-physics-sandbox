// Tumbleworks — world.js: the game state around the physics engine.
// Tools that spawn parts, the three challenges, particles, and the scripted
// scenes the screenshot mode stages.
import { Engine, makeBox, makeCircle } from './physics.js';
import {
  CHALLENGES, HOOP, MATERIALS, SKY_LINE_Y, STAR_PERCHES, WORLD,
} from './config.js';
import { mulberry32, range } from './random.js';

export const TOOL_BALL = 'ball';
export const TOOL_CRATE = 'crate';
export const TOOL_BEAM = 'beam';
export const TOOL_WHEEL = 'wheel';
export const TOOL_ROPE = 'rope';
export const TOOL_BALLOON = 'balloon';
export const TOOL_BOMB = 'bomb';
export const TOOL_GRAB = 'grab';
export const TOOL_ERASE = 'erase';

function groundBodies(engine) {
  const t = WORLD.wallThickness;
  const ground = makeBox(WORLD.width / 2, WORLD.groundY + t / 2, WORLD.width + t * 2, t, MATERIALS.stone, { static: true, materialName: 'stone' });
  const left = makeBox(-t / 2, WORLD.height / 2, t, WORLD.height, MATERIALS.stone, { static: true, materialName: 'stone' });
  const right = makeBox(WORLD.width + t / 2, WORLD.height / 2, t, WORLD.height, MATERIALS.stone, { static: true, materialName: 'stone' });
  engine.addBody(ground);
  engine.addBody(left);
  engine.addBody(right);
  return { ground, left, right };
}

function buildPerches(engine) {
  const perches = [];
  for (const p of STAR_PERCHES) {
    // The post runs from the cap down to the ground and its top stays below
    // the cap's top, so the star rests on the wide cap alone instead of
    // balancing on the post's edge poking through it.
    const postTop = p.y + 14;
    const postHeight = WORLD.groundY - postTop;
    const post = makeBox(p.x, postTop + postHeight / 2, 14, postHeight, MATERIALS.metal, { static: true, materialName: 'metal' });
    engine.addBody(post);
    // A wide cap so the star sits stably instead of balancing on the post.
    const cap = makeBox(p.x, p.y + 8, 56, 12, MATERIALS.metal, { static: true, materialName: 'metal' });
    engine.addBody(cap);
    const star = makeCircle(p.x, p.y - 20, 22, MATERIALS.gold, { materialName: 'gold', star: true });
    star.restitution = 0.2;
    engine.addBody(star);
    perches.push({ post, cap, star, x: p.x, y: p.y, fallen: false });
  }
  return perches;
}

function buildPlatforms(engine) {
  // Two ledges the player can build between, and a ramp on the right.
  const leftLedge = makeBox(150, 640, 260, 26, MATERIALS.stone, { static: true, materialName: 'stone' });
  const rightLedge = makeBox(1130, 640, 260, 26, MATERIALS.stone, { static: true, materialName: 'stone' });
  const ramp = makeBox(1080, 690, 220, 20, MATERIALS.wood, { static: true, angle: -0.35, materialName: 'wood' });
  engine.addBody(leftLedge);
  engine.addBody(rightLedge);
  engine.addBody(ramp);
  return { leftLedge, rightLedge, ramp };
}

export class World {
  constructor(onEvent) {
    this.onEvent = onEvent || (() => {});
    this.engine = new Engine((a, b, speed, x, y) => this.handleImpact(a, b, speed, x, y));
    this.particles = [];
    this.floaters = [];
    this.score = 0;
    this.challengeDone = {};
    this.tool = TOOL_BALL;
    this.paused = false;
    this.wind = 0;
    this.shake = 0;
    this.bombsUsed = 0;
    this.partsBuilt = 0;
    this.rng = mulberry32(20261129);
    this.grabbed = null;
    this.grabSpring = null;
    this.dragStart = null;
    this.reset();
  }

  reset() {
    this.engine = new Engine((a, b, speed, x, y) => this.handleImpact(a, b, speed, x, y));
    this.particles = [];
    this.floaters = [];
    this.score = 0;
    this.challengeDone = {};
    this.bombsUsed = 0;
    this.partsBuilt = 0;
    this.shake = 0;
    this.grabbed = null;
    this.dragStart = null;
    groundBodies(this.engine);
    buildPlatforms(this.engine);
    this.perches = buildPerches(this.engine);
  }

  step(dt) {
    if (this.paused) return;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
    this.engine.wind = this.wind;
    this.engine.step(dt);
    this.updateGrab(dt);
    this.updateParticles(dt);
    this.checkChallenges();
    // Balloons that drift off the top pop quietly.
    for (const b of this.engine.bodies) {
      if (b.isBalloon && b.y < -60 && !b.dead) {
        b.dead = true;
        this.burst(b.x, 10, '#ff7a6e', 10);
      }
    }
  }

  updateGrab(dt) {
    if (!this.grabbed || !this.grabSpring) return;
    const body = this.grabbed;
    const dx = this.grabSpring.x - body.x;
    const dy = this.grabSpring.y - body.y;
    body.vx += dx * 18 * dt;
    body.vy += dy * 18 * dt;
    body.vx *= 1 - 6 * dt;
    body.vy *= 1 - 6 * dt;
  }

  handleImpact(a, b, speed, x, y) {
    const power = Math.min(1, speed / 900);
    if (power > 0.25) {
      this.burst(x, y, '#cfc4ae', Math.floor(4 + power * 10));
      this.onEvent('impact', { speed, x, y, power });
    }
    if (a.isStar || b.isStar) {
      const star = a.isStar ? a : b;
      this.onEvent('star-hit', { star, speed });
    }
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const speed = 40 + this.rng() * 160;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 0.5 + this.rng() * 0.5,
        maxLife: 1,
        size: 2 + this.rng() * 4,
        color,
      });
    }
  }

  confetti(x, y) {
    const colors = ['#f2c230', '#e05252', '#5aa9e6', '#7bc96f', '#b07fe8'];
    for (let i = 0; i < 60; i += 1) {
      const angle = -Math.PI / 2 + (this.rng() - 0.5) * 1.8;
      const speed = 200 + this.rng() * 320;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1 + this.rng() * 0.8,
        maxLife: 1.8,
        size: 3 + this.rng() * 4,
        color: colors[i % colors.length],
        confetti: true,
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += (p.confetti ? 500 : 300) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.2 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < WORLD.height + 20);
    for (const f of this.floaters) f.life -= dt;
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  addFloater(text, x, y, color) {
    this.floaters.push({ text, x, y, life: 1.6, color: color || '#ffffff' });
  }

  award(challengeId, amount, x, y) {
    if (this.challengeDone[challengeId]) return;
    this.challengeDone[challengeId] = true;
    this.score += amount;
    this.addFloater(`+${amount}  ${CHALLENGES.find((c) => c.id === challengeId).title}!`, x, y, '#ffe27a');
    this.confetti(x, y);
    this.onEvent('challenge', { id: challengeId, amount, score: this.score });
  }

  checkChallenges() {
    // Star Topple: every star knocked off its perch (fallen below perch height
    // or rolled away sideways).
    if (!this.challengeDone.stars) {
      let fallen = 0;
      for (const p of this.perches) {
        const star = p.star;
        if (star.dead) { fallen += 1; continue; }
        if (star.y > p.y + 60 || Math.abs(star.x - p.x) > 70) fallen += 1;
      }
      if (fallen >= 3) this.award('stars', 100, WORLD.width / 2, 300);
    }
    // Sky Tower: any dynamic body (not a star, not a balloon) whose top rises
    // above the sky line.
    if (!this.challengeDone.tower) {
      for (const b of this.engine.bodies) {
        if (b.isStatic || b.dead || b.isStar || b.isBalloon) continue;
        const top = b.kind === 'circle' ? b.y - b.r : b.y - Math.max(b.w, b.h) / 2;
        if (top < SKY_LINE_Y) {
          this.award('tower', 150, b.x, top);
          break;
        }
      }
    }
    // Hoop Shot: a ball passes downward through the hoop ring.
    if (!this.challengeDone.hoop) {
      for (const b of this.engine.bodies) {
        if (b.dead || b.kind !== 'circle' || b.isBalloon || b.isStar) continue;
        if (Math.abs(b.x - HOOP.x) < HOOP.r - 6 && Math.abs(b.y - HOOP.y) < 14 && b.vy > 60) {
          this.award('hoop', 100, HOOP.x, HOOP.y - 60);
          break;
        }
      }
    }
  }

  spawnAt(tool, x, y) {
    if (this.engine.bodies.filter((b) => !b.dead).length >= WORLD.maxBodies) return null;
    let body = null;
    if (tool === TOOL_BALL) {
      body = makeCircle(x, y, 20 + this.rng() * 10, MATERIALS.rubber, { materialName: 'rubber' });
    } else if (tool === TOOL_CRATE) {
      const size = 44 + this.rng() * 14;
      body = makeBox(x, y, size, size, MATERIALS.wood, { materialName: 'wood', angle: (this.rng() - 0.5) * 0.4 });
    } else if (tool === TOOL_WHEEL) {
      body = makeCircle(x, y, 26, MATERIALS.metal, { materialName: 'metal' });
      body.restitution = 0.3;
    } else if (tool === TOOL_BALLOON) {
      body = makeCircle(x, y, 24, MATERIALS.balloon, { materialName: 'balloon', balloon: true });
    }
    if (body) {
      this.engine.addBody(body);
      this.partsBuilt += 1;
      this.burst(x, y, '#ffffff', 6);
      this.onEvent('spawn', { tool, x, y });
    }
    return body;
  }

  spawnBeam(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 30 || len > 420) return null;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const beam = makeBox((x1 + x2) / 2, (y1 + y2) / 2, len, 14, MATERIALS.wood, { materialName: 'wood', angle });
    this.engine.addBody(beam);
    this.partsBuilt += 1;
    return beam;
  }

  spawnRope(x1, y1, x2, y2) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 40 || len > 500) return null;
    const segments = Math.max(2, Math.min(8, Math.round(len / 45)));
    let prev = null;
    let first = null;
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const bead = makeCircle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 6, MATERIALS.metal, { materialName: 'metal' });
      bead.restitution = 0.1;
      this.engine.addBody(bead);
      if (i === 0) first = bead;
      if (prev) {
        this.engine.addConstraint({
          a: prev, b: bead, ax: 0, ay: 0, bx: 0, by: 0,
          rest: len / segments, type: 'rope',
        });
      }
      prev = bead;
    }
    this.partsBuilt += 1;
    return first;
  }

  detonate(x, y) {
    this.bombsUsed += 1;
    this.engine.explode(x, y, 300, 55);
    this.shake = 1;
    this.burst(x, y, '#ff9a3c', 40);
    this.burst(x, y, '#5a5a5a', 24);
    this.addFloater('BOOM!', x, y - 40, '#ffb347');
    this.onEvent('bomb', { x, y });
  }

  quake() {
    this.shake = 1;
    for (const b of this.engine.bodies) {
      if (b.isStatic || b.dead) continue;
      b.vx += (this.rng() - 0.5) * 260;
      b.vy -= this.rng() * 160;
      b.angVel += (this.rng() - 0.5) * 4;
    }
    this.onEvent('quake', {});
  }

  bodyAt(x, y) {
    const list = this.engine.bodies;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const b = list[i];
      if (b.dead || b.isStatic) continue;
      if (b.kind === 'circle') {
        if (Math.hypot(b.x - x, b.y - y) <= b.r + 4) return b;
      } else {
        const c = Math.cos(-b.angle);
        const s = Math.sin(-b.angle);
        const lx = (x - b.x) * c - (y - b.y) * s;
        const ly = (x - b.x) * s + (y - b.y) * c;
        if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
      }
    }
    return null;
  }

  eraseAt(x, y) {
    const b = this.bodyAt(x, y);
    if (b && !b.isStar) {
      b.dead = true;
      this.burst(b.x, b.y, '#ffffff', 8);
      this.onEvent('erase', { x: b.x, y: b.y });
      return true;
    }
    return false;
  }

  grabAt(x, y) {
    const b = this.bodyAt(x, y);
    if (b) {
      this.grabbed = b;
      this.grabSpring = { x, y };
      return true;
    }
    return false;
  }

  releaseGrab() {
    if (this.grabbed) {
      this.grabbed = null;
      this.grabSpring = null;
    }
  }

  // ---- scripted scenes for screenshots ----
  // Each builds a fresh world, then steps it forward synchronously with a
  // fixed seed, so the captured frame is a real moment of play.

  buildStarterScene(seed) {
    this.reset();
    this.rng = mulberry32(seed);
    // Two short bridges on stone pillars, balls rolling over them, a tower
    // of crates on the left ledge, and a balloon drifting up. Each beam's
    // ends overlap its supports by a good margin and sit 1 px into them, so
    // the solver never has to guess which face holds the beam up.
    const beamY = 621;
    const pillarL = makeBox(480, 685, 30, 116, MATERIALS.stone, { static: true, materialName: 'stone' });
    this.engine.addBody(pillarL);
    const pillarR = makeBox(800, 685, 30, 116, MATERIALS.stone, { static: true, materialName: 'stone' });
    this.engine.addBody(pillarR);
    this.spawnBeam(240, beamY, 520, beamY);
    this.spawnBeam(760, beamY, 1040, beamY);
    for (let i = 0; i < 3; i += 1) {
      const crate = makeBox(150, 602 - i * 52, 50, 50, MATERIALS.wood, { materialName: 'wood' });
      this.engine.addBody(crate);
    }
    const ball = makeCircle(330, 570, 22, MATERIALS.rubber, { materialName: 'rubber', vx: 80 });
    this.engine.addBody(ball);
    const wheel = makeCircle(900, 570, 26, MATERIALS.metal, { materialName: 'metal', vx: -60 });
    this.engine.addBody(wheel);
    const balloon = makeCircle(560, 640, 24, MATERIALS.balloon, { materialName: 'balloon', balloon: true });
    this.engine.addBody(balloon);
    this.partsBuilt = 12;
  }

  buildVehicleScene(seed) {
    this.reset();
    this.rng = mulberry32(seed);
    // A little rover: chassis beam, two wheels on rods, launched off the ramp.
    const chassis = makeBox(430, 500, 150, 20, MATERIALS.metal, { materialName: 'metal', angle: -0.15 });
    this.engine.addBody(chassis);
    const wheelA = makeCircle(385, 540, 26, MATERIALS.metal, { materialName: 'metal' });
    const wheelB = makeCircle(480, 540, 26, MATERIALS.metal, { materialName: 'metal' });
    this.engine.addBody(wheelA);
    this.engine.addBody(wheelB);
    for (const [wheel, ax] of [[wheelA, -50], [wheelB, 55]]) {
      this.engine.addConstraint({
        a: chassis, b: wheel, ax, ay: 0, bx: 0, by: 0, rest: 42, type: 'rod',
      });
    }
    chassis.vx = 320;
    chassis.vy = -300;
    wheelA.vx = 320;
    wheelA.vy = -300;
    wheelB.vx = 320;
    wheelB.vy = -300;
    chassis.angVel = 0.6;
    const crate = makeBox(1150, 600, 46, 46, MATERIALS.wood, { materialName: 'wood' });
    this.engine.addBody(crate);
    const ball = makeCircle(900, 420, 20, MATERIALS.rubber, { materialName: 'rubber', vx: -60 });
    this.engine.addBody(ball);
    this.partsBuilt = 6;
  }

  buildCollapseScene(seed) {
    this.reset();
    this.rng = mulberry32(seed);
    // A tall crate-and-beam tower with a bomb going off at its foot.
    // Centred at x=420 so it clears the middle star perch at x=640.
    const towerX = 420;
    const baseY = WORLD.groundY;
    for (let level = 0; level < 6; level += 1) {
      const y = baseY - 26 - level * 52;
      for (const dx of [-52, 0, 52]) {
        const crate = makeBox(towerX + dx, y, 50, 50, MATERIALS.wood, { materialName: 'wood' });
        this.engine.addBody(crate);
      }
      if (level % 2 === 1) {
        this.spawnBeam(towerX - 80, y - 26, towerX + 80, y - 26);
      }
    }
    const ball = makeCircle(300, 300, 22, MATERIALS.rubber, { materialName: 'rubber', vx: 120 });
    this.engine.addBody(ball);
    const wheel = makeCircle(820, 260, 26, MATERIALS.metal, { materialName: 'metal', vx: -140 });
    this.engine.addBody(wheel);
    this.detonate(towerX, baseY - 40);
    this.partsBuilt = 20;
  }

  buildResultScene(seed) {
    this.reset();
    this.rng = mulberry32(seed);
    // The tower stands, the stars are down on the ground, the hoop is scored:
    // the visible result of a finished build. Crates alone, two columns, so
    // the tower stands instead of toppling. Centred at x=520 so it clears
    // the middle star perch at x=640 and the challenges panel at the left.
    const towerX = 520;
    for (let level = 0; level < 5; level += 1) {
      const y = WORLD.groundY - 26 - level * 52;
      for (const dx of [-26, 26]) {
        const crate = makeBox(towerX + dx, y, 50, 50, MATERIALS.wood, { materialName: 'wood' });
        this.engine.addBody(crate);
      }
    }
    const topBall = makeCircle(towerX, WORLD.groundY - 5 * 52 - 46, 20, MATERIALS.rubber, { materialName: 'rubber' });
    this.engine.addBody(topBall);
    for (const p of this.perches) {
      p.star.x = p.x + range(this.rng, -30, 30);
      p.star.y = WORLD.groundY - 22;
      p.star.vx = range(this.rng, -40, 40);
    }
    this.score = 350;
    this.challengeDone = { stars: true, tower: true, hoop: true };
    this.partsBuilt = 18;
  }
}
