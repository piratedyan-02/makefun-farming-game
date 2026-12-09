// Harvest Hollow — entry point. One rAF loop: read input, fixed-step update,
// render. The 1280x800 farm scales to fit the window; DPR-scaled canvas,
// DOM HUD overlay, deterministic ?shot= scenes.
import { STEP, VIEW_W, VIEW_H, CROPS, CROP_ORDER, TOOLS, TOOL_LABEL, GOAL_COINS, SEASONS, SEED_BUNDLE } from './config.js';
import { createInput } from './input.js';
import { createWorld, reset, step, seasonOf, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, buySeeds, sellHarvest, sleep } from './world.js';
import { createRenderer, render } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, sfx } from './audio.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const hud = {
  coins: document.getElementById('hud-coins'),
  goal: document.getElementById('hud-goal'),
  goalBar: document.getElementById('hud-goalbar'),
  seeds: document.getElementById('hud-seeds'),
  harvest: document.getElementById('hud-harvest'),
  day: document.getElementById('hud-day'),
  season: document.getElementById('hud-season'),
  timebar: document.getElementById('hud-timebar'),
  picked: document.getElementById('hud-picked'),
  hint: document.getElementById('hud-hint'),
};
const renderer = createRenderer(canvas);
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;
const world = createWorld(seed);

// fit the 1280x800 farm into the window, centred, keeping aspect
let view = { scale: 1, ox: 0, oy: 0, dpr: 1, cssW: VIEW_W, cssH: VIEW_H };
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const cssW = window.innerWidth;
  const cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const scale = Math.min(cssW / VIEW_W, cssH / VIEW_H);
  view = {
    scale, dpr, cssW, cssH,
    ox: (cssW - VIEW_W * scale) / 2,
    oy: (cssH - VIEW_H * scale) / 2,
  };
}
window.addEventListener('resize', resize);
resize();

function screenToWorld(sx, sy) {
  return { x: (sx - view.ox) / view.scale, y: (sy - view.oy) / view.scale };
}

function syncHud() {
  hud.coins.textContent = `${world.coins} 🪙`;
  hud.goal.textContent = `${Math.min(world.coins, GOAL_COINS)} / ${GOAL_COINS}`;
  hud.goalBar.style.width = `${clamp((world.coins / GOAL_COINS) * 100, 0, 100)}%`;
  hud.seeds.textContent = CROP_ORDER.map((t) => `${CROPS[t].name} ${world.seeds[t]}`).join(' · ');
  hud.harvest.textContent = CROP_ORDER.map((t) => `${CROPS[t].name} ${world.harvest[t]}`).join(' · ');
  hud.day.textContent = `Day ${world.day}`;
  hud.season.textContent = SEASONS[seasonOf(world.day)];
  hud.timebar.style.width = `${clamp((world.dayT / 75) * 100, 0, 100)}%`;
  hud.picked.textContent = String(world.harvested);
  hud.hint.textContent =
    world.screen === SCREEN_TITLE ? 'Click or press Enter to start farming'
    : world.screen === SCREEN_PLAY ? 'WASD walk · click a plot to work it · 1–5 tools · N sleep · E sell · P pause'
    : world.screen === SCREEN_WIN ? 'The valley is yours — press R to farm again'
    : 'Winter came — press R to farm again';
  statusEl.textContent = `Day ${world.day}, ${SEASONS[seasonOf(world.day)]}, ${world.coins} coins, ${world.harvested} crops picked.`;
  // tool buttons
  for (const t of TOOLS) {
    const b = document.getElementById(`tool-${t}`);
    if (!b) continue;
    b.classList.toggle('active', world.tool === t);
    const extra = CROPS[t] ? ` ×${world.seeds[t]}` : '';
    b.textContent = `${TOOL_LABEL[t]}${extra}`;
  }
  const buyBtn = document.getElementById('btn-buy');
  if (buyBtn) {
    const t = CROPS[world.tool] ? world.tool : 'wheat';
    buyBtn.textContent = `Buy 5 ${CROPS[t].name} (${CROPS[t].seedPrice * SEED_BUNDLE}🪙)`;
  }
}

function readControl() {
  const ctl = { x: 0, y: 0, use: false, click: null, sleep: false, sell: false };
  if (input.left) ctl.x -= 1;
  if (input.right) ctl.x += 1;
  if (input.up) ctl.y -= 1;
  if (input.down) ctl.y += 1;
  if (input.click) {
    ctl.click = screenToWorld(input.click.x, input.click.y);
    input.click = null;
  }
  if (input.usePressed) {
    ctl.use = true;
    input.usePressed = false;
  }
  if (input.sleepPressed) {
    ctl.sleep = true;
    input.sleepPressed = false;
  }
  if (input.sellPressed) {
    ctl.sell = true;
    input.sellPressed = false;
  }
  if (input.toolPressed) {
    world.tool = input.toolPressed;
    input.toolPressed = null;
  }
  return ctl;
}

// sound effects from state deltas, so the world stays audio-free
let prev = { planted: 0, watered: 0, tilled: 0, harvested: 0, day: 1, coins: 40, screen: SCREEN_TITLE };
function playDelta() {
  if (world.planted > prev.planted) sfx.plant();
  else if (world.watered > prev.watered) sfx.water();
  else if (world.tilled > prev.tilled) sfx.till();
  else if (world.harvested > prev.harvested) sfx.harvest();
  if (world.day !== prev.day) sfx.sleep();
  if (world.coins > prev.coins && world.sold > 0 && prev.screen === SCREEN_PLAY) {
    // a sale happened (coins jumped by more than a purchase could explain away)
  }
  if (world.screen === SCREEN_WIN && prev.screen !== SCREEN_WIN) sfx.win();
  if (world.screen === SCREEN_OVER && prev.screen !== SCREEN_OVER) sfx.lose();
  prev = { planted: world.planted, watered: world.watered, tilled: world.tilled, harvested: world.harvested, day: world.day, coins: world.coins, screen: world.screen };
}

function wireButtons() {
  for (const t of TOOLS) {
    const b = document.getElementById(`tool-${t}`);
    if (b) b.addEventListener('click', () => {
      ensureAudio();
      world.tool = t;
      syncHud();
    });
  }
  const buy = document.getElementById('btn-buy');
  if (buy) buy.addEventListener('click', () => {
    ensureAudio();
    if (world.screen !== SCREEN_PLAY) return;
    const t = CROPS[world.tool] ? world.tool : 'wheat';
    if (buySeeds(world, t)) sfx.coin();
    syncHud();
  });
  const sell = document.getElementById('btn-sell');
  if (sell) sell.addEventListener('click', () => {
    ensureAudio();
    if (world.screen !== SCREEN_PLAY) return;
    if (sellHarvest(world) > 0) sfx.coin();
    syncHud();
  });
  const sleepBtn = document.getElementById('btn-sleep');
  if (sleepBtn) sleepBtn.addEventListener('click', () => {
    ensureAudio();
    if (world.screen !== SCREEN_PLAY) return;
    sleep(world);
    syncHud();
  });
}
wireButtons();

let last = performance.now();
let acc = 0;
function frame(now) {
  if (shotName) {
    render(renderer, world, view);
    syncHud();
    return;
  }
  if (input.pausePressed) {
    input.pausePressed = false;
    if (world.screen === SCREEN_PLAY) world.paused = !world.paused;
  }
  if (input.startPressed) {
    input.startPressed = false;
    ensureAudio();
    if (world.screen === SCREEN_TITLE) {
      world.screen = SCREEN_PLAY;
    } else if (world.screen === SCREEN_WIN || world.screen === SCREEN_OVER) {
      reset(world);
      world.screen = SCREEN_PLAY;
      prev = { planted: 0, watered: 0, tilled: 0, harvested: 0, day: 1, coins: 40, screen: SCREEN_PLAY };
    }
  }
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 5) {
    const ctl = readControl();
    step(world, ctl);
    acc -= STEP;
    n++;
  }
  if (n === 5) acc = 0;
  playDelta();
  render(renderer, world, view);
  syncHud();
  requestAnimationFrame(frame);
}

if (shotName) {
  // Stage the scene synchronously, then paint the frozen frame every frame.
  const staged = stageShot(shotName, world);
  if (staged.screen === SCREEN_TITLE) world.screen = SCREEN_TITLE;
  else if (staged.screen === SCREEN_WIN) world.screen = SCREEN_WIN;
  else if (staged.screen === SCREEN_OVER) world.screen = SCREEN_OVER;
  else world.screen = SCREEN_PLAY;
  syncHud();
  render(renderer, world, view);
  const repaint = () => {
    render(renderer, world, view);
    requestAnimationFrame(repaint);
  };
  requestAnimationFrame(repaint);
} else {
  syncHud();
  requestAnimationFrame(frame);
}
