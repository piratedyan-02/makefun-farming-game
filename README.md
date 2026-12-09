[![make.fun](https://make.fun/badge/best-farming-game-20261210-0800.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![Rank](https://make.fun/badge/best-farming-game-20261210-0800/piratedyan-02/makefun-farming-game/rank.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)
[![Reward](https://make.fun/badge/best-farming-game-20261210-0800/piratedyan-02/makefun-farming-game/reward.svg)](https://make.fun/bounty/best-farming-game-20261210-0800)

# Harvest Hollow

Entry for the make.fun bounty **"Make the best farming game"**
($100, 50 paid places, 1st $20, https://make.fun/bounty/best-farming-game-20261210-0800),
by @piratedyan-02.

You inherit a small valley farm with 60 plots of grass and a sack of seed.
Till the soil, sow wheat, carrots and pumpkins, water them every day, shoo
the crows off your ripe crops, and sell the harvest at the market stall.
Bank **300 coins by the end of Day 28** to win the valley — winter freezes
the ground, so every season counts.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. No network request,
no build step, keyboard and mouse only.

- **WASD / arrows** walk the farmer; **click a plot** to walk over and work it
- **1–5** pick a tool: hoe, watering can, wheat / carrot / pumpkin seed
  (or click the tool buttons at the bottom of the screen)
- **Space** uses the tool on the plot the farmer faces
- **Buy 5** buys a bundle of the selected seed at the seed stall;
  **Sell harvest** sells everything at the market stall (or click the stalls)
- **N / Sleep** sleeps until dawn — watered crops grow one stage overnight
- **P** pause, **R** farm again

Crops grow one stage per watered dawn: wheat ripens in 2 days, carrots in
3, pumpkins in 4. Pumpkins sell for the most, but from Day 2 crows land on
ripe crops and eat them after a few seconds — click a crow to shoo it away.
Seasons turn every 7 days (Spring → Summer → Autumn → Winter); in Winter
nothing grows.

## Screenshots

Real renders of the game's own code (`?shot=start|play|harvest|end&seed=1`):

- `screenshots/1-start.jpg` — title screen over a farm coming alive, sprouts and a ripe wheat stalk
- `screenshots/2-play.jpg` — mid-season: crops at every growth stage, farmer watering, day/season counter
- `screenshots/3-harvest.jpg` — a ripe field, basket filling with wheat, carrots and pumpkins
- `screenshots/4-end.jpg` — the valley won: 300 coins banked

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with
`buildDossier` from `vendor/makefun-game.ts` (copied from the kit,
unchanged).

## Files

- `game/index.html`, `game/src/*.js` — the game (fixed 1/60 s step,
  seeded RNG, pooled particles, Web Audio synth effects, no assets,
  no network)
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts`, `shots.json` —
  kit starter files
- `screenshots/` — 4 real renders, each under 256 KiB

Original game: own idea, art, sounds and names. No commercial game
was copied.
