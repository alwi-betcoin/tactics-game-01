// The Ninth Banner — static game data: terrain, classes, enemy kinds, missions.
// Everything the rules and renderer need to agree on lives here, as plain data.

export const COLS = 12;
export const ROWS = 9;

// Terrain keyed by the single character used in mission maps.
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, cover: 0, blurb: 'Open ground.' },
  F: { name: 'Forest', cost: 1, cover: 25, blurb: 'Cover: attackers suffer -25 hit.' },
  H: { name: 'Hill', cost: 1, cover: 0, blurb: 'High ground: ranged +15 hit, +2 dmg.' },
  '~': { name: 'Ford', cost: 2, cover: 0, blurb: 'Shallow water: costs 2 to enter.' },
  '#': { name: 'Ruin', cost: 99, cover: 0, blurb: 'Blocked. Blocks line of sight.', blocked: true },
  S: { name: 'Shrine', cost: 1, cover: 0, blurb: 'Heals its occupant 4 HP each round.' },
};

// The five banner-bearers. range is [min, max] in Manhattan tiles.
export const CLASSES = {
  vanguard: {
    name: 'Vanguard', letter: 'V', color: '#4f8ff7', dark: '#2b4f8f',
    hp: 34, move: 4, atk: 9, def: 3, hit: 85, crit: 5, range: [1, 1], ranged: false,
    weapon: 'Oathblade & tower shield',
    ability: { name: 'Shield Bash', cd: 3, blurb: 'Melee: 4 dmg and stun 1 round.' },
    blurb: 'Armoured anchor. Soaks hits, stuns brutes.',
  },
  lancer: {
    name: 'Lancer', letter: 'L', color: '#2ec4b6', dark: '#17756b',
    hp: 26, move: 6, atk: 8, def: 1, hit: 82, crit: 12, range: [1, 2], ranged: false,
    weapon: 'Banner-lance (reach 2)',
    ability: { name: 'Skewer', cd: 3, blurb: 'Hits target and the foe behind it.' },
    blurb: 'Fast reach. +4 dmg after moving 3+ tiles.',
  },
  archer: {
    name: 'Archer', letter: 'A', color: '#7bc950', dark: '#41702a',
    hp: 20, move: 5, atk: 8, def: 0, hit: 80, crit: 15, range: [2, 4], ranged: true,
    weapon: 'Longbow (range 2-4)',
    ability: { name: 'Deadeye', cd: 3, blurb: 'Shot: +30 hit, +6 dmg, +25 crit.' },
    blurb: 'Deadly at range. Cannot shoot adjacent foes.',
  },
  cindermage: {
    name: 'Cindermage', letter: 'C', color: '#f4843c', dark: '#9c4a18',
    hp: 19, move: 4, atk: 7, def: 0, hit: 78, crit: 8, range: [1, 3], ranged: true,
    weapon: 'Ember staff (range 1-3)',
    ability: { name: 'Ember Nova', cd: 3, blurb: 'Blast: full dmg + splash, sets burn.' },
    blurb: 'Fire magic. Burns foes for 3 HP a round.',
  },
  mender: {
    name: 'Mender', letter: 'M', color: '#f2d16b', dark: '#9a7b24',
    hp: 21, move: 5, atk: 5, def: 1, hit: 75, crit: 5, range: [1, 2], ranged: true, heal: 11,
    weapon: 'Dawn crozier (heals allies)',
    ability: { name: 'Radiance', cd: 4, blurb: 'Heal all allies within 2 for 8 HP.' },
    blurb: 'Healer. Click a hurt ally to mend them.',
  },
};

export const ENEMIES = {
  husk: {
    name: 'Husk', letter: 'H', color: '#a8584e', dark: '#5f2d27',
    hp: 20, move: 4, atk: 6, def: 1, hit: 75, crit: 5, range: [1, 1], ranged: false,
    blurb: 'Slow melee shambler.',
  },
  skitter: {
    name: 'Skitter', letter: 'K', color: '#c65b8f', dark: '#6e2c4d',
    hp: 14, move: 7, atk: 6, def: 0, hit: 80, crit: 15, range: [1, 1], ranged: false,
    blurb: 'Very fast. Hunts your wounded.',
  },
  spitter: {
    name: 'Spitter', letter: 'P', color: '#8a9a3b', dark: '#4a551d',
    hp: 16, move: 4, atk: 6, def: 0, hit: 76, crit: 8, range: [2, 3], ranged: true,
    blurb: 'Lobs venom from range 2-3.',
  },
  brute: {
    name: 'Brute', letter: 'B', color: '#7d5ba6', dark: '#45305e',
    hp: 38, move: 3, atk: 12, def: 2, hit: 72, crit: 5, range: [1, 1], ranged: false,
    blurb: 'Huge HP, huge fists. Stun it.',
  },
  captain: {
    name: 'Hollow Captain', letter: '★', color: '#e04f4f', dark: '#701d1d',
    hp: 46, move: 4, atk: 11, def: 3, hit: 84, crit: 12, range: [1, 2], ranged: false,
    blurb: 'Commands the Host. Reach 2, hits hard.',
  },
};

// Squad deployment (same five heroes every mission) and three escalating maps.
export const SQUAD = [
  { cls: 'vanguard', name: 'Bram', x: 2, y: 4 },
  { cls: 'lancer', name: 'Sera', x: 1, y: 2 },
  { cls: 'archer', name: 'Wren', x: 1, y: 6 },
  { cls: 'cindermage', name: 'Ilya', x: 2, y: 3 },
  { cls: 'mender', name: 'Odette', x: 1, y: 4 },
];

export const MISSIONS = [
  {
    name: 'I. The Ford of Ashes',
    objective: 'Defeat the Hollow Host',
    map: [
      '.F...##...F.',
      '..F..##..H..',
      '.H...~~...F.',
      '...F.~~.F...',
      '..F..~~..#..',
      '.S...~~...H.',
      '...F.~~.F...',
      '..H..##...F.',
      '.F...##..F..',
    ],
    foes: [
      { kind: 'husk', x: 9, y: 2 }, { kind: 'husk', x: 10, y: 4 },
      { kind: 'skitter', x: 9, y: 6 }, { kind: 'spitter', x: 11, y: 3 },
      { kind: 'husk', x: 9, y: 5 }, { kind: 'skitter', x: 10, y: 7 },
      { kind: 'brute', x: 11, y: 5 },
    ],
  },
  {
    name: 'II. Ruins of the Ninth',
    objective: 'Defeat the Hollow Host',
    map: [
      '..F..#...F..',
      '.H...#..H...',
      '...F....F.#.',
      '.#...~~...F.',
      '....F~~.H...',
      '.S...~~...#.',
      '...F....F...',
      '..H..#...H..',
      '.F...#....F.',
    ],
    foes: [
      { kind: 'husk', x: 9, y: 1 }, { kind: 'skitter', x: 10, y: 3 },
      { kind: 'spitter', x: 11, y: 2 }, { kind: 'husk', x: 9, y: 4 },
      { kind: 'brute', x: 10, y: 5 }, { kind: 'skitter', x: 9, y: 7 },
      { kind: 'spitter', x: 11, y: 6 }, { kind: 'husk', x: 10, y: 7 },
    ],
  },
  {
    name: 'III. The Hollow Captain',
    objective: 'Slay the Hollow Captain and his Host',
    map: [
      '.F....H...F.',
      '...##....H..',
      '.H.##..F....',
      '....F.~~.F..',
      '..F...~~..#.',
      '.S....~~....',
      '...F..~~.F..',
      '..H...##....',
      '.F....##..F.',
    ],
    foes: [
      { kind: 'skitter', x: 9, y: 1 }, { kind: 'husk', x: 10, y: 2 },
      { kind: 'spitter', x: 11, y: 3 }, { kind: 'brute', x: 9, y: 4 },
      { kind: 'captain', x: 11, y: 4 }, { kind: 'husk', x: 9, y: 6 },
      { kind: 'skitter', x: 10, y: 7 }, { kind: 'spitter', x: 11, y: 6 },
      { kind: 'husk', x: 10, y: 5 },
    ],
  },
];
