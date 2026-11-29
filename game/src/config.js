// Every tuning number and colour in one place. The playfield is a fixed 1280x480 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The toolbar (DOM, 56 px) sits over the top of the field; the world lives below it.

export const FIELD = { width: 1280, height: 480, groundY: 400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Gravity in px/s^2, applied to every unpinned node. */
export const GRAVITY = 900;

/** Canyon: the gap in the ground between the two cliffs. */
export const CANYON = { left: 470, right: 810, floorY: 480 };

/** Pixels per metre, for the tower challenge's 10 m line. */
export const PX_PER_M = 28;
export const TOWER_LINE_Y = FIELD.groundY - 10 * PX_PER_M; // y = 120

/** Where the star target sits (on its perch on the right cliff). */
export const TARGET = { x: 1060, y: 332 };

/** Where the cart starts, on the left cliff. */
export const CART_START = { x: 330, y: FIELD.groundY - 30 };

export const MATERIALS = {
  wood: { name: 'Wood', density: 1.0, breakStrain: 0.14, stiffness: 1.0, color: '#b07a3e', dark: '#8a5f2e', width: 5 },
  steel: { name: 'Steel', density: 2.6, breakStrain: 0.30, stiffness: 1.0, color: '#9fb3c8', dark: '#6e8398', width: 4 },
  rope: { name: 'Rope', density: 0.4, breakStrain: 0.40, stiffness: 1.0, tensionOnly: true, color: '#d8c690', dark: '#b39b62', width: 2 },
};

export const BALLS = {
  rubber: { name: 'Rubber ball', radius: 16, density: 1.0, bounce: 0.72, color: '#e5534b' },
  iron: { name: 'Iron ball', radius: 16, density: 3.2, bounce: 0.25, color: '#5a6472' },
  balloon: { name: 'Balloon', radius: 18, density: -0.2, bounce: 0.4, color: '#f2c94c' },
};

export const TOOLS = [
  { id: 'beam', key: '1', label: 'Beam', hint: 'Drag node to node' },
  { id: 'ball', key: '2', label: 'Ball', hint: 'Click to drop a ball' },
  { id: 'box', key: '3', label: 'Box', hint: 'Drag to size a box' },
  { id: 'rope', key: '4', label: 'Rope', hint: 'Drag node to node' },
  { id: 'pin', key: '5', label: 'Pin', hint: 'Click a node to anchor it' },
  { id: 'grab', key: '6', label: 'Grab', hint: 'Drag parts around' },
  { id: 'eraser', key: '7', label: 'Eraser', hint: 'Click to remove parts' },
  { id: 'blast', key: '8', label: 'Blast', hint: 'Click to explode' },
];

export const PALETTE = {
  backdrop: '#141824',
  skyTop: '#2b3a5e',
  skyMid: '#e08a4e',
  skyLow: '#f2b879',
  hillFar: '#4a4a6e',
  hillNear: '#33354f',
  cliff: '#6b4a2f',
  cliffDark: '#54381f',
  grass: '#7ba05b',
  grassDark: '#5d7f45',
  ground: '#3a2c1e',
  grid: 'rgba(255,255,255,0.05)',
  panel: 'rgba(20,24,36,0.88)',
  panelEdge: '#4a5568',
  text: '#eef1f5',
  muted: '#aab2c0',
  accent: '#f2c94c',
  danger: '#e5534b',
  ok: '#7bc96f',
  ghost: 'rgba(242,201,76,0.85)',
  node: '#eef1f5',
  pinned: '#f2c94c',
  cart: '#4fc3f7',
  star: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best';
export const WIND_KEY = 'tumbleworks.wind';

/** A snap is this far from a node, in px; grid snap is 10 px (Shift for free placement). */
export const SNAP_RADIUS = 18;
export const GRID = 10;
