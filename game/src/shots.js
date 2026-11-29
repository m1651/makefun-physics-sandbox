// Tumbleworks — shots.js: the staged scenes behind ?shot=.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { WORLD } from './config.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const BUILD_SECONDS = 0.6;
const COLLAPSE_SECONDS = 1.0;
const RESULT_SECONDS = 2.5;

/**
 * Stage the named scene (start, build, collapse or result; any other name is
 * start) on `world` and return the overlay line to show over the frame.
 */
export function stageShot(name, world) {
  if (name === 'build') {
    world.buildVehicleScene(7);
    for (let i = 0; i < BUILD_SECONDS / STEP; i += 1) world.step(STEP);
    return { line: 'A rover mid-flight — chassis, wheels and rods, built by hand', score: world.score };
  }
  if (name === 'collapse') {
    world.buildCollapseScene(11);
    for (let i = 0; i < COLLAPSE_SECONDS / STEP; i += 1) world.step(STEP);
    return { line: 'The tower comes down — one bomb at its foot', score: world.score };
  }
  if (name === 'result') {
    world.buildResultScene(21);
    for (let i = 0; i < RESULT_SECONDS / STEP; i += 1) world.step(STEP);
    return { line: 'All three challenges done — score 350', score: world.score };
  }
  world.buildStarterScene(3);
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP);
  return { line: 'A bridge, a rolling ball and a tower in progress', score: world.score };
}

export function shotNames() {
  return ['start', 'build', 'collapse', 'result'];
}

export { WORLD };
