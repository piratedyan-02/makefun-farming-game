// Harvest Hollow — world state and rules. One fixed step (1/60 s): read the
// control, move the farmer, run the day clock, crows and particles.
import {
  STEP, PLOT_COLS, PLOT_ROWS, PLOT, PLOT_X0, PLOT_Y0, DAY_SECONDS,
  DAYS_PER_SEASON, LAST_DAY, GOAL_COINS, CROPS, CROP_ORDER, SEED_BUNDLE,
  FARMER, CROW, HOUSE, SEED_STALL, MARKET_STALL,
} from './config.js';
import { mulberry32, clamp } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_WIN = 2;
export const SCREEN_OVER = 3;

export const EVENT_WIN = 1;
export const EVENT_OVER = 2;

export function seasonOf(day) {
  return Math.floor((day - 1) / DAYS_PER_SEASON) % 4;
}

export function plotCenter(col, row) {
  return { x: PLOT_X0 + col * PLOT + PLOT / 2, y: PLOT_Y0 + row * PLOT + PLOT / 2 };
}

export function plotAt(x, y) {
  const col = Math.floor((x - PLOT_X0) / PLOT);
  const row = Math.floor((y - PLOT_Y0) / PLOT);
  if (col < 0 || col >= PLOT_COLS || row < 0 || row >= PLOT_ROWS) return null;
  return { col, row };
}

function pointIn(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const plots = [];
  for (let row = 0; row < PLOT_ROWS; row++) {
    for (let col = 0; col < PLOT_COLS; col++) {
      plots.push({ col, row, tilled: false, wet: false, crop: null, flash: 0 });
    }
  }
  return {
    rng,
    screen: SCREEN_TITLE,
    paused: false,
    day: 1,
    dayT: 0, // seconds into the current day
    coins: 40,
    seeds: { wheat: 6, carrot: 3, pumpkin: 2 },
    harvest: { wheat: 0, carrot: 0, pumpkin: 0 },
    sold: 0, // coins earned from selling
    harvested: 0, // crops picked in total
    planted: 0,
    watered: 0,
    tilled: 0,
    tool: 'hoe',
    plots,
    farmer: { x: FARMER.startX, y: FARMER.startY, dir: -Math.PI / 2, moving: false, target: null, useCd: 0 },
    crows: [],
    crowT: CROW.spawnEvery,
    particles: [],
    message: '',
    messageT: 0,
    time: 0,
  };
}

export function reset(world) {
  const fresh = createWorld(1);
  // keep the same rng stream object shape: rebuild in place so references hold
  for (const k of Object.keys(fresh)) world[k] = fresh[k];
  world.rng = mulberry32(1);
}

export function plotOf(world, col, row) {
  return world.plots[row * PLOT_COLS + col];
}

function addParticles(world, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    if (world.particles.length > 120) return;
    const a = world.rng() * Math.PI * 2;
    const s = 30 + world.rng() * 70;
    world.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.5 + world.rng() * 0.4, t: 0, color });
  }
}

function say(world, text) {
  world.message = text;
  world.messageT = 3;
}

export function buySeeds(world, type) {
  const price = CROPS[type].seedPrice * SEED_BUNDLE;
  if (world.coins < price) {
    say(world, `Need ${price} coins for ${SEED_BUNDLE} ${CROPS[type].name} seeds`);
    return false;
  }
  world.coins -= price;
  world.seeds[type] += SEED_BUNDLE;
  say(world, `Bought ${SEED_BUNDLE} ${CROPS[type].name} seeds for ${price} coins`);
  return true;
}

export function sellHarvest(world) {
  let total = 0;
  let count = 0;
  for (const t of CROP_ORDER) {
    total += world.harvest[t] * CROPS[t].sellPrice;
    count += world.harvest[t];
    world.harvest[t] = 0;
  }
  if (count === 0) {
    say(world, 'Nothing to sell — harvest a crop first');
    return 0;
  }
  world.coins += total;
  world.sold += total;
  say(world, `Sold ${count} crops for ${total} coins`);
  if (world.coins >= GOAL_COINS) {
    world.screen = SCREEN_WIN;
    return total;
  }
  return total;
}

/** Apply the selected tool to a plot. Returns true if something happened. */
export function useOnPlot(world, plot) {
  const f = world.farmer;
  if (f.useCd > 0) return false;
  if (plot.crop && plot.crop.stage >= CROPS[plot.crop.type].stages) {
    // mature crop: harvest it, whatever tool is in hand
    const type = plot.crop.type;
    world.harvest[type] += 1;
    world.harvested += 1;
    addParticles(world, plotCenter(plot.col, plot.row).x, plotCenter(plot.col, plot.row).y, CROPS[type].ripe, 10);
    plot.crop = null;
    plot.wet = false;
    f.useCd = 0.25;
    return 'harvest';
  }
  const tool = world.tool;
  if (tool === 'hoe') {
    if (!plot.tilled && !plot.crop) {
      plot.tilled = true;
      world.tilled += 1;
      addParticles(world, plotCenter(plot.col, plot.row).x, plotCenter(plot.col, plot.row).y, '#8a5a32', 8);
      f.useCd = 0.22;
      return 'till';
    }
    return false;
  }
  if (tool === 'water') {
    if (plot.tilled && !plot.wet) {
      plot.wet = true;
      world.watered += 1;
      addParticles(world, plotCenter(plot.col, plot.row).x, plotCenter(plot.col, plot.row).y, '#5aa9e6', 8);
      f.useCd = 0.22;
      return 'water';
    }
    return false;
  }
  // seed tools
  if (plot.tilled && !plot.crop) {
    if (world.seeds[tool] <= 0) {
      say(world, `Out of ${CROPS[tool].name} seeds — buy more at the seed stall`);
      return false;
    }
    world.seeds[tool] -= 1;
    plot.crop = { type: tool, stage: 0 };
    world.planted += 1;
    addParticles(world, plotCenter(plot.col, plot.row).x, plotCenter(plot.col, plot.row).y, '#7fae4c', 6);
    f.useCd = 0.22;
    return 'plant';
  }
  return false;
}

function dawn(world) {
  // a new day: watered crops grow one stage (never in Winter), soil dries
  const season = seasonOf(world.day);
  for (const p of world.plots) {
    if (p.crop && p.wet && season !== 3) {
      const max = CROPS[p.crop.type].stages;
      if (p.crop.stage < max) p.crop.stage += 1;
    }
    p.wet = false;
  }
  world.crows = [];
  world.day += 1;
  world.dayT = 0;
  if (world.day > LAST_DAY) {
    world.screen = world.coins >= GOAL_COINS ? SCREEN_WIN : SCREEN_OVER;
    return world.screen === SCREEN_WIN ? EVENT_WIN : EVENT_OVER;
  }
  say(world, `Day ${world.day} — ${['Spring', 'Summer', 'Autumn', 'Winter'][seasonOf(world.day)]}`);
  return 0;
}

export function sleep(world) {
  if (world.screen !== SCREEN_PLAY) return 0;
  return dawn(world);
}

function spawnCrow(world) {
  // land on a random mature crop, if any
  const mature = world.plots.filter((p) => p.crop && p.crop.stage >= CROPS[p.crop.type].stages);
  if (mature.length === 0) return;
  const p = mature[Math.floor(world.rng() * mature.length)];
  const c = plotCenter(p.col, p.row);
  world.crows.push({ x: c.x, y: c.y - 6, col: p.col, row: p.row, peckT: CROW.peckSeconds, flap: 0 });
  say(world, 'A crow is eyeing your crops!');
}

function stepCrow(world, crow, dt) {
  crow.peckT -= dt;
  crow.flap += dt;
  if (crow.peckT <= 0) {
    const p = plotOf(world, crow.col, crow.row);
    if (p.crop) {
      p.crop = null;
      say(world, 'A crow ate a ripe crop!');
    }
    world.crows.splice(world.crows.indexOf(crow), 1);
  }
}

/** Walk the farmer toward a target point; run the queued action on arrival. */
function stepFarmer(world, ctl, dt) {
  const f = world.farmer;
  if (f.useCd > 0) f.useCd -= dt;
  let mx = ctl.x;
  let my = ctl.y;
  if (f.target) {
    const dx = f.target.x - f.x;
    const dy = f.target.y - f.y;
    const d = Math.hypot(dx, dy);
    if (d < 14) {
      const t = f.target;
      f.target = null;
      f.moving = false;
      if (t.action) t.action();
      return;
    }
    mx = dx / d;
    my = dy / d;
  }
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my) || 1;
    f.dir = Math.atan2(my / len, mx / len);
    f.x = clamp(f.x + (mx / len) * FARMER.speed * dt, 24, 1256);
    f.y = clamp(f.y + (my / len) * FARMER.speed * dt, 24, 776);
    f.moving = true;
  } else {
    f.moving = false;
  }
}

export function step(world, ctl) {
  world.time += STEP;
  if (world.messageT > 0) world.messageT -= STEP;
  for (const p of world.plots) if (p.flash > 0) p.flash -= STEP;
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const pt = world.particles[i];
    pt.t += STEP;
    pt.x += pt.vx * STEP;
    pt.y += pt.vy * STEP;
    pt.vy += 160 * STEP;
    if (pt.t >= pt.life) world.particles.splice(i, 1);
  }
  if (world.screen !== SCREEN_PLAY || world.paused) return 0;

  // day clock
  world.dayT += STEP;
  if (world.dayT >= DAY_SECONDS) {
    const ev = dawn(world);
    if (ev) return ev;
  }

  // crows
  if (world.day >= CROW.firstDay) {
    world.crowT -= STEP;
    if (world.crowT <= 0) {
      world.crowT = CROW.spawnEvery;
      spawnCrow(world);
    }
  }
  for (const c of [...world.crows]) stepCrow(world, c, STEP);

  // click-to-walk / queued action from the mouse
  if (ctl.click) {
    const { x, y } = ctl.click;
    // scare a crow first
    const crow = world.crows.find((c) => Math.hypot(c.x - x, c.y - y) < 52);
    if (crow) {
      world.crows.splice(world.crows.indexOf(crow), 1);
      addParticles(world, crow.x, crow.y, '#222', 8);
      say(world, 'Shooed the crow away!');
    } else if (pointIn(HOUSE, x, y)) {
      world.farmer.target = { x: HOUSE.x + HOUSE.w / 2, y: HOUSE.y + HOUSE.h + 24, action: () => sleep(world) };
    } else if (pointIn(SEED_STALL, x, y)) {
      world.farmer.target = {
        x: SEED_STALL.x + SEED_STALL.w / 2, y: SEED_STALL.y + SEED_STALL.h + 20,
        action: () => buySeeds(world, world.tool in CROPS ? world.tool : 'wheat'),
      };
    } else if (pointIn(MARKET_STALL, x, y)) {
      world.farmer.target = {
        x: MARKET_STALL.x + MARKET_STALL.w / 2, y: MARKET_STALL.y + MARKET_STALL.h + 20,
        action: () => sellHarvest(world),
      };
    } else {
      const plot = plotAt(x, y);
      if (plot) {
        const c = plotCenter(plot.col, plot.row);
        const p = plotOf(world, plot.col, plot.row);
        p.flash = 0.4;
        world.farmer.target = { x: c.x, y: c.y + PLOT / 2 + 8, action: () => useOnPlot(world, p) };
      } else {
        world.farmer.target = { x, y, action: null };
      }
    }
  }

  // space / use key: apply the tool to the plot the farmer faces
  if (ctl.use) {
    const fx = world.farmer.x + Math.cos(world.farmer.dir) * 34;
    const fy = world.farmer.y + Math.sin(world.farmer.dir) * 34;
    const plot = plotAt(fx, fy) || plotAt(world.farmer.x, world.farmer.y);
    if (plot) useOnPlot(world, plotOf(world, plot.col, plot.row));
  }
  if (ctl.sleep) sleep(world);
  if (ctl.sell) sellHarvest(world);

  stepFarmer(world, ctl, STEP);
  return 0;
}

/** The tile directly in front of the farmer, for the keyboard use action. */
export function facingPlot(world) {
  const fx = world.farmer.x + Math.cos(world.farmer.dir) * 34;
  const fy = world.farmer.y + Math.sin(world.farmer.dir) * 34;
  return plotAt(fx, fy);
}
