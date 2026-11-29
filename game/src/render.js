// Tumbleworks — render.js: everything the player sees, drawn on one canvas.
// Materials get texture from gradients and grain lines, never from images,
// so the game ships as plain files and renders the same everywhere.
import { HOOP, SKY_LINE_Y, WORLD } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx, x, y, r, color, dark) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  grad.addColorStop(0, '#ffe27a');
  grad.addColorStop(1, color);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = dark;
  ctx.stroke();
}

function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  grad.addColorStop(0, '#7ec8f2');
  grad.addColorStop(0.55, '#bfe6f7');
  grad.addColorStop(1, '#f7e8c9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 260 + time * 12) % (WORLD.width + 240)) - 120;
    const cy = 70 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 45, cy + 8, 50, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48, cy + 9, 46, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#8fbf7f';
  ctx.beginPath();
  ctx.moveTo(0, WORLD.groundY);
  ctx.quadraticCurveTo(220, 620, 480, WORLD.groundY);
  ctx.quadraticCurveTo(760, 600, 1000, WORLD.groundY);
  ctx.quadraticCurveTo(1180, 660, WORLD.width, WORLD.groundY);
  ctx.lineTo(WORLD.width, WORLD.height);
  ctx.lineTo(0, WORLD.height);
  ctx.closePath();
  ctx.fill();
  // Sky line: the height a tower must beat for the Sky Tower challenge.
  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, SKY_LINE_Y);
  ctx.lineTo(WORLD.width, SKY_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SKY LINE — build above this!', 14, SKY_LINE_Y - 10);
  ctx.restore();
}

function drawGround(ctx) {
  const grad = ctx.createLinearGradient(0, WORLD.groundY, 0, WORLD.height);
  grad.addColorStop(0, '#8a6b45');
  grad.addColorStop(0.25, '#6d5433');
  grad.addColorStop(1, '#4e3a22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, WORLD.groundY, WORLD.width, WORLD.height - WORLD.groundY);
  ctx.fillStyle = '#6fae4e';
  ctx.fillRect(0, WORLD.groundY, WORLD.width, 10);
  ctx.fillStyle = '#5d9c40';
  for (let x = 8; x < WORLD.width; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, WORLD.groundY + 10);
    ctx.lineTo(x + 5, WORLD.groundY - 4);
    ctx.lineTo(x + 10, WORLD.groundY + 10);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHoop(ctx) {
  ctx.save();
  ctx.translate(HOOP.x, HOOP.y);
  ctx.strokeStyle = '#c98a12';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, HOOP.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffe27a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, HOOP.r - 4, 0, Math.PI * 2);
  ctx.stroke();
  // Net.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 12, 0);
    ctx.lineTo(i * 8, 34);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-HOOP.r + 6, 16);
  ctx.lineTo(HOOP.r - 6, 16);
  ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.kind === 'circle') {
    if (b.isStar) {
      ctx.restore();
      drawStar(ctx, b.x, b.y, b.r, b.color, b.dark);
      return;
    }
    const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.35, b.r * 0.1, 0, 0, b.r);
    grad.addColorStop(0, b.light);
    grad.addColorStop(0.7, b.color);
    grad.addColorStop(1, b.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = b.dark;
    ctx.stroke();
    if (b.isBalloon) {
      // Knot and string.
      ctx.fillStyle = b.dark;
      ctx.beginPath();
      ctx.moveTo(-6, b.r - 2);
      ctx.lineTo(6, b.r - 2);
      ctx.lineTo(0, b.r + 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,60,60,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, b.r + 8);
      ctx.quadraticCurveTo(8, b.r + 30, -4, b.r + 52);
      ctx.stroke();
    } else {
      // Shine and a spin marker so rolling reads.
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.35, -b.r * 0.4, b.r * 0.28, b.r * 0.16, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = b.dark;
      ctx.beginPath();
      ctx.arc(b.r * 0.55, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const grad = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
    grad.addColorStop(0, b.light);
    grad.addColorStop(0.55, b.color);
    grad.addColorStop(1, b.dark);
    ctx.fillStyle = grad;
    roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 4);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = b.dark;
    ctx.stroke();
    if (b.material === 'wood') {
      ctx.strokeStyle = 'rgba(90,55,15,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 6, -b.h / 4);
      ctx.lineTo(b.w / 2 - 6, -b.h / 4);
      ctx.moveTo(-b.w / 2 + 6, b.h / 4);
      ctx.lineTo(b.w / 2 - 6, b.h / 4);
      ctx.stroke();
      // Corner bolts.
      ctx.fillStyle = 'rgba(60,35,10,0.7)';
      for (const [bx, by] of [[-b.w / 2 + 8, -b.h / 2 + 8], [b.w / 2 - 8, -b.h / 2 + 8], [-b.w / 2 + 8, b.h / 2 - 8], [b.w / 2 - 8, b.h / 2 - 8]]) {
        ctx.beginPath();
        ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.material === 'metal') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-b.w / 2 + 4, -b.h / 2 + 4, b.w - 8, 5);
      ctx.fillStyle = b.dark;
      for (const [bx, by] of [[-b.w / 2 + 9, 0], [b.w / 2 - 9, 0]]) {
        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.material === 'stone') {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, 0);
      ctx.lineTo(b.w / 2, 0);
      ctx.stroke();
    }
    // Motion streaks on fast bodies.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 420) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 - 14, 0);
      ctx.lineTo(-b.w / 2 - 34, 0);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawConstraints(ctx, world) {
  for (const c of world.engine.constraints) {
    if (c.broken) continue;
    const ax = c.a.x + (c.ax || 0) * Math.cos(c.a.angle) - (c.ay || 0) * Math.sin(c.a.angle);
    const ay = c.a.y + (c.ax || 0) * Math.sin(c.a.angle) + (c.ay || 0) * Math.cos(c.a.angle);
    const bx = c.b.x + (c.bx || 0) * Math.cos(c.b.angle) - (c.by || 0) * Math.sin(c.b.angle);
    const by = c.b.y + (c.bx || 0) * Math.sin(c.b.angle) + (c.by || 0) * Math.cos(c.b.angle);
    ctx.strokeStyle = c.type === 'rope' ? '#6b4a26' : '#3c3c3c';
    ctx.lineWidth = c.type === 'rope' ? 3 : 5;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.confetti) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 6);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  for (const f of world.floaters) {
    const alpha = Math.min(1, f.life);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(f.text, f.x, f.y - (1.6 - f.life) * 30);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - (1.6 - f.life) * 30);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, world) {
  const done = Object.keys(world.challengeDone).length;
  if (done === 3) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,30,20,0.72)';
    roundRect(ctx, WORLD.width / 2 - 300, 150, 600, 92, 14);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('ALL CHALLENGES COMPLETE!', WORLD.width / 2, 192);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Final score: ${world.score}  •  Parts built: ${world.partsBuilt}`, WORLD.width / 2, 224);
    ctx.restore();
  }
}

export function drawWorld(ctx, world, time) {
  ctx.save();
  if (world.shake > 0) {
    const mag = world.shake * 7;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawSky(ctx, time);
  drawGround(ctx);
  drawHoop(ctx);
  // Perch posts under the stars, with a wide cap the star rests on.
  for (const p of world.perches) {
    ctx.fillStyle = '#5d6874';
    ctx.fillRect(p.x - 7, p.y + 14, 14, WORLD.groundY - (p.y + 14));
    ctx.fillStyle = '#3c444d';
    ctx.fillRect(p.x - 28, p.y + 2, 56, 12);
  }
  drawConstraints(ctx, world);
  for (const b of world.engine.bodies) {
    if (b.dead) continue;
    // The ground and walls are drawn by the scenery; skip static stone slabs
    // except the ledges and ramp, which read as platforms.
    if (b.isStatic && b.material === 'stone' && b.y > WORLD.groundY) continue;
    if (b.isStatic && b.x < 0) continue;
    if (b.isStatic && b.x > WORLD.width) continue;
    drawBody(ctx, b);
  }
  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  drawBanner(ctx, world);
  // Grab line.
  if (world.grabbed && world.grabSpring) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(world.grabSpring.x, world.grabSpring.y);
    ctx.lineTo(world.grabbed.x, world.grabbed.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}
