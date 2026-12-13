// Deterministic screenshot scenes (?shot=start|play|forecast|end&seed=N).
// Each stages a real mid-game state through the same state objects the game
// uses — positions, HP, log, selection, forecast — so the frame is an honest
// render of the rules, with no dependence on animation timing.

import { createGame, forecastAttack, addLog } from './state.js';

function place(game, name, x, y, hp) {
  const u = game.units.find((v) => v.name === name);
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}
function placeFoe(game, index, x, y, hp) {
  const foes = game.units.filter((v) => v.side === 'enemy');
  const u = foes[index];
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

/** Mid-battle at the ford: mage selected, move + attack overlays live. */
function stagePlay(seed) {
  const game = createGame(0, seed);
  game.round = 3;
  const bram = place(game, 'Bram', 5, 4, 26);
  bram.hasMoved = true; bram.hasActed = true;
  place(game, 'Sera', 4, 2, 21);
  const wren = place(game, 'Wren', 1, 2, 15);
  wren.hasActed = true;
  const ilya = place(game, 'Ilya', 4, 3, 14);
  place(game, 'Odette', 2, 5, 18);
  placeFoe(game, 0, 7, 3, 13); // husk in the forest across the ford
  placeFoe(game, 1, 8, 4, 20);
  const skitter = placeFoe(game, 2, 7, 6, 9);
  skitter.burn = 1;
  placeFoe(game, 3, 9, 3, 16);
  placeFoe(game, 4, 8, 5, 17);
  placeFoe(game, 5, 8, 7, 14);
  placeFoe(game, 6, 10, 5, 31);
  game.log = [];
  addLog(game, 'Round 3 — your move. The Host presses the ford.');
  addLog(game, 'Wren shoots Husk for 9 from the hill.');
  addLog(game, 'Skitter counters Sera — MISS (cover!).');
  addLog(game, 'Ilya sets the Skitter burning.');
  game.stats = { dealt: 41, taken: 23, healed: 0, kills: 0, crits: 1, misses: 2 };
  return { game, screen: 'play', selectedId: ilya.id, inspectId: ilya.id, forecast: null };
}

/** Archer on the hill lining up a shot into forest cover: forecast open. */
function stageForecast(seed) {
  const game = createGame(0, seed);
  game.round = 2;
  place(game, 'Bram', 4, 4, 30);
  place(game, 'Sera', 3, 2, 26);
  const wren = place(game, 'Wren', 1, 2, 20); // on the hill
  place(game, 'Ilya', 3, 5, 19);
  place(game, 'Odette', 2, 4, 21);
  const husk = placeFoe(game, 0, 3, 3, 14); // in forest cover, range 3
  placeFoe(game, 1, 8, 4, 20);
  placeFoe(game, 2, 7, 6, 14);
  placeFoe(game, 3, 9, 3, 16);
  placeFoe(game, 4, 8, 5, 20);
  placeFoe(game, 5, 8, 7, 14);
  placeFoe(game, 6, 10, 5, 38);
  game.log = [];
  addLog(game, 'Round 2 — your move.');
  addLog(game, 'Sera charges Husk for 11 (charge bonus).');
  addLog(game, 'Wren takes the hill. Forest cover ahead…');
  game.stats = { dealt: 18, taken: 6, healed: 0, kills: 0, crits: 0, misses: 1 };
  return {
    game, screen: 'play', selectedId: wren.id, inspectId: wren.id,
    forecast: {
      attackerId: wren.id, defenderId: husk.id, ability: false, heal: false,
      data: forecastAttack(game, wren, husk, null),
    },
  };
}

/** Victory ledger after clearing the ford. */
function stageEnd(seed) {
  const game = createGame(0, seed);
  game.round = 6;
  place(game, 'Bram', 8, 4, 19);
  place(game, 'Sera', 9, 3, 12);
  place(game, 'Wren', 6, 2, 15);
  place(game, 'Ilya', 7, 5, 9);
  place(game, 'Odette', 6, 4, 21);
  for (const foe of game.units.filter((v) => v.side === 'enemy')) {
    foe.hp = 0; foe.dead = true;
  }
  game.phase = 'won';
  game.log = [];
  addLog(game, 'The Brute falls. The ford is yours!');
  game.stats = { dealt: 138, taken: 44, healed: 22, kills: 7, crits: 3, misses: 4 };
  return { game, screen: 'end', selectedId: null, inspectId: null, forecast: null };
}

export function stageShot(name, seed) {
  if (name === 'play') return stagePlay(seed);
  if (name === 'forecast') return stageForecast(seed);
  if (name === 'end') return stageEnd(seed);
  const game = createGame(0, seed);
  return { game, screen: 'title', selectedId: null, inspectId: null, forecast: null };
}
