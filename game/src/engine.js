// Ember Banner — battle engine. Pure rules, no drawing: unit state, movement ranges
// (Dijkstra over terrain costs), attack ranges, combat forecasts, damage resolution
// with counterattacks and follow-up strikes, experience and level-ups, and the enemy
// AI's move choice. The renderer and the input layer drive this; the ?shot= staging
// scenes in main.js arrange it into fixed poses for screenshots.

import { COLS, ROWS, TURN_LIMIT, TERRAIN, MAP, CLASSES, PLAYER_ROSTER, ENEMY_ROSTER } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (x, y) => TERRAIN[MAP[y][x]];
export const terrainChar = (x, y) => MAP[y][x];

let nextId = 1;

export function makeUnit(side, classKey, name, x, y) {
  const c = CLASSES[classKey];
  return {
    id: nextId++, side, cls: classKey, name, x, y,
    label: c.label, weapon: c.weapon, move: c.move, range: c.range,
    maxHp: c.hp, hp: c.hp, atk: c.atk, def: c.def, res: c.res,
    spd: c.spd, skl: c.skl, magic: !!c.magic, fly: !!c.fly,
    healPower: c.heal || 0, boss: !!c.boss, lord: classKey === 'captain',
    level: 1, exp: 0, acted: false, moved: false, alive: true,
    // Presentation offsets the renderer animates; rules never read them.
    px: x, py: y, flash: 0, lungeX: 0, lungeY: 0, bobSeed: (x * 7 + y * 13) % 10,
  };
}

export function newBattle(rng) {
  nextId = 1;
  const units = [
    ...PLAYER_ROSTER.map(([cls, name, x, y]) => makeUnit('player', cls, name, x, y)),
    ...ENEMY_ROSTER.map(([cls, name, x, y]) => makeUnit('enemy', cls, name, x, y)),
  ];
  return {
    rng, units, turn: 1, phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    log: ['Turn 1 — the Ember Banner crosses into the Ashen Vale.'],
    kills: 0, losses: 0, heals: 0, damageDealt: 0,
  };
}

export const living = (battle, side) => battle.units.filter((u) => u.alive && (!side || u.side === side));
export const unitAt = (battle, x, y) => battle.units.find((u) => u.alive && u.x === x && u.y === y) || null;

// Movement cost to enter a tile for this unit. Flyers pay 1 everywhere; cavalry
// cannot enter crags; nobody on foot enters the river.
function enterCost(unit, x, y) {
  if (unit.fly) return 1;
  const ch = terrainChar(x, y);
  if (ch === '^' && unit.cls === 'cavalier') return Infinity;
  return terrainAt(x, y).cost;
}

// Dijkstra from the unit's tile. Returns a Map of "x,y" -> {cost, prev} for every
// tile the unit can end its move on (allies may be passed through, enemies block,
// occupied tiles cannot be stopped on).
export function movementRange(battle, unit) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { cost: 0, prev: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = enterCost(unit, nx, ny);
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(battle, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // enemies block the path
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { cost, prev: key(cur.x, cur.y) });
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Cannot stop on a tile another unit holds (own start tile excepted).
  for (const k of [...best.keys()]) {
    if (k === start) continue;
    const [x, y] = k.split(',').map(Number);
    if (unitAt(battle, x, y)) best.delete(k);
  }
  return best;
}

// Reconstruct the path (list of {x,y}, start first) from a movementRange result.
export function pathTo(range, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = range.get(k)?.prev ?? null;
  }
  return path;
}

// Every tile this unit could strike from a given tile (its weapon range ring).
export function attackTilesFrom(unit, x, y) {
  const tiles = [];
  const [lo, hi] = unit.range;
  for (let dx = -hi; dx <= hi; dx++) {
    for (let dy = -hi; dy <= hi; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < lo || d > hi) continue;
      if (inBounds(x + dx, y + dy)) tiles.push({ x: x + dx, y: y + dy });
    }
  }
  return tiles;
}

// The full threat ring: tiles the unit could attack after moving anywhere in range.
export function threatTiles(battle, unit) {
  const seen = new Set();
  const tiles = [];
  for (const k of movementRange(battle, unit).keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const t of attackTilesFrom(unit, x, y)) {
      const tk = key(t.x, t.y);
      if (!seen.has(tk)) { seen.add(tk); tiles.push(t); }
    }
  }
  return tiles;
}

// Targets this unit can act on from its current tile: enemies in weapon range for
// attackers, wounded allies adjacent for the cleric.
export function targetsFrom(battle, unit, x = unit.x, y = unit.y) {
  const [lo, hi] = unit.range;
  return living(battle).filter((other) => {
    if (other === unit) return false;
    const d = Math.abs(other.x - x) + Math.abs(other.y - y);
    if (d < lo || d > hi) return false;
    if (unit.healPower) return other.side === unit.side && other.hp < other.maxHp;
    return other.side !== unit.side;
  });
}

function terrainDefense(unit) {
  if (unit.fly) return { def: 0, avoid: 0 }; // airborne: no cover from the ground
  const t = terrainAt(unit.x, unit.y);
  return { def: t.def, avoid: t.avoid };
}

// One strike's numbers: damage if it lands, hit chance, crit chance. A speed lead
// of 4+ earns a follow-up strike; crits triple damage.
export function strikeStats(attacker, defender) {
  const cover = terrainDefense(defender);
  const guard = attacker.magic ? defender.res : defender.def;
  const dmg = Math.max(0, attacker.atk - guard - cover.def);
  const hit = Math.max(5, Math.min(100, 88 + (attacker.skl - defender.spd) * 2 - cover.avoid));
  const crit = Math.max(0, Math.min(40, 4 + attacker.skl - defender.spd));
  const strikes = attacker.spd - defender.spd >= 4 ? 2 : 1;
  return { dmg, hit, crit, strikes };
}

export function canCounter(defender, attacker) {
  if (defender.healPower) return false;
  const d = dist(defender, attacker);
  return d >= defender.range[0] && d <= defender.range[1];
}

// The forecast panel's numbers for attacker -> defender, counter included.
export function forecast(attacker, defender) {
  const atk = strikeStats(attacker, defender);
  const counter = canCounter(defender, attacker) ? strikeStats(defender, attacker) : null;
  return { atk, counter, lethal: atk.dmg * atk.strikes >= defender.hp };
}

// Resolve a whole exchange at once and return the blow-by-blow for animation:
// attacker strikes (x2 on a speed lead), defender counters between them if able.
// Each blow: {from, to, hit, crit, dmg, killed}. HP is applied as blows land.
export function resolveCombat(battle, attacker, defender) {
  const blows = [];
  const swing = (from, to) => {
    if (!from.alive || !to.alive) return;
    const s = strikeStats(from, to);
    const hit = battle.rng.int(1, 100) <= s.hit;
    const crit = hit && battle.rng.int(1, 100) <= s.crit;
    const dmg = hit ? s.dmg * (crit ? 3 : 1) : 0;
    to.hp = Math.max(0, to.hp - dmg);
    const killed = to.hp === 0;
    if (killed) to.alive = false;
    blows.push({ from, to, hit, crit, dmg, killed });
    if (from.side === 'player') battle.damageDealt += dmg;
  };
  const atk = strikeStats(attacker, defender);
  swing(attacker, defender);
  if (defender.alive && canCounter(defender, attacker)) swing(defender, attacker);
  if (atk.strikes === 2) swing(attacker, defender);
  return blows;
}

// Experience: chip damage teaches a little, a kill teaches a lot. Level-ups roll
// growths and return the stat gains so the UI can celebrate them.
export function gainExp(battle, unit, amount) {
  if (!unit.alive || unit.side !== 'player') return null;
  unit.exp += amount;
  if (unit.exp < 100) return null;
  unit.exp -= 100;
  unit.level += 1;
  const gains = {};
  const grow = (stat, chance, apply) => {
    if (battle.rng.chance(chance)) { apply(); gains[stat] = (gains[stat] || 0) + 1; }
  };
  grow('HP', 0.75, () => { unit.maxHp += 1; unit.hp += 1; });
  grow('ATK', 0.55, () => { unit.atk += 1; });
  grow('DEF', 0.45, () => { unit.def += 1; });
  grow('SPD', 0.5, () => { unit.spd += 1; });
  grow('SKL', 0.5, () => { unit.skl += 1; });
  return gains;
}

// Start-of-phase upkeep: fort and village mend their occupants; acted flags reset.
export function beginPhase(battle, side) {
  for (const unit of living(battle, side)) {
    unit.acted = false;
    unit.moved = false;
    const heal = terrainAt(unit.x, unit.y).heal;
    if (heal && unit.hp < unit.maxHp) {
      unit.hp = Math.min(unit.maxHp, unit.hp + heal);
      battle.log.push(`${unit.name} rests and recovers ${heal} HP.`);
    }
  }
}

// Win/lose check after any action. Returns 'won' | 'lost' | null.
export function checkEnd(battle) {
  const players = living(battle, 'player');
  const enemies = living(battle, 'enemy');
  if (!enemies.length) return 'won';
  if (!players.length || !players.some((u) => u.lord)) return 'lost';
  if (battle.turn > TURN_LIMIT) return 'lost';
  return null;
}

// Enemy AI: pick the best (destination, target) pair by expected value — damage
// dealt weighted by hit chance, a fat bonus for a kill, a penalty for eating a
// counter, a preference for cover and for closing on the nearest foe when no
// attack is reachable. The Warden holds the fort until a foe comes in reach.
export function planEnemyMove(battle, unit) {
  const range = movementRange(battle, unit);
  const foes = living(battle, 'player');
  let best = null;
  for (const k of range.keys()) {
    const [x, y] = k.split(',').map(Number);
    const cover = terrainAt(x, y);
    const targets = targetsFrom(battle, unit, x, y);
    for (const target of targets) {
      const ghost = { ...unit, x, y };
      const s = strikeStats(ghost, target);
      let score = s.dmg * s.strikes * (s.hit / 100) * 10;
      if (s.dmg * s.strikes >= target.hp) score += 90; // finish them
      if (target.lord) score += 25; // hunt the captain
      if (target.hp < target.maxHp * 0.4) score += 12; // smell blood
      if (canCounter(target, ghost)) {
        const c = strikeStats(target, ghost);
        score -= c.dmg * c.strikes * (c.hit / 100) * 6;
        if (c.dmg * c.strikes >= unit.hp) score -= 70; // do not suicide
      }
      score += cover.def * 2 + cover.avoid / 10;
      score += battle.rng.next() * 2; // tie-break jitter, seeded
      if (!best || score > best.score) best = { x, y, target, score, path: pathTo(range, x, y) };
    }
  }
  if (best) return best;
  // No attack reachable: advance toward the nearest foe (boss stays on his fort).
  if (unit.boss) return { x: unit.x, y: unit.y, target: null, path: [{ x: unit.x, y: unit.y }] };
  let bestTile = { x: unit.x, y: unit.y };
  let bestScore = -Infinity;
  for (const k of range.keys()) {
    const [x, y] = k.split(',').map(Number);
    const nearest = Math.min(...foes.map((f) => Math.abs(f.x - x) + Math.abs(f.y - y)));
    const cover = terrainAt(x, y);
    const score = -nearest * 10 + cover.def * 2 + cover.avoid / 10 + battle.rng.next();
    if (score > bestScore) { bestScore = score; bestTile = { x, y }; }
  }
  return { ...bestTile, target: null, path: pathTo(range, bestTile.x, bestTile.y) };
}

// Battle rank for the victory screen: fast and bloodless is S.
export function battleRank(battle) {
  const standing = living(battle, 'player').length;
  const score = standing * 20 - battle.turn * 4 - battle.losses * 25;
  if (score >= 95) return 'S';
  if (score >= 70) return 'A';
  if (score >= 45) return 'B';
  return 'C';
}
