// Ember Banner — static game data: terrain, unit classes, the Ashen Vale map and the
// two armies. Everything here is original: names, places and numbers were invented
// for this entry. The engine (engine.js) reads this file; nothing here mutates.

export const COLS = 14;
export const ROWS = 10;
export const TURN_LIMIT = 15;

// Terrain table. `cost` is movement points to enter; Infinity is impassable on foot.
// `def` subtracts from incoming physical/magic damage, `avoid` subtracts from the
// attacker's hit chance, `heal` restores HP at the start of the owner's phase.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, avoid: 0, heal: 0 },
  '=': { name: 'Old Road', cost: 1, def: 0, avoid: 0, heal: 0 },
  'T': { name: 'Pinewood', cost: 2, def: 2, avoid: 20, heal: 0 },
  '^': { name: 'Crag', cost: 3, def: 3, avoid: 30, heal: 0 },
  '~': { name: 'River Sarn', cost: Infinity, def: 0, avoid: 0, heal: 0 },
  '#': { name: 'Stone Bridge', cost: 1, def: 1, avoid: 10, heal: 0 },
  'F': { name: 'Ashen Fort', cost: 2, def: 3, avoid: 20, heal: 5 },
  'V': { name: 'Village', cost: 1, def: 1, avoid: 10, heal: 3 },
};

// The Ashen Vale: raiders hold the fort and the east bank; the Ember Banner company
// lands in the south-west meadow and must cross the Sarn to break them.
//   . meadow   = road   T pinewood   ^ crag   ~ river   # bridge   F fort   V village
export const MAP = [
  'TTTT..^^..T.FF',
  'T....^^...T.FF',
  '..T...^..TT...',
  '....~~....T..T',
  '.V..~~.==.....',
  '....##=======.',
  '.T..~~....TT..',
  '....~~..T.....',
  '..T.~~....^.T.',
  '....~~..T..^^.',
];

// Unit classes. range is [min, max] in Manhattan tiles. `magic` attacks strike the
// target's resistance instead of defense. `fly` ignores terrain cost and defense.
// `heal` classes restore an ally instead of attacking.
export const CLASSES = {
  captain: {
    label: 'Captain', weapon: 'Ember Blade', move: 5, range: [1, 1],
    hp: 30, atk: 11, def: 8, res: 5, spd: 8, skl: 10, magic: false,
    blurb: 'Leads the company. If Sera falls, the banner falls.',
  },
  archer: {
    label: 'Archer', weapon: 'Yew Longbow', move: 5, range: [2, 2],
    hp: 24, atk: 10, def: 5, res: 4, spd: 10, skl: 12, magic: false,
    blurb: 'Strikes from two tiles away. Cannot counter up close.',
  },
  cavalier: {
    label: 'Cavalier', weapon: 'Ash Lance', move: 7, range: [1, 1],
    hp: 28, atk: 11, def: 7, res: 3, spd: 9, skl: 8, magic: false,
    blurb: 'Seven tiles of charge. Crags and rivers stop the horse.',
  },
  mage: {
    label: 'Pyromancer', weapon: 'Cinder Tome', move: 5, range: [1, 2],
    hp: 22, atk: 13, def: 4, res: 8, spd: 8, skl: 9, magic: true,
    blurb: 'Fire that ignores armor and bites resistance instead.',
  },
  cleric: {
    label: 'Cleric', weapon: 'Dawn Staff', move: 5, range: [1, 1],
    hp: 23, atk: 0, def: 5, res: 9, spd: 9, skl: 7, magic: true, heal: 14,
    blurb: 'Mends an adjacent ally for 14 HP. Keep her behind the line.',
  },
  skyrider: {
    label: 'Skyrider', weapon: 'Gale Spear', move: 7, range: [1, 1], fly: true,
    hp: 25, atk: 10, def: 6, res: 7, spd: 12, skl: 10, magic: false,
    blurb: 'Flies over river and crag alike. Fast enough to strike twice.',
  },
  raider: {
    label: 'Raider', weapon: 'Notched Axe', move: 5, range: [1, 1],
    hp: 27, atk: 10, def: 6, res: 2, spd: 7, skl: 7, magic: false,
    blurb: 'Ashen Vale sellsword. Hits hard, folds to magic.',
  },
  bowman: {
    label: 'Bowman', weapon: 'Short Bow', move: 5, range: [2, 2],
    hp: 23, atk: 9, def: 4, res: 3, spd: 9, skl: 10, magic: false,
    blurb: 'Covers the bridge from the far bank.',
  },
  hexer: {
    label: 'Hexer', weapon: 'Gloam Tome', move: 5, range: [1, 2],
    hp: 21, atk: 12, def: 3, res: 7, spd: 7, skl: 8, magic: true,
    blurb: 'Gloam-fire that finds the gaps in plate.',
  },
  lancer: {
    label: 'Lancer', weapon: 'Iron Pike', move: 6, range: [1, 1],
    hp: 29, atk: 10, def: 8, res: 3, spd: 6, skl: 8, magic: false,
    blurb: 'A wall of pikes. Slow, and hard to move.',
  },
  warden: {
    label: 'Ashen Warden', weapon: 'Cinderbrand', move: 5, range: [1, 1],
    hp: 38, atk: 14, def: 10, res: 6, spd: 8, skl: 11, magic: false, boss: true,
    blurb: 'Vex the Warden holds the fort. Break him and the vale is free.',
  },
};

// Roster: [classKey, name, x, y]. Player company in the south-west meadow,
// raiders dug in around the fort, the bridge and the east bank.
export const PLAYER_ROSTER = [
  ['captain', 'Sera', 2, 8],
  ['cavalier', 'Bram', 1, 7],
  ['archer', 'Wren', 1, 9],
  ['mage', 'Odile', 3, 9],
  ['cleric', 'Miren', 2, 9],
  ['skyrider', 'Tova', 0, 6],
];

export const ENEMY_ROSTER = [
  ['warden', 'Vex', 12, 1],
  ['lancer', 'Hollis', 11, 2],
  ['raider', 'Garrick', 10, 4],
  ['bowman', 'Sable', 8, 3],
  ['raider', 'Moss', 7, 6],
  ['hexer', 'Ilsa', 12, 4],
  ['raider', 'Fen', 6, 2],
  ['bowman', 'Rook', 9, 8],
  ['lancer', 'Dain', 11, 6],
];

export const OBJECTIVE = 'Rout the raiders — defeat Vex, the Ashen Warden';
export const DEFEAT_RULE = 'Sera falls, or turn 15 ends';
