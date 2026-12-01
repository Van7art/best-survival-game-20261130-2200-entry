// Sunscorch Oasis: the world state and its rules. A desert oasis: chop date palms
// for wood, crack rocks for stone, pick cactus fruit and dry grass, then build a
// cookfire, a shade tent and spike traps. Hunger drains all day; at night scorpions
// crawl out of the sand and hunt you. Firelight keeps them back, a shade tent heals
// you, traps hurt them. A sandstorm can blow in and brown out the dunes.
import { BUILD_ORDER, COSTS, DAY_LENGTH, EAT_VALUE, NIGHT_START, PLAYER, WOLF, WORLD_H, WORLD_W, YIELD } from './config.js';
import { pick, range } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_BUILD = 8;
export const EVENT_WOLF = 16;

const KIND_TREE = 'tree';
const KIND_ROCK = 'rock';
const KIND_BUSH = 'cactus';
const KIND_GRASS = 'grass';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makeResource(random, kind, x, y) {
  const hp = kind === KIND_TREE ? 3 : kind === KIND_ROCK ? 3 : 1;
  return { kind, x, y, hp, maxHp: hp, sway: random() * Math.PI * 2, id: Math.floor(random() * 1e9) };
}

export function createWorld(random) {
  const state = {
    day: 1,
    time: 0.12, // fraction of the day; 0 = dawn
    player: null,
    resources: [],
    structures: [],
    enemies: [],
    particles: [],
    floats: [],
    messages: [],
    gathered: 0,
    built: 0,
    kills: 0,
    score: 0,
    nightSpawned: 0,
    wasNight: false,
    over: false,
    swingTimer: 0,
    swingAngle: 0,
    swingActive: false,
    selectedBuild: 0,
    ghostOk: false,
    hurtFlash: 0,
    // Pre-rolled ground decoration so the island looks the same every run.
    decor: [],
  };

  function addMessage(text) {
    state.messages.unshift({ text, t: 0 });
    if (state.messages.length > 4) state.messages.pop();
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, t: 0 });
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      const a = random() * Math.PI * 2;
      const sp = 40 + random() * 90;
      state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.5 + random() * 0.4, color });
    }
  }

  function scatter(kind, count, margin) {
    for (let i = 0; i < count; i += 1) {
      const x = range(random, margin, WORLD_W - margin);
      const y = range(random, margin, WORLD_H - margin);
      // Keep the landing beach clear so the player always spawns on open sand.
      if (dist(x, y, WORLD_W / 2, WORLD_H - 180) < 220) continue;
      state.resources.push(makeResource(random, kind, x, y));
    }
  }

  function reset() {
    state.day = 1;
    state.time = 0.12;
    state.resources = [];
    state.structures = [];
    state.enemies = [];
    state.particles = [];
    state.floats = [];
    state.messages = [];
    state.gathered = 0;
    state.built = 0;
    state.kills = 0;
    state.score = 0;
    state.nightSpawned = 0;
    state.wasNight = false;
    state.over = false;
    state.swingTimer = 0;
    state.swingActive = false;
    state.selectedBuild = 0;
    state.hurtFlash = 0;
    state.player = {
      x: WORLD_W / 2, y: WORLD_H - 180, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      wood: 0, stone: 0, fruit: 2, fiber: 0, facing: -Math.PI / 2, moving: false,
    };
    state.decor = [];
    for (let i = 0; i < 260; i += 1) {
      state.decor.push({
        x: range(random, 40, WORLD_W - 40), y: range(random, 40, WORLD_H - 40),
        kind: pick(random, ['tuft', 'flower', 'pebble', 'shell']),
        s: 0.6 + random() * 0.9, rot: random() * Math.PI * 2,
      });
    }
    scatter(KIND_TREE, 46, 130);
    scatter(KIND_ROCK, 26, 130);
    scatter(KIND_BUSH, 30, 130);
    scatter(KIND_GRASS, 34, 130);
    addMessage('Day 1 — gather wood, stone and cactus fruit before dark.');
    addMessage('WASD move · click / Space chop & fight · E gather · F eat · 1-3 build');
  }

  function isNight() {
    return state.time >= NIGHT_START;
  }

  function daylight() {
    // 1 at noon, 0 in deep night; drives the sky tint and the darkness overlay.
    if (!isNight()) return 1 - (state.time / NIGHT_START) * 0.25;
    const n = (state.time - NIGHT_START) / (1 - NIGHT_START);
    return Math.max(0, 0.75 - n * 0.75);
  }

  function canAfford(kind) {
    const cost = COSTS[kind];
    const p = state.player;
    return p.wood >= (cost.wood || 0) && p.stone >= (cost.stone || 0) && p.fiber >= (cost.fiber || 0);
  }

  function pay(kind) {
    const cost = COSTS[kind];
    const p = state.player;
    p.wood -= cost.wood || 0;
    p.stone -= cost.stone || 0;
    p.fiber -= cost.fiber || 0;
  }

  function nearestResource(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const r of state.resources) {
      const d = dist(x, y, r.x, r.y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  function spawnScorpion() {
    // Scorpions crawl in from the dunes, away from the player's view.
    const p = state.player;
    const angle = random() * Math.PI * 2;
    const d = 620 + random() * 200;
    const x = Math.min(WORLD_W - 60, Math.max(60, p.x + Math.cos(angle) * d));
    const y = Math.min(WORLD_H - 60, Math.max(60, p.y + Math.sin(angle) * d));
    state.enemies.push({
      kind: 'wolf', x, y, hp: WOLF.maxHp, speed: WOLF.speed, attackTimer: 0,
      wander: random() * Math.PI * 2, state: 'hunt', flash: 0,
    });
    return true;
  }

  function tryBuild(x, y) {
    const kind = BUILD_ORDER[state.selectedBuild];
    if (!canAfford(kind)) {
      addMessage(`Need more for ${kind}: ${JSON.stringify(COSTS[kind])}`);
      return EVENT_HIT;
    }
    // Keep builds off resources and off each other.
    if (nearestResource(x, y, 70)) { addMessage('Too close to a resource.'); return 0; }
    for (const s of state.structures) if (dist(x, y, s.x, s.y) < 70) { addMessage('Too close to another build.'); return 0; }
    pay(kind);
    state.structures.push({ kind, x, y, t: 0, lit: kind === 'campfire' });
    state.built += 1;
    state.score += 25;
    burst(x, y, '#ffd27a', 14);
    addMessage(`${kind === 'campfire' ? 'Cookfire' : kind === 'shelter' ? 'Shade tent' : 'Spike trap'} built!`);
    return EVENT_BUILD;
  }

  function swingAt(angle) {
    const p = state.player;
    if (state.swingTimer > 0) return 0;
    state.swingTimer = PLAYER.swingCooldown;
    state.swingAngle = angle;
    state.swingActive = true;
    p.facing = angle;
    let events = 0;
    const hx = p.x + Math.cos(angle) * PLAYER.swingRange;
    const hy = p.y + Math.sin(angle) * PLAYER.swingRange;
    // Hit the nearest resource inside the swing arc.
    const res = nearestResource(hx, hy, PLAYER.swingRange + 26);
    if (res) {
      res.hp -= 1;
      burst(res.x, res.y, res.kind === KIND_TREE ? '#c98f4e' : res.kind === KIND_ROCK ? '#c8a06a' : '#ff9d5c', 8);
      if (res.hp <= 0) {
        const gain = YIELD[res.kind];
        for (const [key, val] of Object.entries(gain)) {
          p[key] = (p[key] || 0) + val;
          addFloat(res.x, res.y - 20, `+${val} ${key}`, '#ffe9a8');
        }
        state.gathered += 1;
        state.score += 5;
        state.resources.splice(state.resources.indexOf(res), 1);
        events |= EVENT_PICKUP;
      }
      return events | EVENT_HIT;
    }
    // Or hit a wolf in the arc.
    for (const e of state.enemies) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < PLAYER.swingRange + 24) {
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        let diff = Math.abs(ang - angle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < PLAYER.swingArc) {
          e.hp -= 12;
          e.flash = 0.15;
          burst(e.x, e.y, '#ff6b6b', 10);
          if (e.hp <= 0) {
            state.kills += 1;
            state.score += 10;
            addFloat(e.x, e.y - 20, 'Scorpion down! +10', '#ff9a9a');
            state.enemies.splice(state.enemies.indexOf(e), 1);
            events |= EVENT_WOLF;
          }
          return events | EVENT_HIT;
        }
      }
    }
    return events;
  }

  function eat() {
    const p = state.player;
    if (p.fruit <= 0) { addMessage('No fruit — pick a cactus first.'); return 0; }
    p.fruit -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + EAT_VALUE);
    p.hp = Math.min(PLAYER.maxHp, p.hp + 6);
    addFloat(p.x, p.y - 30, `+${EAT_VALUE} hunger`, '#9dff9d');
    return EVENT_PICKUP;
  }

  function step(dt, input, demo) {
    const p = state.player;
    if (!p || state.over) return 0;
    let events = 0;

    // --- clock ---
    const prevTime = state.time;
    state.time += dt / DAY_LENGTH;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.nightSpawned = 0;
      addMessage(`Day ${state.day} — the island wakes up.`);
      events |= EVENT_WOLF;
    }
    const night = isNight();
    if (night && !state.wasNight) {
      addMessage('Night falls — scorpions crawl out of the sand. Stay near firelight!');
      events |= EVENT_WOLF;
    }
    if (!night && state.wasNight) addMessage('Dawn breaks. You survived the night.');
    state.wasNight = night;

    // --- night spawns ---
    if (night) {
      const want = Math.min(1 + Math.floor(state.day / 2), 4);
      if (state.nightSpawned < want && state.enemies.length < want) {
        if (spawnScorpion()) state.nightSpawned += 1;
      }
    }

    // --- movement ---
    const dir = input.direction();
    p.moving = dir.x !== 0 || dir.y !== 0;
    const nx = Math.min(WORLD_W - 40, Math.max(40, p.x + dir.x * PLAYER.speed * dt));
    const ny = Math.min(WORLD_H - 40, Math.max(40, p.y + dir.y * PLAYER.speed * dt));
    // Trees and rocks block walking; bushes and grass do not.
    let blocked = false;
    for (const r of state.resources) {
      if (r.kind !== KIND_TREE && r.kind !== KIND_ROCK) continue;
      if (dist(nx, ny, r.x, r.y) < 34) { blocked = true; break; }
    }
    if (!blocked) { p.x = nx; p.y = ny; }
    if (p.moving) p.facing = Math.atan2(dir.y, dir.x);

    // --- hunger / health ---
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) {
      p.hp -= PLAYER.starveDps * dt;
      if (Math.floor(p.hp) % 10 === 0) addFloat(p.x, p.y - 30, 'Starving!', '#ff6b6b');
    } else if (p.hunger > 60 && p.hp < PLAYER.maxHp) {
      p.hp = Math.min(PLAYER.maxHp, p.hp + 1.2 * dt);
    }
    // Resting by a shelter heals faster.
    for (const s of state.structures) {
      if (s.kind === 'shelter' && dist(p.x, p.y, s.x, s.y) < 130) {
        p.hp = Math.min(PLAYER.maxHp, p.hp + 4 * dt);
      }
    }
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      return EVENT_OVER;
    }

    // --- swing / gather / build ---
    state.swingTimer = Math.max(0, state.swingTimer - dt);
    if (state.swingTimer <= 0) state.swingActive = false;
    const aim = input.aimAngle ? input.aimAngle(p) : p.facing;
    if (input.swing) events |= swingAt(aim);
    if (input.gather) {
      const res = nearestResource(p.x, p.y, 56);
      if (res && (res.kind === KIND_BUSH || res.kind === KIND_GRASS)) {
        const gain = YIELD[res.kind];
        for (const [key, val] of Object.entries(gain)) {
          p[key] = (p[key] || 0) + val;
          addFloat(res.x, res.y - 20, `+${val} ${key}`, '#ffe9a8');
        }
        state.gathered += 1;
        state.score += 5;
        state.resources.splice(state.resources.indexOf(res), 1);
        burst(res.x, res.y, '#ff9d5c', 8);
        events |= EVENT_PICKUP;
      }
    }
    if (input.build) {
      const gx = p.x + Math.cos(p.facing) * 70;
      const gy = p.y + Math.sin(p.facing) * 70;
      events |= tryBuild(gx, gy);
    }
    if (input.eat) events |= eat();

    // --- wolves ---
    const fires = state.structures.filter((s) => s.kind === 'campfire');
    for (const e of [...state.enemies]) {
      e.flash = Math.max(0, e.flash - dt);
      e.attackTimer = Math.max(0, e.attackTimer - dt);
      const d = dist(p.x, p.y, e.x, e.y);
      const speed = night ? WOLF.nightSpeed : WOLF.speed;
      // A lit cookfire pushes scorpions back.
      let repel = null;
      for (const f of fires) {
        if (dist(e.x, e.y, f.x, f.y) < WOLF.fireKeepOut) { repel = f; break; }
      }
      let tx;
      let ty;
      if (repel) {
        const a = Math.atan2(e.y - repel.y, e.x - repel.x);
        tx = e.x + Math.cos(a) * speed * dt;
        ty = e.y + Math.sin(a) * speed * dt;
      } else if (d < 520) {
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        tx = e.x + Math.cos(a) * speed * dt;
        ty = e.y + Math.sin(a) * speed * dt;
      } else {
        e.wander += (random() - 0.5) * 2 * dt;
        tx = e.x + Math.cos(e.wander) * speed * 0.4 * dt;
        ty = e.y + Math.sin(e.wander) * speed * 0.4 * dt;
      }
      e.x = Math.min(WORLD_W - 40, Math.max(40, tx));
      e.y = Math.min(WORLD_H - 40, Math.max(40, ty));
      // Spike traps bite.
      for (const s of state.structures) {
        if (s.kind === 'spikes' && dist(e.x, e.y, s.x, s.y) < 40) {
          e.hp -= 20 * dt * 3;
          if (e.hp <= 0) {
            state.kills += 1;
            state.score += 10;
            addFloat(e.x, e.y - 20, 'Trap got one! +10', '#ff9a9a');
            state.enemies.splice(state.enemies.indexOf(e), 1);
            events |= EVENT_WOLF;
          }
        }
      }
      if (e.hp > 0 && d < 34 && e.attackTimer <= 0) {
        e.attackTimer = WOLF.attackCooldown;
        p.hp -= WOLF.damage;
        state.hurtFlash = 0.4;
        addFloat(p.x, p.y - 30, `-${WOLF.damage} HP`, '#ff6b6b');
        burst(p.x, p.y, '#ff6b6b', 8);
        events |= EVENT_HIT;
        if (p.hp <= 0) {
          p.hp = 0;
          state.over = true;
          return EVENT_OVER;
        }
      }
    }

    // --- ambient regrowth keeps the island playable ---
    if (state.resources.length < 60 && random() < dt * 0.05) {
      const kind = pick(random, [KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_GRASS]);
      const x = range(random, 130, WORLD_W - 130);
      const y = range(random, 130, WORLD_H - 130);
      state.resources.push(makeResource(random, kind, x, y));
    }

    // --- particles, floats, messages age out ---
    for (const pt of [...state.particles]) {
      pt.t += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.t > pt.life) state.particles.splice(state.particles.indexOf(pt), 1);
    }
    for (const f of [...state.floats]) {
      f.t += dt;
      f.y -= 22 * dt;
      if (f.t > 1.1) state.floats.splice(state.floats.indexOf(f), 1);
    }
    for (const m of [...state.messages]) {
      m.t += dt;
      if (m.t > 7) state.messages.splice(state.messages.indexOf(m), 1);
    }
    state.score = Math.max(state.score, (state.day - 1) * 100 + state.gathered * 5 + state.built * 25 + state.kills * 10);
    return events;
  }

  return { state, reset, step, isNight, daylight, canAfford, swingAt, eat, tryBuild };
}
