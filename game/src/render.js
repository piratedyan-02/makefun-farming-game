// Harvest Hollow — canvas rendering. Pre-rendered grass, plots, crops at
// every growth stage, the farmer with the selected tool, stalls, crows,
// day/night light and the title/win/lose overlays.
import {
  VIEW_W, VIEW_H, PLOT_COLS, PLOT_ROWS, PLOT, PLOT_X0, PLOT_Y0,
  DAY_SECONDS, CROPS, CROP_ORDER, HOUSE, SEED_STALL, MARKET_STALL,
  POND, TREES, GOAL_COINS, LAST_DAY, SEASONS,
} from './config.js';
import { seasonOf, plotCenter, SCREEN_TITLE, SCREEN_WIN, SCREEN_OVER } from './world.js';

let grassCache = null;

function makeGrass() {
  const off = document.createElement('canvas');
  off.width = VIEW_W;
  off.height = VIEW_H;
  const g = off.getContext('2d');
  g.fillStyle = '#79b264';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  // mown checker
  for (let y = 0; y < VIEW_H; y += 64) {
    for (let x = 0; x < VIEW_W; x += 64) {
      if (((x + y) / 64) % 2 === 0) {
        g.fillStyle = 'rgba(255,255,255,0.05)';
        g.fillRect(x, y, 64, 64);
      }
    }
  }
  // grass tufts (deterministic, seeded by position)
  for (let i = 0; i < 260; i++) {
    const x = (i * 137.5) % VIEW_W;
    const y = (i * 89.3) % VIEW_H;
    g.strokeStyle = 'rgba(46,110,52,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 3, y - 7);
    g.moveTo(x + 3, y);
    g.lineTo(x + 5, y - 8);
    g.stroke();
  }
  // dirt path from the house to the plots and on to the stalls
  g.fillStyle = '#c9a06b';
  g.beginPath();
  g.moveTo(140, 690);
  g.lineTo(300, 690);
  g.lineTo(300, 640);
  g.lineTo(940, 640);
  g.lineTo(940, 690);
  g.lineTo(1140, 690);
  g.lineTo(1140, 560);
  g.lineTo(940, 560);
  g.lineTo(940, 640);
  g.lineTo(300, 640);
  g.lineTo(300, 690);
  g.closePath();
  g.fill();
  return off;
}

export function createRenderer(canvas) {
  return { g: canvas.getContext('2d') };
}

function drawTree(g, x, y, season) {
  const autumn = season === 2;
  const winter = season === 3;
  g.fillStyle = '#6b4423';
  g.fillRect(x - 5, y - 4, 10, 26);
  g.fillStyle = winter ? '#8a9a8a' : autumn ? '#d9822b' : '#3f7d33';
  g.beginPath();
  g.arc(x, y - 18, 26, 0, Math.PI * 2);
  g.arc(x - 16, y - 6, 18, 0, Math.PI * 2);
  g.arc(x + 16, y - 6, 18, 0, Math.PI * 2);
  g.fill();
}

function drawPond(g, x, y, r, t) {
  g.fillStyle = '#7ec8e3';
  g.beginPath();
  g.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.65)';
  g.lineWidth = 2;
  const w = Math.sin(t * 1.4) * 6;
  g.beginPath();
  g.ellipse(x - 12, y - 4 + w * 0.2, 22, 5, 0, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.ellipse(x + 16, y + 10 - w * 0.2, 16, 4, 0, 0, Math.PI * 2);
  g.stroke();
}

function drawHouse(g, x, y, w, h) {
  g.fillStyle = '#f3e2c2';
  g.fillRect(x, y + 34, w, h - 34);
  g.fillStyle = '#a34a2e';
  g.beginPath();
  g.moveTo(x - 10, y + 40);
  g.lineTo(x + w / 2, y - 6);
  g.lineTo(x + w + 10, y + 40);
  g.closePath();
  g.fill();
  g.fillStyle = '#6b4423';
  g.fillRect(x + w / 2 - 14, y + h - 46, 28, 46);
  g.fillStyle = '#ffd76a';
  g.fillRect(x + 16, y + 52, 28, 24);
  g.fillRect(x + w - 44, y + 52, 28, 24);
  g.fillStyle = '#fff';
  g.font = 'bold 13px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('FARMHOUSE — click to sleep', x + w / 2, y + h + 16);
}

function drawStall(g, x, y, w, h, label, awning) {
  g.fillStyle = '#8a5a32';
  g.fillRect(x, y + 44, w, h - 44);
  g.fillStyle = awning;
  g.beginPath();
  g.moveTo(x - 6, y + 48);
  g.lineTo(x - 6, y + 18);
  g.lineTo(x + w + 6, y + 18);
  g.lineTo(x + w + 6, y + 48);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 4; i++) g.fillRect(x + 4 + i * (w / 4), y + 18, w / 8, 30);
  g.fillStyle = '#3d2b1f';
  g.font = 'bold 13px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(label, x + w / 2, y + h + 16);
}

function drawCrop(g, cx, cy, type, stage) {
  const max = CROPS[type].stages;
  const ripe = stage >= max;
  if (stage === 0) {
    // just sown: three seed dots
    g.fillStyle = '#5a3a22';
    for (const dx of [-8, 0, 8]) {
      g.beginPath();
      g.arc(cx + dx, cy + 2, 3, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }
  const h = 8 + (stage / max) * 22;
  if (type === 'wheat') {
    g.strokeStyle = ripe ? '#e3b505' : '#7fae4c';
    g.lineWidth = 3;
    for (const dx of [-10, -3, 4, 11]) {
      g.beginPath();
      g.moveTo(cx + dx, cy + 10);
      g.quadraticCurveTo(cx + dx + 2, cy - h / 2, cx + dx - 2, cy - h);
      g.stroke();
      if (ripe) {
        g.fillStyle = '#e3b505';
        g.beginPath();
        g.ellipse(cx + dx - 2, cy - h - 3, 4, 7, 0.2, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else if (type === 'carrot') {
    g.strokeStyle = '#5da24a';
    g.lineWidth = 3;
    for (const dx of [-9, 0, 9]) {
      g.beginPath();
      g.moveTo(cx + dx, cy + 6);
      g.quadraticCurveTo(cx + dx - 4, cy - h, cx + dx + 3, cy - h - 4);
      g.stroke();
    }
    if (ripe) {
      g.fillStyle = '#e07b2e';
      for (const dx of [-9, 0, 9]) {
        g.beginPath();
        g.arc(cx + dx, cy + 8, 6, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else {
    // pumpkin: a low vine, then a big orange fruit when ripe
    g.strokeStyle = '#4e8f3e';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - 16, cy + 6);
    g.quadraticCurveTo(cx - 6, cy - 2, cx, cy + 6);
    g.quadraticCurveTo(cx + 6, cy - 2, cx + 16, cy + 6);
    g.stroke();
    if (stage >= 2) {
      g.fillStyle = '#6faf4e';
      g.beginPath();
      g.arc(cx - 18, cy + 4, 5, 0, Math.PI * 2);
      g.arc(cx + 18, cy + 4, 5, 0, Math.PI * 2);
      g.fill();
    }
    if (ripe) {
      g.fillStyle = '#e8862a';
      g.beginPath();
      g.arc(cx, cy + 2, 17, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#c96a1a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - 8, cy - 4);
      g.lineTo(cx - 8, cy + 8);
      g.moveTo(cx + 8, cy - 4);
      g.lineTo(cx + 8, cy + 8);
      g.stroke();
      g.fillStyle = '#4e8f3e';
      g.fillRect(cx - 2, cy - 19, 4, 7);
    } else if (stage >= 3) {
      g.fillStyle = '#e8a54b';
      g.beginPath();
      g.arc(cx, cy + 4, 10, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawFarmer(g, f, tool) {
  const { x, y } = f;
  const bob = f.moving ? Math.sin(f.x * 0.08 + f.y * 0.05) * 2 : 0;
  // shadow
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
  g.fill();
  // body: blue overalls
  g.fillStyle = '#3f6fb5';
  g.beginPath();
  g.roundRect(x - 11, y - 2 + bob, 22, 20, 6);
  g.fill();
  g.fillStyle = '#c94f38';
  g.fillRect(x - 11, y - 2 + bob, 22, 7); // shirt
  // head + straw hat
  g.fillStyle = '#f2c89b';
  g.beginPath();
  g.arc(x, y - 10 + bob, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e8c15a';
  g.beginPath();
  g.ellipse(x, y - 16 + bob, 17, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(x, y - 17 + bob, 9, Math.PI, 0);
  g.fill();
  // tool in hand, on the facing side
  const side = Math.cos(f.dir) >= 0 ? 1 : -1;
  const tx = x + side * 14;
  const ty = y + 2 + bob;
  g.lineWidth = 3;
  if (tool === 'hoe') {
    g.strokeStyle = '#6b4423';
    g.beginPath();
    g.moveTo(tx, ty - 12);
    g.lineTo(tx + side * 4, ty + 12);
    g.stroke();
    g.strokeStyle = '#9aa0a6';
    g.beginPath();
    g.moveTo(tx - 2, ty - 14);
    g.lineTo(tx + side * 8, ty - 10);
    g.stroke();
  } else if (tool === 'water') {
    g.fillStyle = '#5aa9e6';
    g.beginPath();
    g.roundRect(tx - 6, ty - 10, 13, 14, 3);
    g.fill();
    g.strokeStyle = '#5aa9e6';
    g.beginPath();
    g.moveTo(tx + side * 6, ty - 6);
    g.lineTo(tx + side * 12, ty + 2);
    g.stroke();
  } else {
    // seed bag
    g.fillStyle = '#d9c08a';
    g.beginPath();
    g.arc(tx, ty - 4, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = CROPS[tool].sprout;
    g.beginPath();
    g.arc(tx - 3, ty - 6, 2, 0, Math.PI * 2);
    g.arc(tx + 3, ty - 6, 2, 0, Math.PI * 2);
    g.fill();
  }
}

function drawCrow(g, c) {
  const flap = Math.sin(c.flap * 10) * 4;
  g.fillStyle = '#1c1c22';
  g.beginPath();
  g.ellipse(c.x, c.y, 13, 9, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(c.x + 11, c.y - 5, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f2b705';
  g.beginPath();
  g.moveTo(c.x + 16, c.y - 6);
  g.lineTo(c.x + 23, c.y - 3);
  g.lineTo(c.x + 16, c.y - 1);
  g.closePath();
  g.fill();
  g.strokeStyle = '#1c1c22';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(c.x - 4, c.y - 6);
  g.quadraticCurveTo(c.x - 14, c.y - 16 - flap, c.x - 22, c.y - 8);
  g.stroke();
}

function overlay(g, title, lines, accent) {
  g.fillStyle = 'rgba(20, 32, 18, 0.62)';
  g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.fillStyle = 'rgba(250, 244, 220, 0.96)';
  g.beginPath();
  g.roundRect(VIEW_W / 2 - 330, 190, 660, 320, 18);
  g.fill();
  g.fillStyle = '#2e4a22';
  g.font = 'bold 52px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(title, VIEW_W / 2, 265);
  g.fillStyle = accent;
  g.font = 'bold 20px Georgia, serif';
  g.fillText(lines[0], VIEW_W / 2, 315);
  g.fillStyle = '#3d2b1f';
  g.font = '17px Georgia, serif';
  lines.slice(1).forEach((l, i) => g.fillText(l, VIEW_W / 2, 355 + i * 28));
}

export function render(renderer, world, view) {
  const g = renderer.g;
  // fit the 1280x800 farm into the window (view is in CSS pixels)
  const s = view ? view.scale * (view.dpr || 1) : 1;
  const ox = view ? view.ox * (view.dpr || 1) : 0;
  const oy = view ? view.oy * (view.dpr || 1) : 0;
  g.setTransform(s, 0, 0, s, ox, oy);
  if (!grassCache) grassCache = makeGrass();
  const season = seasonOf(world.day);
  const dayFrac = world.dayT / DAY_SECONDS;

  g.drawImage(grassCache, 0, 0);

  // sun / moon arc across the top
  const sunX = 120 + dayFrac * (VIEW_W - 240);
  const sunY = 150 - Math.sin(dayFrac * Math.PI) * 110;
  g.fillStyle = dayFrac < 0.92 ? '#ffd76a' : '#e8e4d0';
  g.beginPath();
  g.arc(sunX, Math.max(24, sunY), 26, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,215,106,0.5)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(sunX, Math.max(24, sunY), 34, 0, Math.PI * 2);
  g.stroke();

  drawPond(g, POND.x, POND.y, POND.r, world.time);
  for (const t of TREES) drawTree(g, t.x, t.y, season);

  // plots
  for (const p of world.plots) {
    const x = PLOT_X0 + p.col * PLOT;
    const y = PLOT_Y0 + p.row * PLOT;
    g.fillStyle = p.tilled ? (p.wet ? '#5e3d24' : '#8a5a32') : '#6da352';
    g.beginPath();
    g.roundRect(x + 2, y + 2, PLOT - 4, PLOT - 4, 6);
    g.fill();
    if (p.tilled) {
      g.strokeStyle = 'rgba(0,0,0,0.18)';
      g.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        g.moveTo(x + 6, y + i * 16);
        g.lineTo(x + PLOT - 6, y + i * 16);
        g.stroke();
      }
    }
    if (p.crop) {
      const c = plotCenter(p.col, p.row);
      drawCrop(g, c.x, c.y + 4, p.crop.type, p.crop.stage);
      if (p.crop.stage >= CROPS[p.crop.type].stages) {
        // ripe shimmer
        g.strokeStyle = `rgba(255, 220, 80, ${0.5 + 0.4 * Math.sin(world.time * 4)})`;
        g.lineWidth = 3;
        g.beginPath();
        g.roundRect(x + 2, y + 2, PLOT - 4, PLOT - 4, 6);
        g.stroke();
      }
    }
    if (p.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${p.flash})`;
      g.beginPath();
      g.roundRect(x + 2, y + 2, PLOT - 4, PLOT - 4, 6);
      g.fill();
    }
  }

  drawHouse(g, HOUSE.x, HOUSE.y, HOUSE.w, HOUSE.h);
  drawStall(g, SEED_STALL.x, SEED_STALL.y, SEED_STALL.w, SEED_STALL.h, 'SEED STALL — click to buy 5', '#c94f38');
  drawStall(g, MARKET_STALL.x, MARKET_STALL.y, MARKET_STALL.w, MARKET_STALL.h, 'MARKET — click to sell all', '#3f6fb5');

  // seed-stall stock dots / market crate
  g.fillStyle = '#e8c15a';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(SEED_STALL.x + 30 + i * 50, SEED_STALL.y + 78, 12, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#a3703a';
  g.fillRect(MARKET_STALL.x + 24, MARKET_STALL.y + 66, 34, 26);
  g.fillRect(MARKET_STALL.x + 100, MARKET_STALL.y + 66, 34, 26);
  g.fillStyle = '#e8862a';
  g.beginPath();
  g.arc(MARKET_STALL.x + 117, MARKET_STALL.y + 62, 10, 0, Math.PI * 2);
  g.fill();

  for (const c of world.crows) drawCrow(g, c);

  // particles
  for (const pt of world.particles) {
    g.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    g.fillStyle = pt.color;
    g.beginPath();
    g.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;

  // farmer walks above the plots
  drawFarmer(g, world.farmer, world.tool);

  // click-to-walk target marker
  if (world.farmer.target) {
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(world.farmer.target.x, world.farmer.target.y, 8 + Math.sin(world.time * 6) * 2, 0, Math.PI * 2);
    g.stroke();
  }

  // day / night tint
  if (dayFrac > 0.86) {
    g.fillStyle = `rgba(10, 16, 60, ${(dayFrac - 0.86) * 2.2})`;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  } else if (season === 3) {
    g.fillStyle = 'rgba(220, 230, 255, 0.10)';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // toast message
  if (world.messageT > 0 && world.message) {
    g.font = 'bold 18px Georgia, serif';
    const w = g.measureText(world.message).width + 28;
    g.fillStyle = 'rgba(20,32,18,0.85)';
    g.beginPath();
    g.roundRect(VIEW_W / 2 - w / 2, 700, w, 36, 10);
    g.fill();
    g.fillStyle = '#ffe9a8';
    g.textAlign = 'center';
    g.fillText(world.message, VIEW_W / 2, 724);
  }

  if (world.screen === SCREEN_TITLE) {
    overlay(g, 'Harvest Hollow', [
      'A farming game — till, sow, water, harvest, sell',
      'Bank 300 coins by the end of Day 28 to win the valley.',
      'WASD / arrows walk · click a plot to work it · 1–5 pick a tool',
      'Click the farmhouse to sleep · stalls buy seed and sell harvest',
      'Click or press Enter to start',
    ], '#2e7d32');
  } else if (world.screen === SCREEN_WIN) {
    overlay(g, 'Harvest Hollow!', [
      `You banked ${world.coins} coins — the valley is yours!`,
      `Days played: ${Math.min(world.day, LAST_DAY)} · crops picked: ${world.harvested}`,
      `Coins earned selling: ${world.sold}`,
      'Press R to farm again',
    ], '#2e7d32');
  } else if (world.screen === SCREEN_OVER) {
    overlay(g, 'Winter came…', [
      `You banked ${world.coins} of ${GOAL_COINS} coins — the valley stays hungry.`,
      `Crops picked: ${world.harvested} · coins earned selling: ${world.sold}`,
      'Tip: water every day, sell pumpkins, and keep the crows off.',
      'Press R to farm again',
    ], '#a34a2e');
  } else if (world.paused) {
    overlay(g, 'Paused', ['Press P to keep farming'], '#2e4a22');
  }
}
