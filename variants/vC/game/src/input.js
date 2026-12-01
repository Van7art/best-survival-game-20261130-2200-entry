// Keyboard + mouse input. Movement keys give a direction vector; the mouse aims the axe
// and clicks swing it. E gathers/interacts, F eats, 1-3 pick a buildable, B places it,
// Space also swings, P pauses, M mutes.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD = 8;

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false };
  let actions = 0;
  let buildPick = -1;

  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function onKeyDown(event) {
    const mapped = keyMap[event.code];
    if (mapped) {
      keys.add(mapped);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') { mouse.down = true; actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyF') actions |= ACTION_EAT;
    else if (event.code === 'KeyB') actions |= ACTION_BUILD;
    else if (event.code === 'KeyM') actions |= 16;
    else if (event.code === 'Digit1') buildPick = 0;
    else if (event.code === 'Digit2') buildPick = 1;
    else if (event.code === 'Digit3') buildPick = 2;
    else if (event.code === 'KeyE') actions |= 32;
  }
  function onKeyUp(event) {
    const mapped = keyMap[event.code];
    if (mapped) keys.delete(mapped);
    if (event.code === 'Space') mouse.down = false;
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() { mouse.down = false; }
  function onClick() { actions |= ACTION_CONFIRM; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('click', onClick);

  return {
    mouse,
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    takeBuildPick() {
      const out = buildPick;
      buildPick = -1;
      return out;
    },
    takeClick() {
      const out = mouse.clicked;
      mouse.clicked = false;
      return out;
    },
  };
}
