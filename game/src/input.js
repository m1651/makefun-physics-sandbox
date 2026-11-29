// Tumbleworks — input.js: mouse and keyboard play, plus the toolbar wiring.
// Pointer coordinates are scaled from the canvas box to world coordinates.
import { TOOLS } from './config.js';
import {
  TOOL_BALLOON, TOOL_BEAM, TOOL_BOMB, TOOL_ERASE, TOOL_GRAB, TOOL_ROPE,
} from './world.js';

export class Input {
  constructor(world, canvas, sounds, onToolChange) {
    this.world = world;
    this.canvas = canvas;
    this.sounds = sounds;
    this.onToolChange = onToolChange || (() => {});
    this.pointer = { x: 0, y: 0, down: false };
    this.dragStart = null;
    this.dragCurrent = null;
    this.bind();
  }

  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (1280 / rect.width),
      y: (clientY - rect.top) * (800 / rect.height),
    };
  }

  bind() {
    this.canvas.addEventListener('pointerdown', (event) => {
      this.sounds.resume();
      const p = this.toWorld(event.clientX, event.clientY);
      this.pointer = { x: p.x, y: p.y, down: true };
      this.canvas.setPointerCapture(event.pointerId);
      this.press(p.x, p.y);
    });
    this.canvas.addEventListener('pointermove', (event) => {
      const p = this.toWorld(event.clientX, event.clientY);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      if (this.world.grabbed && this.world.grabSpring) {
        this.world.grabSpring.x = p.x;
        this.world.grabSpring.y = p.y;
      }
      if (this.dragStart) this.dragCurrent = p;
    });
    const release = (event) => {
      if (!this.pointer.down) return;
      this.pointer.down = false;
      const p = this.toWorld(event.clientX, event.clientY);
      this.release(p.x, p.y);
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
    window.addEventListener('keydown', (event) => {
      if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
      const tool = TOOLS.find((t) => t.key === event.key);
      if (tool) {
        this.setTool(tool.id);
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        this.world.paused = !this.world.paused;
      } else if (event.key === 'c' || event.key === 'C') {
        this.world.reset();
      } else if (event.key === 'q' || event.key === 'Q') {
        this.world.quake();
      } else if (event.key === 'g' || event.key === 'G') {
        this.world.engine.gravityScale = this.world.engine.gravityScale === 1 ? -1 : 1;
      }
    });
  }

  setTool(toolId) {
    this.world.tool = toolId;
    this.world.releaseGrab();
    this.dragStart = null;
    this.dragCurrent = null;
    this.sounds.click();
    this.onToolChange(toolId);
  }

  press(x, y) {
    const tool = this.world.tool;
    if (tool === TOOL_GRAB) {
      this.world.grabAt(x, y);
      return;
    }
    if (tool === TOOL_ERASE) {
      this.world.eraseAt(x, y);
      return;
    }
    if (tool === TOOL_BOMB) {
      this.world.detonate(x, y);
      this.sounds.boom();
      return;
    }
    if (tool === TOOL_BEAM || tool === TOOL_ROPE) {
      this.dragStart = { x, y };
      this.dragCurrent = { x, y };
      return;
    }
    const body = this.world.spawnAt(tool, x, y);
    if (body) this.sounds.pop();
  }

  release(x, y) {
    const tool = this.world.tool;
    if (tool === TOOL_GRAB) {
      this.world.releaseGrab();
      return;
    }
    if (this.dragStart) {
      if (tool === TOOL_BEAM) this.world.spawnBeam(this.dragStart.x, this.dragStart.y, x, y);
      if (tool === TOOL_ROPE) this.world.spawnRope(this.dragStart.x, this.dragStart.y, x, y);
      this.sounds.pop();
      this.dragStart = null;
      this.dragCurrent = null;
    }
  }
}

export function buildToolbar(world, sounds, onToolChange) {
  const bar = document.getElementById('toolbar');
  bar.innerHTML = '';
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.className = 'tool';
    button.dataset.tool = tool.id;
    button.title = `${tool.label} (${tool.key}) — ${tool.hint}`;
    button.innerHTML = `<span class="tool-key">${tool.key}</span> ${tool.label}`;
    button.addEventListener('click', () => {
      world.tool = tool.id;
      world.releaseGrab();
      sounds.click();
      onToolChange(tool.id);
    });
    bar.appendChild(button);
  }
  const actions = [
    { id: 'quake', label: 'Quake (Q)', run: () => { world.quake(); sounds.boom(); } },
    { id: 'wind-left', label: 'Wind ◀', run: () => { world.wind = world.wind > 0 ? 0 : -160; } },
    { id: 'wind-right', label: 'Wind ▶', run: () => { world.wind = world.wind < 0 ? 0 : 160; } },
    { id: 'flip-gravity', label: 'Flip gravity (G)', run: () => { world.engine.gravityScale *= -1; } },
    { id: 'pause', label: 'Pause (Space)', run: () => { world.paused = !world.paused; } },
    { id: 'clear', label: 'Clear (C)', run: () => { world.reset(); } },
  ];
  for (const action of actions) {
    const button = document.createElement('button');
    button.className = 'tool action';
    button.id = `action-${action.id}`;
    button.textContent = action.label;
    button.addEventListener('click', () => {
      sounds.click();
      action.run();
    });
    bar.appendChild(button);
  }
  onToolChange(world.tool);
}
