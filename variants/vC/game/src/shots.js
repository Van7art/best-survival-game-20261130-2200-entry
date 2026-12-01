// Sunscorch Oasis screenshot scenes for ?shot=start|play|end. Each stages a real,
// reachable game state
// through the world's own rules (build with tryBuild, gather with swingAt, spawn wolves),
// then steps the simulation a few seconds so particles and firelight settle. The same
// seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function nearestOf(state, kind, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (r.kind !== kind) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

function movePlayerTo(world, x, y) {
  world.state.player.x = x;
  world.state.player.y = y;
}

function give(world, wood, stone, berries, fiber) {
  const p = world.state.player;
  p.wood += wood; p.stone += stone; p.fruit += berries; p.fiber += fiber;
}

function buildAt(world, kind, x, y) {
  const order = ['campfire', 'shelter', 'spikes'];
  world.state.selectedBuild = order.indexOf(kind);
  movePlayerTo(world, x - 70, y);
  world.state.player.facing = 0;
  world.tryBuild(x, y);
}

function chopNearest(world, kind, times) {
  const p = world.state.player;
  for (let i = 0; i < times; i += 1) {
    const r = nearestOf(world.state, kind, p.x, p.y);
    if (!r) break;
    movePlayerTo(world, r.x - 50, r.y);
    world.state.player.facing = 0;
    world.state.swingTimer = 0;
    world.swingAt(0);
  }
}

function spawnScorpionNear(world, x, y) {
  world.state.enemies.push({
    kind: 'wolf', x, y, hp: 30, speed: 150, attackTimer: 0,
    wander: 0, state: 'hunt', flash: 0,
  });
}

function idle(world, seconds) {
  const input = { direction: () => ({ x: 0, y: 0 }), swing: false, gather: false, build: false, eat: false };
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, input, true);
}

export function stageShot(name, world) {
  world.reset();
  const st = world.state;
  const p = st.player;
  if (name === 'play') {
    // Mid-action afternoon: the wanderer chops a date palm beside a cookfire and a shade tent,
    // a wolf closing in from the treeline, inventory half full.
    st.time = 0.45;
    give(world, 14, 6, 5, 5);
    buildAt(world, 'campfire', p.x + 60, p.y - 40);
    buildAt(world, 'shelter', p.x - 140, p.y - 90);
    const tree = nearestOf(st, 'tree', p.x, p.y);
    if (tree) { movePlayerTo(world, tree.x - 50, tree.y); p.facing = 0; chopNearest(world, 'tree', 2); }
    spawnScorpionNear(world, p.x + 260, p.y - 60);
    spawnScorpionNear(world, p.x + 330, p.y + 90);
    idle(world, 1.2);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // Deep night: cookfire lit, shade tent built, two scorpions close, health and hunger low.
    st.time = 0.82;
    st.day = 2;
    p.hp = 46;
    p.hunger = 31;
    give(world, 18, 6, 2, 6);
    buildAt(world, 'campfire', p.x + 70, p.y - 30);
    buildAt(world, 'shelter', p.x - 150, p.y - 80);
    buildAt(world, 'spikes', p.x + 180, p.y + 60);
    spawnScorpionNear(world, p.x + 120, p.y - 50);
    spawnScorpionNear(world, p.x + 170, p.y + 80);
    st.score = 235;
    st.kills = 2;
    st.gathered = 14;
    st.built = 3;
    idle(world, 1.5);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // start: bright morning at the oasis pool, cookfire already built, HUD full.
  st.time = 0.14;
  give(world, 5, 3, 3, 2);
  buildAt(world, 'campfire', p.x + 90, p.y - 60);
  idle(world, 0.8);
  return { screen: SCREEN_TITLE, best: 0 };
}
