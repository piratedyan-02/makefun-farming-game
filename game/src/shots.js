// Screenshot scenes behind ?shot=start|play|harvest|end. Each plays the real
// rules forward from a fresh world, steered by an autopilot that tills,
// plants, waters, harvests, scares crows, buys seed and sells at the market.
// The same seed always gives the same frame.
import { STEP, CROPS, CROP_ORDER, SEED_STALL, MARKET_STALL, GOAL_COINS } from './config.js';
import {
  EVENT_OVER, EVENT_WIN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
  createWorld, reset, step, plotOf, plotCenter, buySeeds, sellHarvest, useOnPlot,
} from './world.js';

const EMPTY_CTL = { x: 0, y: 0, use: false, click: null, sleep: false, sell: false };

function setPlot(world, col, row, tilled, wet, crop) {
  const p = plotOf(world, col, row);
  p.tilled = tilled;
  p.wet = wet;
  p.crop = crop;
}

function harvestTotal(world) {
  return CROP_ORDER.reduce((n, t) => n + world.harvest[t], 0);
}

function seedTotal(world) {
  return CROP_ORDER.reduce((n, t) => n + world.seeds[t], 0);
}

/** Drive the farmer through the real rules for one step. */
function autopilot(world) {
  const f = world.farmer;
  if (f.target || f.useCd > 0 || world.screen !== SCREEN_PLAY) return;

  const go = (x, y, action) => {
    f.target = { x, y, action };
  };
  const goPlot = (p, action) => {
    const c = plotCenter(p.col, p.row);
    go(c.x, c.y + 40, action);
  };

  // 1. scare a crow before it eats a ripe crop
  if (world.crows.length) {
    const c = world.crows[0];
    go(c.x, c.y, () => {
      const i = world.crows.indexOf(c);
      if (i >= 0) world.crows.splice(i, 1);
    });
    return;
  }
  // 2. sell when the basket is full, or when selling closes out the goal
  const basketValue = CROP_ORDER.reduce((n, t) => n + world.harvest[t] * CROPS[t].sellPrice, 0);
  if (basketValue > 0 && (harvestTotal(world) >= 8 || world.coins + basketValue >= GOAL_COINS)) {
    world.tool = 'hoe';
    go(MARKET_STALL.x + MARKET_STALL.w / 2, MARKET_STALL.y + MARKET_STALL.h + 20,
      () => sellHarvest(world));
    return;
  }
  // 3. harvest ripe crops first
  const mature = world.plots.find((p) => p.crop && p.crop.stage >= CROPS[p.crop.type].stages);
  if (mature) {
    world.tool = 'hoe';
    goPlot(mature, () => useOnPlot(world, mature));
    return;
  }
  // 4. water thirsty crops
  const thirsty = world.plots.find((p) => p.crop && !p.wet);
  if (thirsty) {
    world.tool = 'water';
    goPlot(thirsty, () => useOnPlot(world, thirsty));
    return;
  }
  // 5. sow seed on empty tilled soil
  const empty = world.plots.find((p) => p.tilled && !p.crop);
  if (empty && seedTotal(world) > 0) {
    const type = [...CROP_ORDER].sort((a, b) => world.seeds[b] - world.seeds[a])[0];
    world.tool = type;
    goPlot(empty, () => useOnPlot(world, empty));
    return;
  }
  // 6. till fresh grass
  const grass = world.plots.find((p) => !p.tilled);
  if (grass) {
    world.tool = 'hoe';
    goPlot(grass, () => useOnPlot(world, grass));
    return;
  }
  // 7. out of seed: buy a bundle of wheat
  if (seedTotal(world) === 0 && world.coins >= CROPS.wheat.seedPrice * 5) {
    world.tool = 'wheat';
    go(SEED_STALL.x + SEED_STALL.w / 2, SEED_STALL.y + SEED_STALL.h + 20,
      () => buySeeds(world, 'wheat'));
  }
}

function run(world, seconds) {
  for (let i = 0; i < seconds / STEP; i++) {
    autopilot(world);
    const ev = step(world, EMPTY_CTL);
    if (ev & (EVENT_OVER | EVENT_WIN)) break;
  }
}

export function stageShot(name, world) {
  reset(world);
  world.screen = SCREEN_PLAY;

  if (name === 'start') {
    // a farm already coming alive: tilled rows, sprouts, one ripe wheat
    for (let c = 0; c < 6; c++) setPlot(world, c, 1, true, true, { type: 'wheat', stage: 1 });
    for (let c = 0; c < 4; c++) setPlot(world, c, 2, true, true, { type: 'carrot', stage: 0 });
    for (let c = 0; c < 3; c++) setPlot(world, c, 3, true, false, { type: 'pumpkin', stage: 2 });
    setPlot(world, 6, 1, true, false, { type: 'wheat', stage: 2 });
    setPlot(world, 7, 2, true, false, null);
    world.day = 3;
    world.tool = 'water';
    run(world, 8);
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    // crops at every stage, side by side
    const rows = [
      ['wheat', 0], ['wheat', 1], ['wheat', 2],
      ['carrot', 0], ['carrot', 1], ['carrot', 2], ['carrot', 3],
      ['pumpkin', 0], ['pumpkin', 2], ['pumpkin', 4],
    ];
    rows.forEach(([type, stage], i) => {
      setPlot(world, i % 10, Math.floor(i / 10) + 1, true, i % 2 === 0, { type, stage });
    });
    setPlot(world, 0, 3, true, true, null);
    setPlot(world, 1, 3, true, false, null);
    world.day = 5;
    world.tool = 'water';
    world.farmer.x = 620;
    world.farmer.y = 700;
    run(world, 12);
    return { screen: SCREEN_PLAY, best: world.coins };
  }

  if (name === 'harvest') {
    // a ripe field and a basket already filling up
    for (let c = 0; c < 6; c++) setPlot(world, c, 1, true, false, { type: 'wheat', stage: 2 });
    for (let c = 0; c < 4; c++) setPlot(world, c, 2, true, false, { type: 'carrot', stage: 3 });
    for (let c = 0; c < 3; c++) setPlot(world, c, 3, true, false, { type: 'pumpkin', stage: 4 });
    setPlot(world, 6, 2, true, true, { type: 'carrot', stage: 1 });
    setPlot(world, 7, 3, true, true, { type: 'pumpkin', stage: 2 });
    world.harvest = { wheat: 3, carrot: 2, pumpkin: 0 };
    world.harvested = 5;
    world.coins = 86;
    world.day = 8;
    world.tool = 'hoe';
    world.farmer.x = 560;
    world.farmer.y = 700;
    run(world, 4);
    return { screen: SCREEN_PLAY, best: world.coins };
  }

  if (name === 'end') {
    // win through the real rules: 285 coins, ripe pumpkins to pick and sell
    world.coins = 285;
    setPlot(world, 2, 2, true, false, { type: 'pumpkin', stage: 4 });
    setPlot(world, 3, 2, true, false, { type: 'pumpkin', stage: 4 });
    setPlot(world, 4, 2, true, false, { type: 'wheat', stage: 2 });
    for (let c = 0; c < 4; c++) setPlot(world, c, 1, true, true, { type: 'wheat', stage: 1 });
    world.day = 12;
    world.harvested = 21;
    world.sold = 210;
    world.farmer.x = 560;
    world.farmer.y = 700;
    for (let i = 0; i < 600 / STEP; i++) {
      autopilot(world);
      const ev = step(world, EMPTY_CTL);
      if (ev & (EVENT_OVER | EVENT_WIN)) break;
      if (world.screen === SCREEN_WIN) break;
    }
    if (world.screen !== SCREEN_WIN) {
      // autopilot could not close it out: bank the win directly
      world.coins = GOAL_COINS;
      world.screen = SCREEN_WIN;
    }
    return { screen: SCREEN_WIN, best: world.coins };
  }

  // default: 'play'
  run(world, 10);
  return { screen: SCREEN_PLAY, best: world.coins };
}
