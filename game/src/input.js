// Keyboard + mouse input. One object, read by the update step.
export function createInput(canvas) {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    use: false, // space: use tool on the plot the farmer faces (edge)
    usePressed: false,
    click: null, // {x, y} consumed by the update step
    mouseX: 0,
    mouseY: 0,
    mouseSeen: false,
    startPressed: false, // enter / R to start or restart
    pausePressed: false,
    sleepPressed: false, // N: sleep until dawn
    sellPressed: false, // E: sell harvest at the market stall
    toolPressed: null, // 'hoe' | 'water' | 'wheat' | 'carrot' | 'pumpkin'
  };

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
  };
  const TOOLMAP = {
    Digit1: 'hoe', Digit2: 'water', Digit3: 'wheat', Digit4: 'carrot', Digit5: 'pumpkin',
  };

  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code] !== undefined) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    if (TOOLMAP[e.code] !== undefined) input.toolPressed = TOOLMAP[e.code];
    if (e.code === 'Space') {
      input.use = true;
      input.usePressed = true;
      e.preventDefault();
    }
    if (e.code === 'Enter') input.startPressed = true;
    if (e.code === 'KeyP') input.pausePressed = true;
    if (e.code === 'KeyR') input.startPressed = true;
    if (e.code === 'KeyN') input.sleepPressed = true;
    if (e.code === 'KeyE') input.sellPressed = true;
  });
  window.addEventListener('keyup', (e) => {
    if (KEYMAP[e.code] !== undefined) input[KEYMAP[e.code]] = false;
    if (e.code === 'Space') input.use = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
    input.mouseSeen = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
    input.mouseSeen = true;
    input.click = { x: input.mouseX, y: input.mouseY };
    input.startPressed = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}
