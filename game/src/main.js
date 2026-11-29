// Tumbleworks — main.js: boot, game loop, HUD, and screenshot mode.
// In normal play the loop runs live. With ?shot=<name> in the URL the game
// stages that scene, steps it forward synchronously, draws one frame and
// stops — that is how the screenshots are taken, from the real game code.
import { World } from './world.js';
import { drawWorld } from './render.js';
import { Input, buildToolbar } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { CHALLENGES } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const scoreEl = document.getElementById('score');
const partsEl = document.getElementById('parts');
const challengeList = document.getElementById('challenges');
const overlayEl = document.getElementById('overlay');

const sounds = new SoundBank();
const world = new World((kind, data) => {
  if (kind === 'impact') sounds.thud(data.power);
  if (kind === 'bomb') sounds.boom();
  if (kind === 'challenge') sounds.chime();
  if (kind === 'spawn') sounds.pop();
});

function renderChallenges() {
  challengeList.innerHTML = '';
  for (const c of CHALLENGES) {
    const li = document.createElement('li');
    li.className = world.challengeDone[c.id] ? 'done' : '';
    li.innerHTML = `<span class="check">${world.challengeDone[c.id] ? '✓' : '○'}</span>
      <span class="challenge-title">${c.title} — $${c.reward}</span>
      <span class="challenge-text">${c.text}</span>`;
    challengeList.appendChild(li);
  }
}

function renderHud() {
  scoreEl.textContent = `Score: ${world.score}`;
  const bodies = world.engine.bodies.filter((b) => !b.dead && !b.isStatic).length;
  partsEl.textContent = `Parts: ${bodies}  •  Built: ${world.partsBuilt}  •  Bombs: ${world.bombsUsed}`;
  const done = Object.keys(world.challengeDone).length;
  statusLine.textContent = `Tumbleworks physics sandbox. Score ${world.score}. ${done} of 3 challenges done.`;
  renderChallenges();
}

function markTool(toolId) {
  for (const button of document.querySelectorAll('#toolbar .tool[data-tool]')) {
    button.classList.toggle('active', button.dataset.tool === toolId);
  }
  renderHud();
}

const input = new Input(world, canvas, sounds, markTool);
buildToolbar(world, sounds, markTool);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || '1');

if (shotName) {
  // Screenshot mode: stage, step, draw once, and stop.
  const staged = stageShot(shotName, world);
  overlayEl.textContent = staged.line;
  overlayEl.classList.add('visible');
  drawWorld(ctx, world, 4);
  renderHud();
  markTool(world.tool);
  document.title = `Tumbleworks — ${shotName} shot`;
} else {
  // Live play.
  let last = performance.now();
  let hudTimer = 0;
  function frame(now) {
    const dt = Math.min(1 / 30, Math.max(0.0001, (now - last) / 1000));
    last = now;
    world.step(dt);
    drawWorld(ctx, world, now / 1000);
    // Draw the beam/rope drag preview.
    if (input.dragStart && input.dragCurrent) {
      ctx.save();
      ctx.strokeStyle = world.tool === 'rope' ? '#6b4a26' : 'rgba(255,255,255,0.9)';
      ctx.lineWidth = world.tool === 'rope' ? 3 : 6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(input.dragStart.x, input.dragStart.y);
      ctx.lineTo(input.dragCurrent.x, input.dragCurrent.y);
      ctx.stroke();
      ctx.restore();
    }
    hudTimer += dt;
    if (hudTimer > 0.25) {
      hudTimer = 0;
      renderHud();
    }
    requestAnimationFrame(frame);
  }
  // A few starter parts so the first screen is never empty.
  world.buildStarterScene(3);
  world.step(1 / 60);
  renderHud();
  requestAnimationFrame(frame);
}

// Mute toggle and help, wired in the page footer.
const muteButton = document.getElementById('mute');
if (muteButton) {
  muteButton.addEventListener('click', () => {
    sounds.muted = !sounds.muted;
    muteButton.textContent = sounds.muted ? 'Unmute' : 'Mute';
  });
}
