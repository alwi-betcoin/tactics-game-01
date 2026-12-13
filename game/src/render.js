// The Ninth Banner — all canvas drawing: terrain board, unit silhouettes,
// move/attack overlays, HUD (phase banner, objective, turn-order strip),
// unit card, attack forecast panel, combat log, title/help/end screens.
// Reads state, never mutates rules; registers clickable buttons into ui.buttons.

import { COLS, ROWS, TERRAIN, CLASSES, ENEMIES, MISSIONS } from './config.js';
import { living, tileAt, scoreGame, byId } from './state.js';

export const VIEW = { w: 1280, h: 800, tile: 64, bx: 24, by: 104 };
const PANEL_X = 812;
const PANEL_W = 444;
const FONT = 'system-ui, "Segoe UI", sans-serif';

const INK = '#eef1f5';
const MUTED = '#9aa5b5';
const GOLD = '#f2c94c';
const PANEL = '#1a2030';
const PANEL_EDGE = '#33405c';

export function tileCenter(x, y) {
  return { x: VIEW.bx + x * VIEW.tile + VIEW.tile / 2, y: VIEW.by + y * VIEW.tile + VIEW.tile / 2 };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 400) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function panel(ctx, x, y, w, h, fill = PANEL) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function button(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = !enabled ? '#232a3a' : opts.primary ? '#b8860b' : opts.danger ? '#7a2e2e' : '#2b3a57';
  ctx.fill();
  ctx.strokeStyle = enabled ? (opts.primary ? GOLD : '#4a5f8a') : '#333d52';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + (opts.size || 17) * 0.36, opts.size || 17,
    enabled ? '#fff' : '#66738a', 'center', 700);
  if (enabled) ui.buttons.push({ id, x, y, w, h });
}

// ---------- terrain ----------
const TILE_FILL = { '.': ['#3d5a3a', '#375336'], F: ['#2e4d2c', '#2a4729'], H: ['#6b6242', '#635b3d'], '~': ['#2c5d7d', '#285570'], '#': ['#4a4a52', '#43434b'], S: ['#5a5433', '#524d2f'] };

function drawTile(ctx, game, x, y) {
  const px = VIEW.bx + x * VIEW.tile, py = VIEW.by + y * VIEW.tile, t = VIEW.tile;
  const kind = tileAt(game, x, y);
  ctx.fillStyle = TILE_FILL[kind][(x + y) % 2];
  ctx.fillRect(px, py, t, t);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
  const cx = px + t / 2, cy = py + t / 2;
  if (kind === 'F') {
    for (const [ox, oy, s] of [[-14, 8, 15], [13, 10, 13], [0, -8, 17]]) {
      ctx.fillStyle = '#1d3a1e';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s * 0.62, cy + oy + s * 0.7);
      ctx.lineTo(cx + ox + s * 0.62, cy + oy + s * 0.7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2f6130';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s * 0.34, cy + oy + s * 0.7);
      ctx.lineTo(cx + ox, cy + oy + s * 0.7);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'H') {
    ctx.strokeStyle = '#8f8358';
    ctx.lineWidth = 3;
    for (const oy of [-10, 2, 14]) {
      ctx.beginPath();
      ctx.moveTo(cx - 17, cy + oy + 7);
      ctx.lineTo(cx, cy + oy - 6);
      ctx.lineTo(cx + 17, cy + oy + 7);
      ctx.stroke();
    }
  } else if (kind === '~') {
    ctx.strokeStyle = 'rgba(160,215,245,0.75)';
    ctx.lineWidth = 2.5;
    for (const oy of [-13, 0, 13]) {
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const wx = px + 8 + i * 12, wy = cy + oy + (i % 2 ? -3 : 3);
        i === 0 ? ctx.moveTo(wx, wy) : ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }
  } else if (kind === '#') {
    ctx.fillStyle = '#5d5d68';
    ctx.fillRect(px + 7, py + 16, 50, 38);
    ctx.fillStyle = '#6e6e7a';
    ctx.fillRect(px + 7, py + 16, 50, 9);
    ctx.fillRect(px + 14, py + 6, 12, 14);
    ctx.fillRect(px + 38, py + 9, 12, 11);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 7, py + 16, 50, 38);
    ctx.beginPath();
    ctx.moveTo(px + 24, py + 25); ctx.lineTo(px + 24, py + 54);
    ctx.moveTo(px + 41, py + 25); ctx.lineTo(px + 41, py + 54);
    ctx.stroke();
  } else if (kind === 'S') {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillRect(cx - 3, cy - 13, 6, 26);
    ctx.fillRect(cx - 10, cy - 6, 20, 6);
  }
}

// ---------- units ----------
function drawUnitShape(ctx, u, cx, cy, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.92, r * 0.95, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = u.color;
  ctx.strokeStyle = u.dark;
  ctx.lineWidth = 2.5;
  const body = (path) => { ctx.beginPath(); path(); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  switch (u.key) {
    case 'vanguard': // tower shield
      body(() => { ctx.moveTo(cx - r * 0.72, cy - r); ctx.lineTo(cx + r * 0.72, cy - r); ctx.lineTo(cx + r * 0.72, cy + r * 0.35); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy + r * 0.35); });
      ctx.strokeStyle = '#dbe7ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.8); ctx.lineTo(cx, cy + r * 0.7); ctx.stroke();
      break;
    case 'lancer': // diamond + lance
      body(() => { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.78, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.78, cy); });
      ctx.strokeStyle = '#e6fffb'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy + r * 0.75); ctx.lineTo(cx + r * 1.15, cy - r * 1.1); ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.moveTo(cx + r * 1.15, cy - r * 1.1); ctx.lineTo(cx + r * 0.82, cy - r * 0.62); ctx.lineTo(cx + r * 0.55, cy - r * 0.95); ctx.closePath(); ctx.fill();
      break;
    case 'archer': // circle + bow arc
      body(() => ctx.arc(cx - r * 0.15, cy, r * 0.82, 0, Math.PI * 2));
      ctx.strokeStyle = '#5a3d1e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx + r * 0.35, cy, r * 0.95, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = '#eee'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.35 + Math.cos(-1.15) * r * 0.95, cy + Math.sin(-1.15) * r * 0.95);
      ctx.lineTo(cx + r * 0.35 + Math.cos(1.15) * r * 0.95, cy + Math.sin(1.15) * r * 0.95);
      ctx.stroke();
      break;
    case 'cindermage': // flame teardrop
      body(() => {
        ctx.moveTo(cx, cy - r * 1.15);
        ctx.quadraticCurveTo(cx + r * 0.95, cy - r * 0.1, cx + r * 0.62, cy + r * 0.55);
        ctx.quadraticCurveTo(cx + r * 0.35, cy + r, cx, cy + r);
        ctx.quadraticCurveTo(cx - r * 0.35, cy + r, cx - r * 0.62, cy + r * 0.55);
        ctx.quadraticCurveTo(cx - r * 0.95, cy - r * 0.1, cx, cy - r * 1.15);
      });
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.35, r * 0.34, 0, Math.PI * 2); ctx.fill();
      break;
    case 'mender': // circle + dawn cross
      body(() => ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2));
      ctx.fillStyle = '#fff7dd';
      ctx.fillRect(cx - r * 0.16, cy - r * 0.58, r * 0.32, r * 1.16);
      ctx.fillRect(cx - r * 0.5, cy - r * 0.22, r, r * 0.32);
      break;
    case 'skitter': // spider: round body, legs
      ctx.strokeStyle = u.dark; ctx.lineWidth = 3;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + s * r * 0.5, cy - r * 0.3 + i * r * 0.35);
        ctx.lineTo(cx + s * r * 1.25, cy - r * 0.75 + i * r * 0.62);
        ctx.stroke();
      }
      body(() => ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2));
      break;
    case 'spitter': // blob + snout
      body(() => ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2));
      ctx.fillStyle = u.dark;
      ctx.beginPath(); ctx.arc(cx - r * 0.55, cy + r * 0.1, r * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c6e265';
      ctx.beginPath(); ctx.arc(cx - r * 0.55, cy + r * 0.1, r * 0.17, 0, Math.PI * 2); ctx.fill();
      break;
    case 'brute': // big square bulk
      body(() => ctx.rect(cx - r * 0.95, cy - r * 0.95, r * 1.9, r * 1.9));
      ctx.fillStyle = u.dark;
      ctx.fillRect(cx - r * 0.95, cy - r * 0.95, r * 1.9, r * 0.42);
      break;
    case 'captain': // crowned diamond
      body(() => { ctx.moveTo(cx, cy - r * 0.75); ctx.lineTo(cx + r * 0.85, cy + r * 0.15); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.85, cy + r * 0.15); });
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.62, cy - r * 0.62);
      ctx.lineTo(cx - r * 0.62, cy - r * 1.1); ctx.lineTo(cx - r * 0.28, cy - r * 0.8);
      ctx.lineTo(cx, cy - r * 1.2); ctx.lineTo(cx + r * 0.28, cy - r * 0.8);
      ctx.lineTo(cx + r * 0.62, cy - r * 1.1); ctx.lineTo(cx + r * 0.62, cy - r * 0.62);
      ctx.closePath(); ctx.fill();
      break;
    default: // husk: hunched pentagon
      body(() => { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.85, cy - r * 0.25); ctx.lineTo(cx + r * 0.6, cy + r); ctx.lineTo(cx - r * 0.6, cy + r); ctx.lineTo(cx - r * 0.85, cy - r * 0.25); });
  }
}

function drawUnit(ctx, game, ui, u) {
  const { x: cx, y: cy } = tileCenter(u.x, u.y);
  const anim = ui.animPos.get(u.id);
  const dx = anim ? anim.x : cx, dy = anim ? anim.y : cy;
  const big = u.key === 'brute' || u.key === 'captain';
  const r = big ? 23 : 19;
  const spent = u.side === 'player' && u.hasMoved && u.hasActed;
  ctx.save();
  if (spent) ctx.globalAlpha = 0.55;
  drawUnitShape(ctx, u, dx, dy - 3, r);
  // class letter badge
  ctx.fillStyle = 'rgba(10,12,18,0.82)';
  ctx.beginPath(); ctx.arc(dx - 21, dy - 24, 10, 0, Math.PI * 2); ctx.fill();
  text(ctx, u.letter, dx - 21, dy - 19.5, 13, '#fff', 'center', 800);
  // HP bar + number
  const bw = 52, bx = dx - bw / 2, by = dy + 20;
  ctx.fillStyle = 'rgba(8,10,14,0.85)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 13);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#e8b93c' : '#e04f4f';
  ctx.fillRect(bx, by, bw * frac, 11);
  text(ctx, `${u.hp}`, dx, by + 10, 11, '#fff', 'center', 800);
  // status pips
  if (u.burn > 0) text(ctx, '🔥', dx + 22, dy - 16, 14, '#ffb35c', 'center');
  if (u.stun > 0) text(ctx, '✦✦', dx + 20, dy - 16, 13, '#ffe27a', 'center', 800);
  if (spent) text(ctx, '✓', dx + 23, dy + 6, 16, '#9fe8a9', 'center', 800);
  ctx.restore();
  if (ui.selectedId === u.id) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.5;
    rr(ctx, VIEW.bx + u.x * VIEW.tile + 3, VIEW.by + u.y * VIEW.tile + 3, VIEW.tile - 6, VIEW.tile - 6, 8);
    ctx.stroke();
  }
  if (ui.targetIds.has(u.id)) {
    ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 3;
    const px = VIEW.bx + u.x * VIEW.tile, py = VIEW.by + u.y * VIEW.tile;
    for (const [ox, oy, sx, sy] of [[4, 4, 1, 1], [60, 4, -1, 1], [4, 60, 1, -1], [60, 60, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + sx * 13, py + oy);
      ctx.lineTo(px + ox, py + oy);
      ctx.lineTo(px + ox, py + oy + sy * 13);
      ctx.stroke();
    }
  }
}

// ---------- board + overlays ----------
function drawBoard(ctx, game, ui) {
  panel(ctx, VIEW.bx - 8, VIEW.by - 8, COLS * VIEW.tile + 16, ROWS * VIEW.tile + 16, '#141a28');
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, game, x, y);
  // move range (blue wash) first, attack range (red) over it: both readable,
  // neither hides the terrain or units beneath
  for (const node of ui.moveTiles.values()) {
    ctx.fillStyle = 'rgba(60,140,255,0.45)';
    rr(ctx, VIEW.bx + node.x * VIEW.tile + 4, VIEW.by + node.y * VIEW.tile + 4, VIEW.tile - 8, VIEW.tile - 8, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,210,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  for (const t of ui.attackTiles) {
    ctx.fillStyle = 'rgba(224,60,60,0.20)';
    ctx.fillRect(VIEW.bx + t.x * VIEW.tile + 2, VIEW.by + t.y * VIEW.tile + 2, VIEW.tile - 4, VIEW.tile - 4);
    ctx.strokeStyle = 'rgba(255,120,110,0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(VIEW.bx + t.x * VIEW.tile + 2.5, VIEW.by + t.y * VIEW.tile + 2.5, VIEW.tile - 5, VIEW.tile - 5);
  }
  for (const t of ui.healTiles) {
    ctx.fillStyle = 'rgba(90,220,140,0.4)';
    rr(ctx, VIEW.bx + t.x * VIEW.tile + 5, VIEW.by + t.y * VIEW.tile + 5, VIEW.tile - 10, VIEW.tile - 10, 9);
    ctx.fill();
  }
  if (ui.hover && ui.screen === 'play') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW.bx + ui.hover.x * VIEW.tile + 1.5, VIEW.by + ui.hover.y * VIEW.tile + 1.5, VIEW.tile - 3, VIEW.tile - 3);
  }
  if (ui.cursor && ui.screen === 'play') {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
    const px = VIEW.bx + ui.cursor.x * VIEW.tile, py = VIEW.by + ui.cursor.y * VIEW.tile;
    for (const [ox, oy, sx, sy] of [[2, 2, 1, 1], [62, 2, -1, 1], [2, 62, 1, -1], [62, 62, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + sx * 11, py + oy);
      ctx.lineTo(px + ox, py + oy);
      ctx.lineTo(px + ox, py + oy + sy * 11);
      ctx.stroke();
    }
  }
  const sorted = [...game.units].filter((u) => !u.dead).sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, game, ui, u);
  // floating combat text
  for (const f of ui.floaters) {
    const age = (ui.now - f.born) / 1400;
    if (age > 1) continue;
    const { x, y } = tileCenter(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = 1 - age * age;
    ctx.font = `800 ${f.big ? 25 : 19}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(8,10,14,0.9)';
    const fy = y - 34 - age * 34;
    ctx.strokeText(f.label, x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.label, x, fy);
    ctx.restore();
  }
}

// ---------- HUD ----------
function drawTopBar(ctx, game, ui) {
  panel(ctx, 16, 12, VIEW.w - 32, 76, '#161d2e');
  text(ctx, '⚑ THE NINTH BANNER', 36, 46, 27, GOLD, 'left', 800);
  text(ctx, game.mission.name, 36, 72, 16, MUTED);
  const foes = living(game, 'enemy').length;
  text(ctx, `${game.mission.objective} — ${foes} remain`, VIEW.w / 2 + 60, 46, 20, INK, 'center', 700);
  const phaseLabel = game.phase === 'player' ? '▶ YOUR MOVE' : game.phase === 'enemy' ? '☠ ENEMY PHASE' : game.phase === 'won' ? '⚑ VICTORY' : '☠ DEFEAT';
  const phaseColor = game.phase === 'player' ? '#58c96b' : '#ff7a6b';
  rr(ctx, VIEW.w / 2 - 120, 52, 360, 28, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  text(ctx, `${phaseLabel}   ·   Round ${game.round}`, VIEW.w / 2 + 60, 72, 17, phaseColor, 'center', 800);
  text(ctx, `Seed ${game.seed}`, VIEW.w - 36, 46, 15, MUTED, 'right');
  text(ctx, ui.muted ? 'M: sound off' : 'M: sound on', VIEW.w - 36, 72, 15, MUTED, 'right');
}

function drawTurnOrder(ctx, game, ui, x, y) {
  text(ctx, 'TURN ORDER', x, y - 14, 12.5, MUTED, 'left', 800);
  text(ctx, '✓ = acted', x + PANEL_W, y - 14, 12.5, MUTED, 'right');
  let px = x;
  for (const u of game.units.filter((v) => !v.dead)) {
    const active = (game.phase === 'player') === (u.side === 'player');
    const done = u.side === 'player' && u.hasMoved && u.hasActed;
    ctx.save();
    ctx.globalAlpha = done ? 0.4 : active ? 1 : 0.65;
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(px + 14, y + 6, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ui.selectedId === u.id ? GOLD : u.dark;
    ctx.lineWidth = ui.selectedId === u.id ? 3 : 2;
    ctx.stroke();
    text(ctx, u.letter, px + 14, y + 11, 13, '#fff', 'center', 800);
    if (done) text(ctx, '✓', px + 25, y - 2, 13, '#9fe8a9', 'center', 800);
    ctx.restore();
    px += 31;
  }
}

function statLine(ctx, x, y, label, value) {
  text(ctx, label, x, y, 15, MUTED);
  text(ctx, value, x + 196, y, 15, INK, 'right', 700);
}

function drawUnitCard(ctx, game, ui, x, y, w) {
  const u = ui.inspectId ? byId(game, ui.inspectId) : null;
  panel(ctx, x, y, w, 196);
  if (!u) {
    text(ctx, 'Select a banner-bearer', x + 18, y + 38, 19, INK, 'left', 700);
    const lines = [
      'Blue tiles = move · Red tiles = attack range',
      'Click a foe in range for a damage forecast.',
      'Forest cover −25 hit · Hill: ranged +15 hit.',
      'Ford costs 2 · Ruins block sight · Shrine heals.',
    ];
    lines.forEach((l, i) => text(ctx, l, x + 18, y + 72 + i * 27, 15.5, MUTED));
    return;
  }
  ctx.fillStyle = u.color;
  ctx.beginPath(); ctx.arc(x + 34, y + 36, 21, 0, Math.PI * 2); ctx.fill();
  text(ctx, u.letter, x + 34, y + 43, 20, '#fff', 'center', 800);
  text(ctx, `${u.name} — ${u.clsName}`, x + 66, y + 32, 20, INK, 'left', 800);
  text(ctx, u.weapon, x + 66, y + 55, 14.5, MUTED);
  const terr = TERRAIN[tileAt(game, u.x, u.y)];
  text(ctx, `on ${terr.name}`, x + w - 16, y + 32, 14.5, GOLD, 'right', 700);
  // HP bar
  ctx.fillStyle = '#0c0f16';
  rr(ctx, x + 18, y + 68, w - 36, 17, 5); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#e8b93c' : '#e04f4f';
  rr(ctx, x + 18, y + 68, (w - 36) * frac, 17, 5); ctx.fill();
  text(ctx, `HP ${u.hp} / ${u.maxHp}`, x + w / 2, y + 81, 13.5, '#fff', 'center', 800);
  const col2 = x + w / 2 + 8;
  statLine(ctx, x + 18, y + 112, 'Move', `${u.move}${u.hasMoved ? ' (used)' : ''}`);
  statLine(ctx, col2, y + 112, 'Attack', `${u.atk} · rng ${u.range[0]}-${u.range[1]}`);
  statLine(ctx, x + 18, y + 138, 'Hit / Crit', `${u.hit}% / ${u.crit}%`);
  statLine(ctx, col2, y + 138, 'Defence', `${u.def}`);
  if (u.side === 'player' && u.ability) {
    const cd = u.cd > 0 ? ` (cooldown ${u.cd})` : ' (ready — key 1)';
    text(ctx, `★ ${u.ability.name}${cd}`, x + 18, y + 166, 15.5, u.cd > 0 ? MUTED : GOLD, 'left', 700);
    text(ctx, u.ability.blurb, x + 18, y + 188, 14, MUTED);
  } else {
    const spec = ENEMIES[u.key];
    text(ctx, spec ? spec.blurb : '', x + 18, y + 170, 15, MUTED);
    if (u.burn > 0) text(ctx, '🔥 Burning: −3 HP at round start', x + 18, y + 190, 14, '#ffb35c');
    if (u.stun > 0) text(ctx, '✦ Stunned: skips next turn', x + 18, y + 190, 14, '#ffe27a');
  }
}

function drawForecast(ctx, game, ui, x, y, w) {
  const f = ui.forecast;
  panel(ctx, x, y, w, 196, '#2a1d24');
  ctx.strokeStyle = '#8a4a52';
  rr(ctx, x, y, w, 196, 12); ctx.stroke();
  const a = byId(game, f.attackerId), d = byId(game, f.defenderId);
  const title = f.heal ? `✚ MEND ${d.name}` : `⚔ ${a.name} → ${d.name}${f.ability ? ' · ' + a.ability.name : ''}`;
  text(ctx, title, x + 18, y + 34, 19, '#ffb3ab', 'left', 800);
  if (f.heal) {
    text(ctx, `Restore ${f.amount} HP  (${d.hp} → ${Math.min(d.maxHp, d.hp + f.amount)} / ${d.maxHp})`, x + 18, y + 68, 17, INK, 'left', 700);
    text(ctx, 'Mending uses Odette’s action for the round.', x + 18, y + 96, 15, MUTED);
  } else {
    const fc = f.data;
    text(ctx, `Hit ${fc.hit}%`, x + 18, y + 70, 24, fc.hit >= 70 ? '#9fe8a9' : fc.hit >= 45 ? '#ffe27a' : '#ff9a8a', 'left', 800);
    text(ctx, `Damage ${fc.dmgLo}–${fc.dmgHi}`, x + 150, y + 70, 24, INK, 'left', 800);
    text(ctx, `Crit ${fc.crit}%`, x + w - 18, y + 70, 19, GOLD, 'right', 800);
    text(ctx, `${d.name} HP ${d.hp}/${d.maxHp}${fc.lethal ? '  ·  LETHAL if it hits' : ''}`, x + 18, y + 96, 15.5, fc.lethal ? '#ff9a8a' : MUTED, 'left', 700);
    let ly = y + 120;
    for (const m of fc.mods.slice(0, 2)) { text(ctx, '• ' + m, x + 18, ly, 14.5, '#d8c9a3'); ly += 21; }
    if (fc.counter) {
      text(ctx, `Counter: ${fc.counter.hit}% hit, ${fc.counter.dmgLo}–${fc.counter.dmgHi} dmg`, x + 18, ly + 2, 14.5, '#ff9a8a', 'left', 700);
    } else {
      text(ctx, 'No counterattack.', x + 18, ly + 2, 14.5, '#9fe8a9');
    }
  }
  button(ctx, ui, 'confirm-attack', x + 18, y + 150, 196, 36, f.heal ? '✚ Mend (Enter)' : '⚔ Attack! (Enter)', { primary: true });
  button(ctx, ui, 'cancel-attack', x + w - 214, y + 150, 196, 36, 'Cancel (Esc)');
}

function drawSidePanel(ctx, game, ui) {
  const x = PANEL_X, w = PANEL_W;
  drawTurnOrder(ctx, game, ui, x + 2, 118);
  if (ui.forecast) drawForecast(ctx, game, ui, x, 148, w);
  else drawUnitCard(ctx, game, ui, x, 148, w);
  // action buttons
  const sel = ui.selectedId ? byId(game, ui.selectedId) : null;
  const myTurn = game.phase === 'player' && !ui.busy && ui.screen === 'play';
  const abilityReady = !!(myTurn && sel && sel.side === 'player' && !sel.hasActed && sel.cd === 0);
  const abilityLabel = sel && sel.ability
    ? `★ ${sel.ability.name}${sel.cd > 0 ? ` (${sel.cd})` : ''} [1]`
    : '★ Ability [1]';
  button(ctx, ui, 'ability', x, 358, 216, 44, abilityLabel, { enabled: abilityReady && !ui.abilityMode, size: 16 });
  button(ctx, ui, 'wait', x + 228, 358, 216, 44, 'Wait [2]', { enabled: !!(myTurn && sel && sel.side === 'player' && !(sel.hasMoved && sel.hasActed)) });
  button(ctx, ui, 'end-turn', x, 412, w, 50, 'END TURN  [E]', { enabled: myTurn, primary: true, size: 20 });
  if (ui.abilityMode && sel) {
    text(ctx, `★ ${sel.ability.name}: choose a target (Esc cancels)`, x + w / 2, 486, 15.5, GOLD, 'center', 700);
  }
  // terrain legend
  const ly = 500;
  panel(ctx, x, ly, w, 92);
  text(ctx, 'TERRAIN', x + 16, ly + 24, 13, MUTED, 'left', 800);
  const legend = [
    ['F', 'Forest −25 hit'], ['H', 'Hill +15/+2 ranged'], ['~', 'Ford cost 2'],
    ['#', 'Ruin blocks sight'], ['S', 'Shrine heals 4'], ['.', 'Plain'],
  ];
  legend.forEach(([k, label], i) => {
    const lx = x + 16 + (i % 3) * 148, lyy = ly + 44 + Math.floor(i / 3) * 30;
    ctx.fillStyle = TILE_FILL[k][0];
    rr(ctx, lx, lyy - 15, 22, 22, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.stroke();
    text(ctx, k === '.' ? '·' : k, lx + 11, lyy + 1, 13, '#fff', 'center', 800);
    text(ctx, label, lx + 28, lyy + 1, 13.5, INK);
  });
  // combat log
  const gy = 604;
  panel(ctx, x, gy, w, 92);
  text(ctx, 'COMBAT LOG', x + 16, gy + 24, 13, MUTED, 'left', 800);
  game.log.slice(-3).forEach((line, i) => {
    text(ctx, line.length > 58 ? line.slice(0, 57) + '…' : line, x + 16, gy + 44 + i * 19, 14, i === 2 ? INK : MUTED);
  });
}

function drawBottomBar(ctx, game, ui) {
  panel(ctx, 16, 700, VIEW.w - 32, 88, '#141a28');
  const hint = ui.screen === 'play'
    ? 'Click unit → blue moves · red foe = forecast · Tab next · WASD cursor · Enter confirm · 1 ability · E end turn · H help'
    : 'Click a mission to begin · H help · M mute';
  text(ctx, hint, VIEW.w / 2, 732, 16, INK, 'center', 600);
  const squad = living(game, 'player').map((u) => `${u.name} ${u.hp}/${u.maxHp}`).join('   ·   ');
  text(ctx, `Squad: ${squad}`, VIEW.w / 2, 762, 15, MUTED, 'center');
}

// ---------- screens ----------
function drawTitle(ctx, game, ui) {
  ctx.fillStyle = 'rgba(8,10,16,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 190, 56, 900, 688, '#171f31');
  text(ctx, '⚑ THE NINTH BANNER', VIEW.w / 2, 128, 52, GOLD, 'center', 800);
  text(ctx, 'Turn-based tactics — five banner-bearers against the Hollow Host', VIEW.w / 2, 162, 19, INK, 'center', 600);
  text(ctx, 'Move on blue tiles, strike red foes, and read every forecast: forest cover, high ground,', VIEW.w / 2, 196, 16, MUTED, 'center');
  text(ctx, 'charges, burns and stuns all shift the odds. Survive the enemy phase. Raise the banner.', VIEW.w / 2, 220, 16, MUTED, 'center');
  // class cards
  const keys = Object.keys(CLASSES);
  keys.forEach((key, i) => {
    const c = CLASSES[key];
    const cx = 226 + i * 172, cy = 244;
    panel(ctx, cx, cy, 160, 168, '#1e2942');
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(cx + 80, cy + 40, 24, 0, Math.PI * 2); ctx.fill();
    text(ctx, c.letter, cx + 80, cy + 48, 24, '#fff', 'center', 800);
    text(ctx, c.name, cx + 80, cy + 92, 17, INK, 'center', 800);
    text(ctx, `HP ${c.hp} · Move ${c.move}`, cx + 80, cy + 116, 14, MUTED, 'center');
    text(ctx, `Atk ${c.atk} · Rng ${c.range[0]}-${c.range[1]}`, cx + 80, cy + 137, 14, MUTED, 'center');
    text(ctx, `★ ${c.ability.name}`, cx + 80, cy + 159, 13.5, GOLD, 'center', 700);
  });
  text(ctx, 'CHOOSE YOUR MISSION', VIEW.w / 2, 452, 15, MUTED, 'center', 800);
  MISSIONS.forEach((m, i) => {
    button(ctx, ui, `mission-${i}`, 250 + i * 272, 466, 256, 62,
      `${m.name.replace('The Hollow', 'Hollow')} (${m.foes.length} foes)`, { primary: i === 0, size: 15.5 });
  });
  const help = [
    'Click: select / move / target      Tab: next ready unit      E: end turn      1: ability      2: wait',
    'WASD or arrows: cursor      Enter: confirm      Esc: cancel      H: help      R: restart      M: mute',
    'Terrain:  Forest −25 hit  ·  Hill ranged +15 hit +2 dmg  ·  Ford costs 2  ·  Ruin blocks sight  ·  Shrine heals 4',
  ];
  help.forEach((l, i) => text(ctx, l, VIEW.w / 2, 572 + i * 30, 16, i === 2 ? '#d8c9a3' : MUTED, 'center'));
  text(ctx, 'Press Enter for Mission I', VIEW.w / 2, 700, 18, GOLD, 'center', 800);
}

function drawEnd(ctx, game, ui) {
  const won = game.phase === 'won';
  ctx.fillStyle = 'rgba(8,10,16,0.68)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 340, 110, 600, 560, '#171f31');
  text(ctx, won ? '⚑ VICTORY' : '☠ THE BANNER FALLS', VIEW.w / 2, 190, 48, won ? GOLD : '#ff7a6b', 'center', 800);
  text(ctx, won ? `${game.mission.name} — the Host is broken.` : `${game.mission.name} — the squad is wiped out.`,
    VIEW.w / 2, 228, 17.5, INK, 'center');
  const s = scoreGame(game);
  const rows = [
    ['Rounds taken', `${game.round}`],
    ['Banner-bearers standing', `${s.standing} / 5`],
    ['Foes defeated', `${game.stats.kills}`],
    ['Damage dealt / taken', `${game.stats.dealt} / ${game.stats.taken}`],
    ['Healing done', `${game.stats.healed}`],
    ['Critical hits · misses', `${game.stats.crits} · ${game.stats.misses}`],
    ['SCORE', `${s.score}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 274 + i * 38;
    const last = i === rows.length - 1;
    text(ctx, label, 430, y, last ? 21 : 17.5, last ? GOLD : MUTED, 'left', last ? 800 : 400);
    text(ctx, value, 850, y, last ? 26 : 17.5, last ? GOLD : INK, 'right', 800);
  });
  // grade medallion
  ctx.fillStyle = won ? '#b8860b' : '#3a4358';
  ctx.beginPath(); ctx.arc(VIEW.w / 2, 548, 32, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, s.grade, VIEW.w / 2, 561, 36, '#fff', 'center', 800);
  text(ctx, 'GRADE', VIEW.w / 2, 600, 12, MUTED, 'center', 800);
  const hasNext = won && game.missionIndex < MISSIONS.length - 1;
  if (hasNext) {
    button(ctx, ui, 'next-mission', 372, 612, 176, 46, 'Next mission ▶', { primary: true, size: 16 });
    button(ctx, ui, 'restart', 562, 612, 156, 46, 'Replay', { size: 16 });
    button(ctx, ui, 'to-title', 732, 612, 176, 46, 'Title screen', { size: 16 });
  } else {
    button(ctx, ui, 'restart', 400, 612, 220, 46, won ? 'Replay mission' : 'Try again (R)', { primary: true });
    button(ctx, ui, 'to-title', 660, 612, 220, 46, 'Title screen');
  }
}

function drawHelp(ctx, ui) {
  ctx.fillStyle = 'rgba(8,10,16,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 250, 70, 780, 660, '#171f31');
  text(ctx, 'HOW TO PLAY', VIEW.w / 2, 132, 36, GOLD, 'center', 800);
  const lines = [
    ['Your phase', 'Each banner-bearer may move once (blue tiles) and act once, in any order.'],
    ['', 'Click a red-ringed foe to see hit %, damage, crit and counter — then confirm.'],
    ['Classes', 'Vanguard stuns · Lancer charges (+4 after 3+ tiles, reach 2) · Archer range 2-4'],
    ['', 'Cindermage burns and splashes · Mender heals allies (click a hurt ally).'],
    ['Abilities [1]', 'One special per hero on cooldown: Shield Bash, Skewer, Deadeye,'],
    ['', 'Ember Nova, Radiance. Press 1, then pick a target.'],
    ['Terrain', 'Forest: −25 hit vs occupant · Hill: ranged +15 hit, +2 dmg'],
    ['', 'Ford: 2 move · Ruin: blocked, blocks sight · Shrine: +4 HP/round'],
    ['Enemy phase', 'Husks shamble, Skitters hunt the wounded, Spitters shoot from range,'],
    ['', 'Brutes smash. Watch the log: misses name their reason (cover!).'],
    ['Keys', 'Tab next unit · WASD/arrows cursor · Enter confirm · Esc cancel'],
    ['', 'E end turn · 2 wait · H help · R restart · M mute'],
    ['Win / lose', 'Defeat every foe to win (grade S-E). Lose all five and the banner falls.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 182 + i * 36;
    if (head) text(ctx, head, 310, y, 16.5, GOLD, 'left', 800);
    text(ctx, body, 470, y, 16.5, INK);
  });
  button(ctx, ui, 'close-help', VIEW.w / 2 - 110, 656, 220, 46, 'Back (H / Esc)', { primary: true });
}

/** Paint one frame. ui carries screen, selection, overlays, floaters, buttons. */
export function drawGame(ctx, game, ui) {
  ui.buttons = [];
  ctx.fillStyle = '#0d1017';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawTopBar(ctx, game, ui);
  drawBoard(ctx, game, ui);
  drawSidePanel(ctx, game, ui);
  drawBottomBar(ctx, game, ui);
  if (ui.screen === 'title') drawTitle(ctx, game, ui);
  else if (ui.screen === 'end') drawEnd(ctx, game, ui);
  if (ui.help) drawHelp(ctx, ui);
}
