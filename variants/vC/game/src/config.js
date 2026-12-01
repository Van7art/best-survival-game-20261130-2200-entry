// Castaway Isle: tuning numbers for the island survival game.
export const STEP = 1 / 60;
export const WORLD_W = 2200;
export const WORLD_H = 1600;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// One full day lasts this long in seconds; night is the last 35% of it.
export const DAY_LENGTH = 150;
export const NIGHT_START = 0.65;

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHp: 100,
  maxHunger: 100,
  // Hunger drains this fast per second; eating restores it.
  hungerDrain: 0.55,
  starveDps: 2.5,
  swingRange: 62,
  swingArc: 1.9,
  swingCooldown: 0.38,
};

export const WOLF = {
  radius: 15,
  speed: 150,
  nightSpeed: 185,
  maxHp: 30,
  damage: 9,
  attackCooldown: 1.1,
  // Wolves keep this distance from a lit campfire.
  fireKeepOut: 110,
};

// What a chop or a hit yields, and what each buildable costs.
export const YIELD = { tree: { wood: 3 }, rock: { stone: 3 }, cactus: { fruit: 4 }, grass: { fiber: 2 } };
export const COSTS = {
  campfire: { wood: 5, stone: 2 },
  shelter: { wood: 8, fiber: 4 },
  spikes: { wood: 4, stone: 2 },
};
export const BUILD_ORDER = ['campfire', 'shelter', 'spikes'];
export const BUILD_INFO = {
  campfire: { name: 'Cookfire', key: '1', desc: 'Light, warmth, scorpions keep away' },
  shelter: { name: 'Shade Tent', key: '2', desc: 'Rest nearby to heal' },
  spikes: { name: 'Spike trap', key: '3', desc: 'Hurts wolves that step on it' },
};
export const EAT_VALUE = 28;
export const BEST_KEY = 'sunscorch-oasis-best';
