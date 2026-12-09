// Harvest Hollow — configuration. All tuning in one place.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 800;

// The farm: 10 x 6 plots of 64 px, top-left corner at (300, 250).
export const PLOT_COLS = 10;
export const PLOT_ROWS = 6;
export const PLOT = 64;
export const PLOT_X0 = 300;
export const PLOT_Y0 = 250;

export const DAY_SECONDS = 75; // real seconds per in-game day
export const DAYS_PER_SEASON = 7;
export const LAST_DAY = 28; // end of Winter; day 29 dawn ends the run
export const GOAL_COINS = 300; // bank this much by end of day 28 to win

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

// Crops: stages = dawns of watering needed to mature (stage 0 = just sown).
export const CROPS = {
  wheat: { name: 'Wheat', stages: 2, seedPrice: 2, sellPrice: 5, sprout: '#7fae4c', ripe: '#e3b505' },
  carrot: { name: 'Carrot', stages: 3, seedPrice: 4, sellPrice: 9, sprout: '#5da24a', ripe: '#e07b2e' },
  pumpkin: { name: 'Pumpkin', stages: 4, seedPrice: 6, sellPrice: 15, sprout: '#4e8f3e', ripe: '#e8862a' },
};
export const CROP_ORDER = ['wheat', 'carrot', 'pumpkin'];
export const SEED_BUNDLE = 5; // seeds bought per purchase

export const TOOLS = ['hoe', 'water', 'wheat', 'carrot', 'pumpkin'];
export const TOOL_LABEL = {
  hoe: 'Hoe', water: 'Watering can', wheat: 'Wheat seed', carrot: 'Carrot seed', pumpkin: 'Pumpkin seed',
};

export const FARMER = {
  radius: 16,
  speed: 230, // px/s
  startX: 620,
  startY: 710,
};

export const CROW = {
  firstDay: 2,
  spawnEvery: 26, // seconds between crow visits
  peckSeconds: 7, // a crow eats the crop it lands on after this long
};

export const HOUSE = { x: 60, y: 560, w: 160, h: 120 }; // click to sleep
export const SEED_STALL = { x: 1060, y: 270, w: 160, h: 110 }; // click to buy 5 of selected seed
export const MARKET_STALL = { x: 1060, y: 450, w: 160, h: 110 }; // click to sell all harvest
export const POND = { x: 1085, y: 90, r: 70 };
export const TREES = [
  { x: 120, y: 130 }, { x: 210, y: 90 }, { x: 90, y: 330 }, { x: 210, y: 430 },
  { x: 1150, y: 640 }, { x: 150, y: 700 }, { x: 990, y: 690 },
];
