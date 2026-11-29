// Tumbleworks — a physics sandbox game.
// config.js: the world's constants. Every number here is a tuning choice for
// how heavy, bouncy and breakable the sandbox feels.
export const WORLD = {
  width: 1280,
  height: 800,
  gravity: 980,
  airDrag: 0.12,
  angularDrag: 0.4,
  maxBodies: 220,
  solverIterations: 6,
  groundY: 736,
  wallThickness: 60,
};

export const MATERIALS = {
  wood: { density: 0.9, restitution: 0.15, friction: 0.7, color: '#b07a3e', dark: '#8a5c28', light: '#d29a55' },
  metal: { density: 2.4, restitution: 0.25, friction: 0.35, color: '#8d99a6', dark: '#5d6874', light: '#c3ccd6' },
  rubber: { density: 1.1, restitution: 0.82, friction: 0.9, color: '#e05252', dark: '#a83232', light: '#ff7a6e' },
  stone: { density: 2.8, restitution: 0.05, friction: 0.9, color: '#7d7a72', dark: '#57544d', light: '#a09d94' },
  glass: { density: 1.4, restitution: 0.35, friction: 0.2, color: '#9fd8e8', dark: '#6fb3c6', light: '#d6f2fa' },
  gold: { density: 1.6, restitution: 0.45, friction: 0.5, color: '#f2c230', dark: '#b98f14', light: '#ffe27a' },
  balloon: { density: 0.08, restitution: 0.6, friction: 0.4, color: '#e05252', dark: '#a83232', light: '#ff7a6e' },
};

export const TOOLS = [
  { id: 'ball', key: '1', label: 'Ball', hint: 'Bouncy rubber ball' },
  { id: 'crate', key: '2', label: 'Crate', hint: 'Wooden crate' },
  { id: 'beam', key: '3', label: 'Beam', hint: 'Drag to lay a beam' },
  { id: 'wheel', key: '4', label: 'Wheel', hint: 'Heavy metal wheel' },
  { id: 'rope', key: '5', label: 'Rope', hint: 'Drag between two points' },
  { id: 'balloon', key: '6', label: 'Balloon', hint: 'Floats up, pops' },
  { id: 'bomb', key: '7', label: 'Bomb', hint: 'Click to detonate' },
  { id: 'grab', key: '8', label: 'Grab', hint: 'Drag bodies around' },
  { id: 'erase', key: '9', label: 'Erase', hint: 'Click a body to remove it' },
];

export const CHALLENGES = [
  { id: 'stars', title: 'Star Topple', text: 'Knock all 3 gold stars off their perches', reward: 100 },
  { id: 'tower', title: 'Sky Tower', text: 'Build a tower top above the sky line', reward: 150 },
  { id: 'hoop', title: 'Hoop Shot', text: 'Throw a ball through the golden hoop', reward: 100 },
];

export const SKY_LINE_Y = 300;
export const HOOP = { x: 1130, y: 300, r: 42 };
export const STAR_PERCHES = [
  { x: 210, y: 560 },
  { x: 640, y: 470 },
  { x: 1060, y: 560 },
];
