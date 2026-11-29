// TUMBLEWORKS — shared constants: world size, physics tuning, palette and tools.
// One place for every number the other modules agree on, so a tweak here
// retunes the whole game instead of hunting through the engine.

export const WORLD = {
  width: 1280,
  height: 720,
  groundY: 648,
  gravity: 980,
  step: 1 / 60,
  maxBodies: 260,
  maxParts: 220,
};

export const PALETTE = {
  skyTop: '#8ec9ee',
  skyBottom: '#dcefff',
  hillFar: '#9dbf8a',
  hillNear: '#7aa968',
  groundTop: '#8a6b46',
  groundFill: '#6e5233',
  groundLine: '#4c3520',
  wood: '#c98f4e',
  woodDark: '#a06e33',
  woodEnd: '#8a5c28',
  metal: '#7d8aa0',
  metalDark: '#5b6a80',
  ball: '#e4572e',
  wheel: '#2b2d42',
  wheelHub: '#f4d35e',
  crate: '#d9a441',
  tnt: '#c0392b',
  rope: '#e8dcc3',
  cart: '#17a398',
  flag: '#ef476f',
  goalLine: '#ffd166',
  ink: '#22303c',
  panel: 'rgba(20, 32, 44, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.25)',
};

// The build toolbar, in order. Each tool has a key, a label for its button
// and a short hint shown while it is active.
export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag parts around. Scroll to spin a held part.' },
  { id: 'beam', key: '2', label: 'Beam', hint: 'Drag to lay a wooden beam. Ends pin to nearby parts.' },
  { id: 'ball', key: '3', label: 'Ball', hint: 'Click to drop a heavy ball. Big balls smash things.' },
  { id: 'wheel', key: '4', label: 'Wheel', hint: 'Click to drop a wheel. Wheels roll and bounce.' },
  { id: 'rope', key: '5', label: 'Rope', hint: 'Drag from a part to hang a rope. Ropes swing and snap.' },
  { id: 'crate', key: '6', label: 'Crate', hint: 'Click to drop a crate. Light, stackable, crushable fun.' },
  { id: 'tnt', key: '7', label: 'TNT', hint: 'Click to plant TNT. It blows after a short fuse.' },
  { id: 'erase', key: '8', label: 'Erase', hint: 'Click a part to remove it. Static ground stays put.' },
];

// The three challenges. Each one scores the player's construction a
// different way, so the same parts play three different games.
export const CHALLENGES = {
  tower: {
    id: 'tower',
    name: 'Tower Trial',
    goal: 'Build above the gold line, then hold it through the 10s quake.',
    tip: 'Beams pinned at both ends hold. Triangles beat tall sticks.',
  },
  bridge: {
    id: 'bridge',
    name: 'Bridge Run',
    goal: 'Bridge the gap, then send the cart across to the flag.',
    tip: 'Ramp up to the stone pillar in the middle. A sagging bridge still counts if the cart makes it.',
  },
  wreck: {
    id: 'wreck',
    name: 'Wreck Yard',
    goal: 'Knock the castle flat with balls and TNT. 80% down wins.',
    tip: 'Hit the base, not the roof. One good TNT under a wall does wonders.',
  },
};

export const COSTS = { beam: 1, ball: 2, wheel: 2, rope: 1, crate: 1, tnt: 3 };
