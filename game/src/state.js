// The Ninth Banner — pure game rules: state creation, movement (Dijkstra over
// terrain costs), line of sight, combat forecast/resolution, status effects,
// enemy AI planning, and scoring. No drawing, no DOM: main.js drives phases
// and animation, render.js only reads this state.

import { COLS, ROWS, TERRAIN, CLASSES, ENEMIES, SQUAD, MISSIONS } from './config.js';
import { createRandom, rollInt, rollChance } from './random.js';

let nextId = 1;

function makeUnit(side, key, spec, name, x, y) {
  return {
    id: nextId++, side, key, name, x, y,
    letter: spec.letter, color: spec.color, dark: spec.dark,
    clsName: spec.name, weapon: spec.weapon || spec.blurb,
    maxHp: spec.hp, hp: spec.hp, move: spec.move,
    atk: spec.atk, def: spec.def, hit: spec.hit, crit: spec.crit,
    range: spec.range, ranged: spec.ranged, heal: spec.heal || 0,
    ability: spec.ability || null, cd: 0,
    hasMoved: false, hasActed: false, movedTiles: 0,
    burn: 0, stun: 0, dead: false,
  };
}

export function createGame(missionIndex, seed) {
  nextId = 1;
  const mission = MISSIONS[missionIndex];
  const units = [];
  for (const s of SQUAD) units.push(makeUnit('player', s.cls, CLASSES[s.cls], s.name, s.x, s.y));
  for (const f of mission.foes) units.push(makeUnit('enemy', f.kind, ENEMIES[f.kind], ENEMIES[f.kind].name, f.x, f.y));
  return {
    missionIndex, mission, seed,
    random: createRandom(seed),
    grid: mission.map.map((row) => row.split('')),
    units, round: 1, phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    log: [`${mission.name} — ${mission.objective}.`],
    stats: { dealt: 0, taken: 0, healed: 0, kills: 0, crits: 0, misses: 0 },
  };
}

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const tileAt = (game, x, y) => game.grid[y][x];
export const terrainAt = (game, x, y) => TERRAIN[tileAt(game, x, y)];
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const unitAt = (game, x, y) => game.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
export const living = (game, side) => game.units.filter((u) => !u.dead && u.side === side);
export const byId = (game, id) => game.units.find((u) => u.id === id) || null;

export function addLog(game, line) {
  game.log.push(line);
  if (game.log.length > 40) game.log.shift();
}

/**
 * Dijkstra flood from a unit's tile: returns a Map "x,y" -> {x, y, cost, parent}
 * for every tile reachable within its move points. Ruins and enemy-occupied
 * tiles block; allied tiles may be passed through but not stopped on.
 */
export function reachableTiles(game, unit) {
  const startKey = `${unit.x},${unit.y}`;
  const best = new Map([[startKey, { x: unit.x, y: unit.y, cost: 0, parent: null }]]);
  const frontier = [best.get(startKey)];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const terr = terrainAt(game, nx, ny);
      if (terr.blocked) continue;
      const occupant = unitAt(game, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terr.cost;
      if (cost > unit.move) continue;
      const key = `${nx},${ny}`;
      if (!best.has(key) || cost < best.get(key).cost) {
        const node = { x: nx, y: ny, cost, parent: cur };
        best.set(key, node);
        frontier.push(node);
      }
    }
  }
  // Cannot stop on any occupied tile (including its own start is fine).
  for (const [key, node] of best) {
    const occ = unitAt(game, node.x, node.y);
    if (occ && occ.id !== unit.id) best.delete(key);
  }
  return best;
}

/** Reconstruct the step-by-step path to a reachable node (excluding start). */
export function pathTo(node) {
  const path = [];
  for (let n = node; n && n.parent; n = n.parent) path.unshift({ x: n.x, y: n.y });
  return path;
}

/** Bresenham line of sight: ruins between the two tiles block ranged attacks. */
export function hasLineOfSight(game, a, b) {
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 64; guard++) {
    if (x0 === b.x && y0 === b.y) return true;
    if (!(x0 === a.x && y0 === a.y) && terrainAt(game, x0, y0).blocked) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
  }
  return true;
}

/** Can `attacker` hit `defender` from where it stands (range + line of sight)? */
export function canAttack(game, attacker, defender) {
  const d = manhattan(attacker, defender);
  if (d < attacker.range[0] || d > attacker.range[1]) return false;
  if (attacker.ranged && d > 1 && !hasLineOfSight(game, attacker, defender)) return false;
  return true;
}

/** All living foes of `unit` it could attack right now. */
export function attackTargets(game, unit) {
  return living(game, unit.side === 'player' ? 'enemy' : 'player')
    .filter((foe) => canAttack(game, unit, foe));
}

/** Tiles within weapon range of a unit (for the red overlay), LOS-aware. */
export function attackRangeTiles(game, unit) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d < unit.range[0] || d > unit.range[1]) continue;
    if (terrainAt(game, x, y).blocked) continue;
    if (unit.ranged && d > 1 && !hasLineOfSight(game, unit, { x, y })) continue;
    tiles.push({ x, y });
  }
  return tiles;
}

/**
 * Full combat forecast: hit %, damage range, crit %, every modifier named,
 * and the defender's counterattack if it survives in range. `ability` is
 * null for a normal attack, or 'ability' for the class special.
 */
export function forecastAttack(game, attacker, defender, ability) {
  const mods = [];
  let hit = attacker.hit;
  let dmgBonus = 0;
  let crit = attacker.crit;
  const aTerr = tileAt(game, attacker.x, attacker.y);
  const dTerr = tileAt(game, defender.x, defender.y);
  if (terrainAt(game, defender.x, defender.y).cover) {
    hit -= TERRAIN.F.cover;
    mods.push(`Forest cover: -${TERRAIN.F.cover} hit`);
  }
  if (aTerr === 'H' && attacker.ranged) {
    hit += 15; dmgBonus += 2;
    mods.push('High ground: +15 hit, +2 dmg');
  }
  if (dTerr === 'H' && defender.ranged === false && attacker.ranged) {
    hit -= 10;
    mods.push('Target on hill: -10 hit');
  }
  if (attacker.key === 'lancer' && attacker.movedTiles >= 3) {
    dmgBonus += 4;
    mods.push('Charge (moved 3+): +4 dmg');
  }
  if (ability && attacker.key === 'archer') {
    hit += 30; dmgBonus += 6; crit += 25;
    mods.push('Deadeye: +30 hit, +6 dmg, +25 crit');
  }
  if (ability && attacker.key === 'vanguard') {
    mods.push('Shield Bash: fixed 4 dmg, stuns');
  }
  if (ability && attacker.key === 'cindermage') {
    mods.push('Ember Nova: splashes neighbours, burns');
  }
  if (ability && attacker.key === 'lancer') {
    mods.push('Skewer: also hits the foe behind');
  }
  hit = Math.max(5, Math.min(100, hit));
  const base = ability && attacker.key === 'vanguard'
    ? 4
    : Math.max(1, attacker.atk + dmgBonus - defender.def);
  const dmgLo = Math.max(1, base - 2);
  const dmgHi = base + 2;
  let counter = null;
  if (!(ability && attacker.key === 'vanguard') && canAttack(game, defender, attacker)) {
    const cHit = Math.max(5, Math.min(100,
      defender.hit - (terrainAt(game, attacker.x, attacker.y).cover ? TERRAIN.F.cover : 0)));
    const cBase = Math.max(1, defender.atk - attacker.def);
    counter = { hit: cHit, dmgLo: Math.max(1, cBase - 2), dmgHi: cBase + 2, crit: defender.crit };
  }
  return { hit, dmgLo, dmgHi, crit, mods, counter, lethal: dmgLo >= defender.hp };
}

function applyDamage(game, source, target, amount, events, label) {
  target.hp -= amount;
  if (source && source.side === 'player') game.stats.dealt += amount;
  if (target.side === 'player') game.stats.taken += amount;
  events.push({ type: 'damage', unit: target, amount, label: label || `-${amount}` });
  if (target.hp <= 0 && !target.dead) {
    target.hp = 0;
    target.dead = true;
    if (target.side === 'enemy') game.stats.kills++;
    events.push({ type: 'death', unit: target });
    addLog(game, `${target.name} (${target.clsName}) falls!`);
  }
}

/**
 * Resolve one attack (and counterattack). Returns a list of events for the
 * presentation layer: {type:'hit'|'miss'|'crit'|'damage'|'death'|'status', ...}.
 */
export function resolveAttack(game, attacker, defender, ability) {
  const events = [];
  const fc = forecastAttack(game, attacker, defender, ability);
  const name = ability && attacker.ability ? attacker.ability.name : 'attacks';
  if (!rollChance(game.random, fc.hit)) {
    game.stats.misses++;
    const why = fc.mods.find((m) => m.includes('cover')) ? 'cover!' : '';
    events.push({ type: 'miss', unit: defender, label: why ? `MISS (${why})` : 'MISS' });
    addLog(game, `${attacker.name} ${name} ${defender.name} — MISS${why ? ' (' + why + ')' : ''} (${fc.hit}% hit).`);
  } else {
    const crit = rollChance(game.random, fc.crit);
    let dmg = rollInt(game.random, fc.dmgLo, fc.dmgHi);
    if (crit) { dmg = Math.round(dmg * 1.6); game.stats.crits++; }
    events.push({ type: crit ? 'crit' : 'hit', unit: defender });
    addLog(game, `${attacker.name} ${name} ${defender.name} for ${dmg}${crit ? ' CRIT' : ''}.`);
    applyDamage(game, attacker, defender, dmg, events, crit ? `CRIT -${dmg}` : `-${dmg}`);
    if (!defender.dead && ability && attacker.key === 'vanguard') {
      defender.stun = 1;
      events.push({ type: 'status', unit: defender, label: 'STUNNED' });
      addLog(game, `${defender.name} is stunned and will skip its turn.`);
    }
    if (!defender.dead && attacker.key === 'cindermage') {
      defender.burn = 2;
      events.push({ type: 'status', unit: defender, label: 'BURNING' });
    }
    if (ability && attacker.key === 'cindermage') {
      // Splash: every other foe adjacent to the target takes half, rounded up.
      for (const foe of living(game, defender.side)) {
        if (foe.id !== defender.id && manhattan(foe, defender) === 1) {
          applyDamage(game, attacker, foe, Math.ceil(dmg / 2), events, `splash -${Math.ceil(dmg / 2)}`);
          if (!foe.dead) foe.burn = 2;
        }
      }
    }
    if (ability && attacker.key === 'lancer') {
      const bx = defender.x + Math.sign(defender.x - attacker.x);
      const by = defender.y + Math.sign(defender.y - attacker.y);
      const behind = inBounds(bx, by) ? unitAt(game, bx, by) : null;
      if (behind && behind.side === defender.side) {
        applyDamage(game, attacker, behind, Math.max(1, dmg - 3), events, `skewer -${Math.max(1, dmg - 3)}`);
      }
    }
  }
  // Counterattack if the defender survived and can reach the attacker.
  if (!defender.dead && fc.counter && !attacker.dead) {
    if (!rollChance(game.random, fc.counter.hit)) {
      events.push({ type: 'miss', unit: attacker, label: 'MISS' });
      addLog(game, `${defender.name} counters ${attacker.name} — MISS.`);
    } else {
      const crit = rollChance(game.random, fc.counter.crit);
      let dmg = rollInt(game.random, fc.counter.dmgLo, fc.counter.dmgHi);
      if (crit) dmg = Math.round(dmg * 1.6);
      events.push({ type: crit ? 'crit' : 'hit', unit: attacker });
      addLog(game, `${defender.name} counters ${attacker.name} for ${dmg}${crit ? ' CRIT' : ''}.`);
      applyDamage(game, defender, attacker, dmg, events, crit ? `CRIT -${dmg}` : `-${dmg}`);
    }
  }
  if (ability && attacker.ability) attacker.cd = attacker.ability.cd;
  attacker.hasActed = true;
  checkEnd(game);
  return events;
}

/** Mender heal: restore HP to an ally (never above max). Returns events. */
export function resolveHeal(game, mender, ally, amount) {
  const healed = Math.min(amount, ally.maxHp - ally.hp);
  ally.hp += healed;
  game.stats.healed += healed;
  addLog(game, `${mender.name} mends ${ally.name} for ${healed} HP.`);
  return [{ type: 'heal', unit: ally, amount: healed, label: `+${healed}` }];
}

/** Start-of-round upkeep for one side: burn ticks, shrine healing, cooldowns. */
export function upkeep(game, side) {
  const events = [];
  for (const u of living(game, side)) {
    if (u.burn > 0) {
      u.burn--;
      addLog(game, `${u.name} burns for 3.`);
      applyDamage(game, null, u, 3, events, 'burn -3');
      if (u.dead) continue;
    }
    if (tileAt(game, u.x, u.y) === 'S' && u.hp < u.maxHp) {
      const healed = Math.min(4, u.maxHp - u.hp);
      u.hp += healed;
      events.push({ type: 'heal', unit: u, amount: healed, label: `shrine +${healed}` });
      addLog(game, `The shrine restores ${u.name} (+${healed}).`);
    }
    if (u.cd > 0) u.cd--;
  }
  checkEnd(game);
  return events;
}

export function checkEnd(game) {
  if (game.phase === 'won' || game.phase === 'lost') return game.phase;
  if (living(game, 'enemy').length === 0) game.phase = 'won';
  else if (living(game, 'player').length === 0) game.phase = 'lost';
  return game.phase;
}

/** Victory ledger: score and grade S-E from speed, survivors, and damage. */
export function scoreGame(game) {
  const standing = living(game, 'player').length;
  const hpLeft = living(game, 'player').reduce((s, u) => s + u.hp, 0);
  const score = Math.max(0,
    game.stats.kills * 300 + standing * 250 + hpLeft * 5
    + game.stats.crits * 40 - (game.round - 1) * 120 - game.stats.taken * 2);
  const grade = game.phase !== 'won' ? '—'
    : score >= 3200 ? 'S' : score >= 2750 ? 'A' : score >= 2300 ? 'B'
    : score >= 1850 ? 'C' : score >= 1400 ? 'D' : 'E';
  return { score, grade, standing, hpLeft };
}

/**
 * Plan one enemy's turn: pick the reachable tile + target pair with the best
 * expected value (can attack > close distance; prefer low-HP targets and
 * forest cover). Returns {path, target|null}; main.js animates the path,
 * then calls resolveAttack. Pure planning — does not move the unit.
 */
export function planEnemyTurn(game, enemy) {
  const players = living(game, 'player');
  if (!players.length) return { path: [], target: null };
  const reach = reachableTiles(game, enemy);
  let best = null;
  for (const node of reach.values()) {
    const ghost = { ...enemy, x: node.x, y: node.y };
    for (const p of players) {
      const d = manhattan(ghost, p);
      let value = -d * 10 - node.cost;
      let target = null;
      if (canAttack(game, ghost, p)) {
        const fc = forecastAttack(game, ghost, p, null);
        const expected = (fc.hit / 100) * ((fc.dmgLo + fc.dmgHi) / 2);
        value += 200 + expected * 12 + (p.maxHp - p.hp) * 1.5;
        if (fc.dmgLo >= p.hp) value += 300; // secure the kill
        target = p;
      }
      if (tileAt(game, node.x, node.y) === 'F') value += 18; // seek cover
      if (tileAt(game, node.x, node.y) === 'H' && enemy.ranged) value += 15;
      if (!best || value > best.value) best = { value, node, target };
    }
  }
  return { path: pathTo(best.node), target: best.target, dest: { x: best.node.x, y: best.node.y } };
}
