// The Ninth Banner — boot, phase flow, and interaction glue.
// state.js owns the rules, render.js owns pixels, input.js owns events;
// this file owns the turn loop: selection, forecasts, animated movement,
// the enemy AI phase, and screen transitions (title / play / end / help).
//
// ?seed=N fixes combat rolls. ?shot=start|play|forecast|end stages a
// deterministic scene for screenshots and sets window.__shotReady.

import {
  createGame, reachableTiles, pathTo, attackRangeTiles, attackTargets,
  canAttack, forecastAttack, resolveAttack, resolveHeal, upkeep, checkEnd,
  living, byId, unitAt, manhattan, addLog, planEnemyTurn,
} from './state.js';
import { drawGame, tileCenter, VIEW } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const baseSeed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let game = createGame(0, baseSeed);
const ui = {
  screen: 'title', help: false, busy: false, muted: false,
  selectedId: null, inspectId: null, forecast: null, abilityMode: false,
  hover: null, cursor: null, now: 0,
  moveTiles: new Map(), attackTiles: [], healTiles: [], targetIds: new Set(),
  floaters: [], buttons: [], animPos: new Map(), tweens: [],
};

function announce(msg) { statusEl.textContent = msg; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- overlays ----------
function refreshOverlays() {
  ui.moveTiles = new Map();
  ui.attackTiles = [];
  ui.healTiles = [];
  ui.targetIds = new Set();
  const sel = ui.selectedId ? byId(game, ui.selectedId) : null;
  if (!sel || sel.dead || sel.side !== 'player' || game.phase !== 'player' || ui.busy) return;
  if (!sel.hasMoved) ui.moveTiles = reachableTiles(game, sel);
  if (!sel.hasActed) {
    ui.attackTiles = attackRangeTiles(game, sel);
    for (const foe of attackTargets(game, sel)) ui.targetIds.add(foe.id);
    if (sel.key === 'mender') {
      ui.healTiles = living(game, 'player')
        .filter((a) => a.id !== sel.id && a.hp < a.maxHp && manhattan(sel, a) <= 3)
        .map((a) => ({ x: a.x, y: a.y }));
    }
  }
}

function select(unit) {
  ui.selectedId = unit ? unit.id : null;
  ui.inspectId = unit ? unit.id : null;
  ui.abilityMode = false;
  if (unit) {
    ui.cursor = { x: unit.x, y: unit.y };
    announce(`${unit.name}, ${unit.clsName}, HP ${unit.hp} of ${unit.maxHp}.`);
  }
  refreshOverlays();
}

// ---------- presentation of rule events ----------
function showEvents(events) {
  for (const e of events) {
    if (e.type === 'damage') {
      ui.floaters.push({ x: e.unit.x, y: e.unit.y, label: e.label, color: '#ffd9d4', born: ui.now, big: e.label.includes('CRIT') });
      sfx.hit();
    } else if (e.type === 'crit') {
      sfx.crit();
    } else if (e.type === 'miss') {
      ui.floaters.push({ x: e.unit.x, y: e.unit.y, label: e.label, color: '#c8d2e0', born: ui.now });
      sfx.miss();
    } else if (e.type === 'heal') {
      ui.floaters.push({ x: e.unit.x, y: e.unit.y, label: e.label, color: '#9fe8a9', born: ui.now });
      sfx.heal();
    } else if (e.type === 'status') {
      ui.floaters.push({ x: e.unit.x, y: e.unit.y, label: e.label, color: '#ffe27a', born: ui.now });
    } else if (e.type === 'death') {
      ui.floaters.push({ x: e.unit.x, y: e.unit.y, label: 'FALLEN', color: '#ff7a6b', born: ui.now, big: true });
      sfx.death();
    }
  }
  ui.floaters = ui.floaters.slice(-14);
}

/** Animate a unit along a tile path; resolves when it arrives. */
function animateMove(unit, path) {
  if (!path.length) return Promise.resolve();
  return new Promise((resolve) => {
    const points = [{ x: unit.x, y: unit.y }, ...path].map((t) => tileCenter(t.x, t.y));
    ui.tweens.push({ id: unit.id, points, start: performance.now(), per: 95, resolve });
  });
}

function stepTweens(now) {
  for (let i = ui.tweens.length - 1; i >= 0; i--) {
    const tw = ui.tweens[i];
    const elapsed = Math.max(0, now - tw.start);
    const seg = Math.floor(elapsed / tw.per);
    if (seg >= tw.points.length - 1) {
      ui.animPos.delete(tw.id);
      ui.tweens.splice(i, 1);
      tw.resolve();
    } else {
      const t = (elapsed - seg * tw.per) / tw.per;
      const a = tw.points[seg], b = tw.points[seg + 1];
      ui.animPos.set(tw.id, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
}

// ---------- player actions ----------
async function moveSelectedTo(node) {
  const unit = byId(game, ui.selectedId);
  const path = pathTo(node);
  ui.busy = true;
  refreshOverlays();
  sfx.move();
  await animateMove(unit, path);
  unit.x = node.x; unit.y = node.y;
  unit.hasMoved = true;
  unit.movedTiles = path.length;
  addLog(game, `${unit.name} moves${unit.key === 'lancer' && path.length >= 3 ? ' — charge ready (+4 dmg)' : ''}.`);
  ui.busy = false;
  ui.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
}

function openForecast(attacker, defender, ability) {
  ui.forecast = {
    attackerId: attacker.id, defenderId: defender.id, ability, heal: false,
    data: forecastAttack(game, attacker, defender, ability),
  };
  ui.inspectId = defender.id;
  sfx.select();
}

async function confirmForecast() {
  const f = ui.forecast;
  if (!f) return;
  const attacker = byId(game, f.attackerId);
  const defender = byId(game, f.defenderId);
  ui.forecast = null;
  ui.abilityMode = false;
  ui.busy = true;
  refreshOverlays();
  if (f.heal) {
    showEvents(resolveHeal(game, attacker, defender, f.amount));
    attacker.hasActed = true;
  } else {
    if (f.ability && attacker.key === 'cindermage') sfx.fire();
    showEvents(resolveAttack(game, attacker, defender, f.ability));
  }
  await sleep(420);
  ui.busy = false;
  ui.inspectId = attacker.id;
  if (checkEnd(game) !== 'player' && game.phase !== 'enemy') return finishBattle();
  refreshOverlays();
}

function useAbility() {
  const sel = ui.selectedId ? byId(game, ui.selectedId) : null;
  if (!sel || sel.side !== 'player' || sel.hasActed || sel.cd > 0 || game.phase !== 'player' || ui.busy) return;
  if (sel.key === 'mender') {
    // Radiance is instant: heal every ally within 2 tiles, including herself.
    const events = [];
    for (const ally of living(game, 'player')) {
      if (manhattan(sel, ally) <= 2 && ally.hp < ally.maxHp) {
        events.push(...resolveHeal(game, sel, ally, 8));
      }
    }
    if (!events.length) addLog(game, 'Radiance finds no wounds to mend.');
    sel.hasActed = true;
    sel.cd = sel.ability.cd;
    showEvents(events);
    refreshOverlays();
    return;
  }
  ui.abilityMode = !ui.abilityMode;
  addLog(game, ui.abilityMode ? `${sel.name} readies ${sel.ability.name} — pick a target.` : `${sel.name} lowers the banner.`);
  sfx.select();
  refreshOverlays();
}

function waitSelected() {
  const sel = ui.selectedId ? byId(game, ui.selectedId) : null;
  if (!sel || sel.side !== 'player' || game.phase !== 'player' || ui.busy) return;
  sel.hasMoved = true;
  sel.hasActed = true;
  addLog(game, `${sel.name} holds position.`);
  advanceSelection();
}

function advanceSelection() {
  const ready = living(game, 'player').filter((u) => !(u.hasMoved && u.hasActed));
  select(ready[0] || null);
}

async function finishBattle() {
  await sleep(650);
  ui.screen = 'end';
  ui.forecast = null;
  if (game.phase === 'won') { sfx.win(); announce('Victory. The Hollow Host is defeated.'); }
  else { sfx.lose(); announce('Defeat. The squad has fallen.'); }
  refreshOverlays();
}

// ---------- enemy phase ----------
async function runEnemyPhase() {
  ui.busy = true;
  ui.forecast = null;
  ui.abilityMode = false;
  refreshOverlays();
  sfx.enemyTurn();
  announce('Enemy phase.');
  await sleep(550);
  showEvents(upkeep(game, 'enemy'));
  if (game.phase === 'won' || game.phase === 'lost') { ui.busy = false; return finishBattle(); }
  for (const enemy of living(game, 'enemy')) {
    if (game.phase === 'won' || game.phase === 'lost') break;
    if (enemy.dead) continue;
    ui.inspectId = enemy.id;
    if (enemy.stun > 0) {
      enemy.stun--;
      ui.floaters.push({ x: enemy.x, y: enemy.y, label: 'STUNNED — skips', color: '#ffe27a', born: ui.now });
      addLog(game, `${enemy.name} is stunned and skips its turn.`);
      await sleep(480);
      continue;
    }
    const plan = planEnemyTurn(game, enemy);
    if (plan.path.length) {
      sfx.move();
      await animateMove(enemy, plan.path);
      enemy.x = plan.dest.x; enemy.y = plan.dest.y;
      enemy.movedTiles = plan.path.length;
    }
    if (plan.target && !plan.target.dead && canAttack(game, enemy, plan.target)) {
      ui.inspectId = plan.target.id;
      showEvents(resolveAttack(game, enemy, plan.target, null));
      await sleep(520);
    } else {
      await sleep(180);
    }
  }
  ui.busy = false;
  if (game.phase === 'won' || game.phase === 'lost') return finishBattle();
  // New round for the player.
  game.round++;
  game.phase = 'player';
  for (const u of living(game, 'player')) {
    u.hasMoved = false; u.hasActed = false; u.movedTiles = 0;
  }
  showEvents(upkeep(game, 'player'));
  if (game.phase === 'won' || game.phase === 'lost') return finishBattle();
  addLog(game, `Round ${game.round} — your move.`);
  sfx.turn();
  announce(`Round ${game.round}. Your move.`);
  advanceSelection();
}

function endTurn() {
  if (game.phase !== 'player' || ui.busy || ui.screen !== 'play') return;
  game.phase = 'enemy';
  addLog(game, '— Enemy phase —');
  runEnemyPhase();
}

// ---------- battle setup ----------
function startMission(index) {
  game = createGame(index, baseSeed + index * 7919);
  ui.screen = 'play';
  ui.help = false;
  ui.forecast = null;
  ui.floaters = [];
  announce(`${game.mission.name}. ${game.mission.objective}. Your move.`);
  advanceSelection();
}

// ---------- click handling ----------
function handleButton(id) {
  if (id.startsWith('mission-')) startMission(Number(id.slice(8)));
  else if (id === 'confirm-attack') confirmForecast();
  else if (id === 'cancel-attack') { ui.forecast = null; refreshOverlays(); }
  else if (id === 'ability') useAbility();
  else if (id === 'wait') waitSelected();
  else if (id === 'end-turn') endTurn();
  else if (id === 'next-mission') startMission(game.missionIndex + 1);
  else if (id === 'restart') startMission(game.missionIndex);
  else if (id === 'to-title') { ui.screen = 'title'; game = createGame(0, baseSeed); select(null); }
  else if (id === 'close-help') ui.help = false;
}

function handleTileClick(tile) {
  if (ui.screen !== 'play' || ui.help || ui.busy || game.phase !== 'player') return;
  if (ui.forecast) { ui.forecast = null; refreshOverlays(); return; }
  const clicked = unitAt(game, tile.x, tile.y);
  const sel = ui.selectedId ? byId(game, ui.selectedId) : null;
  ui.cursor = { x: tile.x, y: tile.y };
  if (clicked && clicked.side === 'player') {
    // Mender mending a hurt ally takes priority over re-selection.
    if (sel && sel.key === 'mender' && !sel.hasActed && clicked.id !== sel.id
        && clicked.hp < clicked.maxHp && manhattan(sel, clicked) <= 3) {
      ui.forecast = { attackerId: sel.id, defenderId: clicked.id, ability: false, heal: true, amount: sel.heal };
      ui.inspectId = clicked.id;
      sfx.select();
      return;
    }
    select(clicked);
    sfx.select();
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    if (sel && !sel.hasActed && canAttack(game, sel, clicked)) {
      openForecast(sel, clicked, ui.abilityMode);
    } else {
      ui.inspectId = clicked.id;
      if (sel && !sel.hasActed) addLog(game, `${clicked.name} is out of ${sel.name}’s range.`);
      sfx.select();
    }
    return;
  }
  const node = ui.moveTiles.get(`${tile.x},${tile.y}`);
  if (sel && node && !(tile.x === sel.x && tile.y === sel.y)) {
    moveSelectedTo(node);
    return;
  }
  select(null);
}

function handleClick(point, tile) {
  const btn = ui.buttons.find((b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
  if (btn) { handleButton(btn.id); return; }
  if (tile) handleTileClick(tile);
}

function handleKey(code) {
  if (code === 'KeyM') { ui.muted = toggleMute(); return; }
  if (code === 'KeyH') { ui.help = !ui.help; return; }
  if (ui.help) {
    if (code === 'Escape' || code === 'Enter') ui.help = false;
    return;
  }
  if (ui.screen === 'title') {
    if (code === 'Enter' || code === 'Space') startMission(0);
    return;
  }
  if (ui.screen === 'end') {
    if (code === 'KeyR' || code === 'Enter') {
      if (game.phase === 'won' && game.missionIndex < 2) startMission(game.missionIndex + 1);
      else startMission(game.missionIndex);
    }
    return;
  }
  switch (code) {
    case 'Tab': {
      const ready = living(game, 'player').filter((u) => !(u.hasMoved && u.hasActed));
      if (ready.length) {
        const idx = ready.findIndex((u) => u.id === ui.selectedId);
        select(ready[(idx + 1) % ready.length]);
        sfx.select();
      }
      break;
    }
    case 'Enter':
    case 'Space':
      if (ui.forecast) confirmForecast();
      else if (ui.cursor) handleTileClick(ui.cursor);
      break;
    case 'Escape':
      if (ui.forecast) { ui.forecast = null; refreshOverlays(); }
      else if (ui.abilityMode) { ui.abilityMode = false; refreshOverlays(); }
      else select(null);
      break;
    case 'KeyE': endTurn(); break;
    case 'Digit1': useAbility(); break;
    case 'Digit2': waitSelected(); break;
    case 'KeyR': startMission(game.missionIndex); break;
  }
}

// ---------- render loop ----------
function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function frame(now) {
  requestAnimationFrame(frame);
  ui.now = now;
  stepTweens(now);
  ui.floaters = ui.floaters.filter((f) => now - f.born < 1500);
  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1017';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  drawGame(ctx, game, ui);
}

// ---------- boot ----------
if (shotName) {
  const staged = stageShot(shotName, baseSeed);
  game = staged.game;
  ui.screen = staged.screen;
  ui.selectedId = staged.selectedId;
  ui.inspectId = staged.inspectId;
  ui.forecast = staged.forecast;
  const sel = ui.selectedId ? byId(game, ui.selectedId) : null;
  if (sel) ui.cursor = { x: sel.x, y: sel.y };
  refreshOverlays();
  let painted = 0;
  const paint = () => {
    frame(performance.now());
    painted++;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  attachInput(canvas, {
    onClick: handleClick,
    onHover: (tile) => { ui.hover = tile; },
    onCursor: (dx, dy) => {
      const c = ui.cursor || { x: 0, y: 0 };
      ui.cursor = {
        x: Math.max(0, Math.min(11, c.x + dx)),
        y: Math.max(0, Math.min(8, c.y + dy)),
      };
      const u = unitAt(game, ui.cursor.x, ui.cursor.y);
      if (u) ui.inspectId = u.id;
    },
    onKey: handleKey,
  });
  announce('The Ninth Banner. Choose a mission to begin.');
  requestAnimationFrame(frame);
}
