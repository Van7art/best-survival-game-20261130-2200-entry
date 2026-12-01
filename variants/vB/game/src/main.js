// Boot and the one loop: input is read once per frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, play, paused,
// game over.
//
// ?seed=N fixes the island. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const IDLE_INPUT = { direction: () => ({ x: 0, y: 0 }), swing: false, gather: false, build: false, eat: false };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.daylight());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather before nightfall.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function gameInput() {
    const dir = input.direction();
    const mouse = input.mouse;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const p = world.state.player;
    const camX = Math.min(2200 - 1280, Math.max(0, p.x - 640));
    const camY = Math.min(1600 - 720, Math.max(0, p.y - 360));
    const wx = mouse.x * scaleX + camX;
    const wy = mouse.y * scaleY + camY;
    return {
      direction: () => dir,
      aimAngle: () => Math.atan2(wy - p.y, wx - p.x),
      swing: input.takeClick() || mouse.down,
      gather: false,
      build: false,
      eat: false,
    };
  }

  // One fixed step. `actions` is this frame's key actions; only the first substep of
  // a frame may spend them, so a held key never builds or eats twice.
  function step(actions, first) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, IDLE_INPUT, true);
      world.state.player.hp = 100;
      world.state.player.hunger = 100;
      return;
    }
    const gi = gameInput();
    if (first) {
      gi.gather = Boolean(actions & 32);
      gi.build = Boolean(actions & 8);
      gi.eat = Boolean(actions & 4);
    }
    const events = world.step(STEP, gi, false);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) {
      if (world.state.hurtFlash > 0) audio.hurt();
      else audio.chop();
    }
    if (events & EVENT_PICKUP) audio.pickup();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const pick = input.takeBuildPick();
    if (pick >= 0 && screen === SCREEN_PLAY) world.state.selectedBuild = pick;
    if (actions & 16) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions, first);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.daylight());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Frostbite Ridge. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
