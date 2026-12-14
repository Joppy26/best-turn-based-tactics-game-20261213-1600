// Ember Banner — boot, input and the animation queue. Owns the battle state, turns
// clicks and keys into orders (select, move, attack/heal/wait, end turn), runs the
// enemy phase unit by unit with animated moves and blows, and stages the four
// deterministic ?shot= scenes the screenshots are taken from. Rules live in
// engine.js, drawing in render.js/art.js, sound in audio.js.

import { makeRng } from './rng.js';
import {
  newBattle, movementRange, threatTiles, targetsFrom, pathTo, resolveCombat,
  gainExp, beginPhase, checkEnd, planEnemyMove, battleRank, living, unitAt, key, dist,
} from './engine.js';
import { render, W, H, MAP_X, MAP_Y, tileCenter } from './render.js';
import { TILE } from './art.js';
import { ensureAudio, toggleMute, isMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || (shot ? 7 : Math.floor(Math.random() * 90000) + 1000);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const S = {
  battle: newBattle(makeRng(seed)),
  seed,
  screen: 'title', // title | battle | help | won | lost
  mode: 'idle', // idle | selected | menu | target | anim | enemy
  cursor: { x: 2, y: 8 },
  selected: null,
  moveRange: new Map(),
  threat: [],
  targets: [],
  forecastTarget: null,
  menuItems: [],
  origin: null,
  hoverUnit: null,
  hoverThreat: null,
  pathPreview: null,
  hoverButton: null,
  buttons: [],
  banner: null,
  floaters: [],
  projectiles: [],
  sparkles: [],
  queue: [],
  now: 0,
  rank: 'C',
  muted: false,
  helpReturn: 'battle',
};

function announce(msg) { statusEl.textContent = msg; }
function log(msg) {
  S.battle.log.push(msg);
  if (S.battle.log.length > 40) S.battle.log.shift();
}
function banner(text, sub, color) {
  S.banner = { text, sub, color, at: S.now };
}
function floater(unit, text, color, big = false) {
  const { cx, cy } = tileCenter(unit.x, unit.y);
  S.floaters.push({ x: cx, y: cy - 34, text, color, big, t: 0 });
}

// ---- animation queue -------------------------------------------------------
// Steps are objects with update(dt) -> true when finished. The queue runs one
// step at a time; input is locked (mode anim/enemy) while it drains.

function enqueue(step) { S.queue.push(step); }
function waitStep(sec) {
  let t = 0;
  return { update(dt) { t += dt; return t >= sec; } };
}
function callStep(fn) {
  return { update() { fn(); return true; } };
}

function moveStep(unit, path) {
  let seg = 0;
  let t = 0;
  const speed = 6.5; // tiles per second
  return {
    update(dt) {
      if (path.length < 2) { unit.px = unit.x; unit.py = unit.y; return true; }
      t += dt * speed;
      while (t >= 1 && seg < path.length - 2) { t -= 1; seg += 1; }
      const a = path[seg];
      const b = path[Math.min(seg + 1, path.length - 1)];
      const f = Math.min(1, t);
      unit.px = a.x + (b.x - a.x) * f;
      unit.py = a.y + (b.y - a.y) * f;
      if (seg >= path.length - 2 && t >= 1) {
        unit.px = unit.x; unit.py = unit.y;
        return true;
      }
      return false;
    },
  };
}

function blowStep(blow) {
  const { from, to } = blow;
  const ranged = dist(from, to) > 1 || from.cls === 'archer' || from.cls === 'bowman';
  const magic = from.magic;
  let t = 0;
  let launched = false;
  let impacted = false;
  const dur = ranged ? 0.62 : 0.46;
  const impactAt = ranged ? 0.52 : 0.24;
  return {
    update(dt) {
      t += dt;
      if (!launched) {
        launched = true;
        if (ranged) {
          const a = tileCenter(from.x, from.y);
          const b = tileCenter(to.x, to.y);
          S.projectiles.push({
            x0: a.cx + 10, y0: a.cy - 18, x1: b.cx, y1: b.cy - 8,
            t: 0, arc: magic ? 46 : 30,
            kind: magic ? (from.cls === 'hexer' ? 'gloam' : 'fire') : 'arrow',
            dur: impactAt,
          });
          if (magic) sfx.fire(); else sfx.arrow();
        } else {
          sfx.sword();
        }
      }
      if (!ranged) {
        // Lunge toward the target and back.
        const f = Math.sin(Math.min(1, t / dur) * Math.PI);
        from.lungeX = Math.sign(to.x - from.x) * 20 * f;
        from.lungeY = Math.sign(to.y - from.y) * 14 * f;
      }
      if (!impacted && t >= impactAt) {
        impacted = true;
        to.hp = Math.max(0, to.hp - blow.dmg);
        if (blow.hit) {
          to.flash = 1;
          floater(to, blow.crit ? `${blow.dmg}!` : String(blow.dmg),
            blow.crit ? '#ffb03d' : '#ffe9e0', blow.crit);
          if (blow.crit) sfx.crit(); else sfx.hurt();
          if (to.hp === 0) {
            to.alive = false;
            sfx.death();
            floater(to, 'FALLEN', '#ff7a5c', true);
            if (to.side === 'enemy') S.battle.kills += 1;
            else S.battle.losses += 1;
            log(`${to.name} has fallen.`);
          }
        } else {
          floater(to, 'MISS', '#bcd6e8');
          sfx.miss();
        }
      }
      if (t >= dur) {
        from.lungeX = 0; from.lungeY = 0;
        return true;
      }
      return false;
    },
  };
}

// Resolve an exchange in the engine, then rewind HP so the animation can apply
// each blow at its impact moment. Experience and the end check run afterwards.
function queueCombat(attacker, defender, after) {
  const hpBefore = new Map(S.battle.units.map((u) => [u.id, u.hp]));
  const blows = resolveCombat(S.battle, attacker, defender);
  for (const u of S.battle.units) {
    u.hp = hpBefore.get(u.id);
    u.alive = u.hp > 0;
  }
  log(`${attacker.name} ${attacker.magic ? 'casts at' : 'attacks'} ${defender.name}.`);
  for (const blow of blows) {
    enqueue(blowStep(blow));
    enqueue(waitStep(0.16));
  }
  enqueue(callStep(() => {
    const dealt = blows.filter((b) => b.from === attacker).reduce((s, b) => s + b.dmg, 0);
    if (attacker.side === 'player') {
      const exp = !defender.alive ? 46 : dealt > 0 ? 22 : 8;
      const gains = gainExp(S.battle, attacker, exp);
      floater(attacker, `+${exp} EXP`, '#7ac7e0');
      if (gains) {
        sfx.levelUp();
        const parts = Object.entries(gains).map(([k, v]) => `${k}+${v}`).join(' ');
        banner(`${attacker.name} — LEVEL ${attacker.level}!`, parts || 'Stronger than before', '#7ac7e0');
        log(`${attacker.name} reaches level ${attacker.level} (${parts}).`);
      }
    }
    if (defender.side === 'player' && !attacker.alive) { /* counter-kill already logged */ }
    after();
  }));
}

function queueHeal(cleric, ally, after) {
  enqueue(callStep(() => {
    sfx.heal();
    const amount = Math.min(cleric.healPower, ally.maxHp - ally.hp);
    ally.hp += amount;
    S.battle.heals += 1;
    const { cx, cy } = tileCenter(ally.x, ally.y);
    for (let i = 0; i < 10; i++) {
      S.sparkles.push({ x: cx + (i - 5) * 5, y: cy + 14, t: -i * 0.07, seed: i * 1.7 });
    }
    floater(ally, `+${amount}`, '#8fe3a0', true);
    log(`${cleric.name} mends ${ally.name} for ${amount} HP.`);
    const gains = gainExp(S.battle, cleric, 26);
    if (gains) {
      sfx.levelUp();
      banner(`${cleric.name} — LEVEL ${cleric.level}!`,
        Object.entries(gains).map(([k, v]) => `${k}+${v}`).join(' '), '#7ac7e0');
    }
  }));
  enqueue(waitStep(0.75));
  enqueue(callStep(after));
}

// ---- turn flow -------------------------------------------------------------

function checkBattleEnd() {
  const end = checkEnd(S.battle);
  if (!end) return false;
  S.battle.phase = end;
  S.screen = end;
  S.mode = 'idle';
  S.selected = null;
  if (end === 'won') {
    S.rank = battleRank(S.battle);
    sfx.victory();
    announce('Victory. The Ashen Vale is free.');
  } else {
    sfx.defeat();
    announce('Defeat.');
  }
  return true;
}

function finishPlayerAction(unit) {
  unit.acted = true;
  S.selected = null;
  S.forecastTarget = null;
  S.mode = 'idle';
  if (checkBattleEnd()) return;
  const remaining = living(S.battle, 'player').filter((u) => !u.acted);
  if (!remaining.length) {
    log('The company has done all it can this turn.');
    enqueue(waitStep(0.55));
    enqueue(callStep(() => { if (S.screen === 'battle') startEnemyPhase(); }));
    S.mode = 'anim';
  } else {
    announce(`${remaining.length} unit${remaining.length === 1 ? '' : 's'} still to act.`);
  }
}

function startEnemyPhase() {
  S.battle.phase = 'enemy';
  S.mode = 'enemy';
  S.selected = null;
  banner('ENEMY PHASE', 'The Ashen raiders move', '#c8433a');
  sfx.enemyPhase();
  log(`Turn ${S.battle.turn} — raider phase.`);
  beginPhase(S.battle, 'enemy');
  enqueue(waitStep(1.0));
  for (const unit of living(S.battle, 'enemy')) {
    enqueue(callStep(() => planAndQueueEnemy(unit)));
    enqueue(waitStep(0.12));
  }
  enqueue(callStep(() => {
    if (checkBattleEnd()) return;
    S.battle.turn += 1;
    if (checkBattleEnd()) return;
    S.battle.phase = 'player';
    S.mode = 'idle';
    beginPhase(S.battle, 'player');
    banner(`TURN ${S.battle.turn}`, 'Ember Banner — your move', '#2fa8c4');
    sfx.phase();
    log(`Turn ${S.battle.turn} — your move.`);
    announce(`Turn ${S.battle.turn}. Your move.`);
    const first = living(S.battle, 'player')[0];
    if (first) S.cursor = { x: first.x, y: first.y };
  }));
}

// Plan one raider's move at execution time (the board has changed since the
// phase began), then splice its move + blow steps into the front of the queue.
function planAndQueueEnemy(unit) {
  if (!unit.alive || S.screen !== 'battle') return;
  const plan = planEnemyMove(S.battle, unit);
  const steps = [];
  if (plan.x !== unit.x || plan.y !== unit.y) {
    unit.x = plan.x; unit.y = plan.y;
    steps.push(moveStep(unit, plan.path));
    steps.push(callStep(() => sfx.move()));
  }
  if (plan.target && plan.target.alive) {
    // queueCombat appends to the queue end; capture its steps by swapping queues.
    const saved = S.queue;
    S.queue = [];
    queueCombat(unit, plan.target, () => { unit.acted = true; });
    steps.push(...S.queue);
    S.queue = saved;
  } else {
    steps.push(callStep(() => { unit.acted = true; }));
  }
  S.queue.unshift(...steps);
}

function endTurn() {
  if (S.battle.phase !== 'player' || (S.mode !== 'idle' && S.mode !== 'selected')) return;
  S.selected = null;
  startEnemyPhase();
}

// ---- selection and orders ----------------------------------------------------

function selectUnit(unit) {
  S.selected = unit;
  S.origin = { x: unit.x, y: unit.y };
  S.moveRange = movementRange(S.battle, unit);
  S.threat = threatTiles(S.battle, unit);
  S.mode = 'selected';
  S.cursor = { x: unit.x, y: unit.y };
  S.forecastTarget = null;
  sfx.select();
  announce(`${unit.name}, ${unit.label}. Blue tiles are movement, red are attack range.`);
}

function deselect() {
  S.selected = null;
  S.mode = 'idle';
  S.pathPreview = null;
  S.forecastTarget = null;
}

function openMenu(unit) {
  const targets = targetsFrom(S.battle, unit);
  S.menuItems = [];
  if (unit.healPower) {
    if (targets.length) S.menuItems.push({ id: 'heal', label: '✚ Heal', hint: '(H)' });
  } else if (targets.length) {
    S.menuItems.push({ id: 'attack', label: '⚔ Attack', hint: '(A)' });
  }
  S.menuItems.push({ id: 'wait', label: '◷ Wait', hint: '(W)' });
  if (S.origin && (S.origin.x !== unit.x || S.origin.y !== unit.y)) {
    S.menuItems.push({ id: 'back', label: '↩ Undo move', hint: '(Esc)' });
  }
  S.mode = 'menu';
}

function chooseMenu(id) {
  const unit = S.selected;
  if (!unit) return;
  if (id === 'attack' || id === 'heal') {
    S.targets = targetsFrom(S.battle, unit);
    S.forecastTarget = S.targets[0] || null;
    S.mode = 'target';
    if (S.forecastTarget) S.cursor = { x: S.forecastTarget.x, y: S.forecastTarget.y };
    sfx.select();
  } else if (id === 'wait') {
    log(`${unit.name} waits.`);
    sfx.cancel();
    finishPlayerAction(unit);
  } else if (id === 'back') {
    unit.x = S.origin.x; unit.y = S.origin.y;
    unit.px = unit.x; unit.py = unit.y;
    selectUnit(unit);
  }
}

function confirmTarget(target) {
  const unit = S.selected;
  if (!unit || !target) return;
  S.mode = 'anim';
  S.forecastTarget = null;
  if (unit.healPower) queueHeal(unit, target, () => finishPlayerAction(unit));
  else queueCombat(unit, target, () => finishPlayerAction(unit));
}

function clickTile(x, y) {
  if (S.screen !== 'battle') return;
  S.cursor = { x, y };
  const clicked = unitAt(S.battle, x, y);
  if (S.mode === 'idle') {
    if (clicked && clicked.side === 'player' && !clicked.acted) selectUnit(clicked);
    return;
  }
  if (S.mode === 'selected') {
    const unit = S.selected;
    if (clicked === unit) { openMenu(unit); return; }
    if (clicked && clicked.side === 'player' && !clicked.acted) { selectUnit(clicked); return; }
    if (S.moveRange.has(key(x, y))) {
      const path = pathTo(S.moveRange, x, y);
      unit.x = x; unit.y = y;
      S.mode = 'anim';
      sfx.move();
      enqueue(moveStep(unit, path));
      enqueue(callStep(() => {
        // Refresh ranges from the new tile for the menu/target display.
        S.moveRange = movementRange(S.battle, unit);
        S.threat = threatTiles(S.battle, unit);
        openMenu(unit);
      }));
    } else {
      deselect();
      sfx.cancel();
    }
    return;
  }
  if (S.mode === 'target') {
    if (clicked && S.targets.includes(clicked)) confirmTarget(clicked);
    return;
  }
  // menu mode: map clicks do nothing; buttons and keys drive it.
}

// ---- input -------------------------------------------------------------------

let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / W, canvas.height / H);
  view = { scale, ox: (canvas.width - W * scale) / 2, oy: (canvas.height - H * scale) / 2 };
}
window.addEventListener('resize', resize);
resize();

function toGame(ev) {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const py = (ev.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}
function tileAtPoint(p) {
  const x = Math.floor((p.x - MAP_X) / TILE);
  const y = Math.floor((p.y - MAP_Y) / TILE);
  return x >= 0 && y >= 0 && x < 14 && y < 10 ? { x, y } : null;
}

canvas.addEventListener('mousemove', (ev) => {
  const p = toGame(ev);
  S.hoverButton = null;
  for (const b of S.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) S.hoverButton = b.id;
  }
  const tile = tileAtPoint(p);
  if (!tile || S.screen !== 'battle') { S.hoverUnit = null; S.hoverThreat = null; return; }
  if (S.mode === 'idle' || S.mode === 'selected') S.cursor = tile;
  S.hoverUnit = unitAt(S.battle, tile.x, tile.y);
  S.hoverThreat = S.hoverUnit && S.hoverUnit.side === 'enemy' && S.mode === 'idle'
    ? threatTiles(S.battle, S.hoverUnit) : null;
  if (S.mode === 'selected' && S.moveRange.has(key(tile.x, tile.y))) {
    S.pathPreview = pathTo(S.moveRange, tile.x, tile.y);
  } else S.pathPreview = null;
  if (S.mode === 'target' && S.hoverUnit && S.targets.includes(S.hoverUnit)) {
    S.forecastTarget = S.hoverUnit;
    S.cursor = tile;
  }
});

function startBattle() {
  S.screen = 'battle';
  banner('TURN 1', 'Ember Banner — your move', '#2fa8c4');
  sfx.phase();
  announce('Turn 1. Select a unit to see its movement and attack ranges.');
}

function restart() {
  const fresh = newBattle(makeRng(seed));
  S.battle = fresh;
  S.queue = [];
  S.floaters = [];
  S.projectiles = [];
  S.sparkles = [];
  S.selected = null;
  S.mode = 'idle';
  S.cursor = { x: 2, y: 8 };
  startBattle();
}

canvas.addEventListener('click', (ev) => {
  ensureAudio();
  if (shot) return;
  const p = toGame(ev);
  if (S.screen === 'title') { startBattle(); return; }
  if (S.screen === 'help') { S.screen = S.helpReturn; return; }
  if (S.screen === 'won' || S.screen === 'lost') { restart(); return; }
  for (const b of S.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.id === 'end-turn') endTurn();
      else if (b.id === 'help') { S.helpReturn = 'battle'; S.screen = 'help'; }
      else if (b.id.startsWith('menu:')) chooseMenu(b.id.slice(5));
      return;
    }
  }
  const tile = tileAtPoint(p);
  if (tile) clickTile(tile.x, tile.y);
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
  ensureAudio();
  if (shot) return;
  if (k === 'm') { S.muted = toggleMute(); return; }
  if (S.screen === 'title') {
    if (k === 'enter' || k === ' ') startBattle();
    return;
  }
  if (S.screen === 'help') {
    if (k === 'h' || k === 'escape' || k === 'enter') S.screen = S.helpReturn;
    return;
  }
  if (S.screen === 'won' || S.screen === 'lost') {
    if (k === 'r' || k === 'enter') restart();
    return;
  }
  if (k === 'h') { S.helpReturn = 'battle'; S.screen = 'help'; return; }
  if (S.mode === 'anim' || S.mode === 'enemy') return;

  const dirs = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  // In the action menu, A/H/W are commands, not cursor keys.
  if (S.mode === 'menu') {
    if (k === 'a' && S.menuItems.some((i) => i.id === 'attack')) return chooseMenu('attack');
    if (k === 'h' && S.menuItems.some((i) => i.id === 'heal')) return chooseMenu('heal');
    if (k === 'w') return chooseMenu('wait');
    if (k === 'escape') return chooseMenu(S.menuItems.some((i) => i.id === 'back') ? 'back' : 'wait');
    if (k === 'enter') return chooseMenu(S.menuItems[0].id);
    return;
  }
  if (dirs[k]) {
    if (S.mode === 'target') {
      // Cycle targets with left/right or up/down.
      const idx = S.targets.indexOf(S.forecastTarget);
      const step = dirs[k][0] + dirs[k][1] > 0 ? 1 : -1;
      S.forecastTarget = S.targets[(idx + step + S.targets.length) % S.targets.length];
      S.cursor = { x: S.forecastTarget.x, y: S.forecastTarget.y };
      sfx.select();
      return;
    }
    S.cursor = {
      x: Math.max(0, Math.min(13, S.cursor.x + dirs[k][0])),
      y: Math.max(0, Math.min(9, S.cursor.y + dirs[k][1])),
    };
    S.hoverUnit = unitAt(S.battle, S.cursor.x, S.cursor.y);
    if (S.mode === 'selected' && S.moveRange.has(key(S.cursor.x, S.cursor.y))) {
      S.pathPreview = pathTo(S.moveRange, S.cursor.x, S.cursor.y);
    } else S.pathPreview = null;
    return;
  }
  if (k === 'enter' || k === ' ') {
    if (S.mode === 'target') confirmTarget(S.forecastTarget);
    else clickTile(S.cursor.x, S.cursor.y);
    return;
  }
  if (k === 'escape') {
    if (S.mode === 'target') openMenu(S.selected);
    else if (S.mode === 'selected') { deselect(); sfx.cancel(); }
    return;
  }
  if (k === 'e') { endTurn(); return; }
  if (k === 'tab') {
    ev.preventDefault();
    const ready = living(S.battle, 'player').filter((u) => !u.acted);
    if (!ready.length) return;
    const idx = ready.indexOf(S.selected);
    selectUnit(ready[(idx + 1) % ready.length]);
  }
});

// ---- screenshot staging ------------------------------------------------------
// ?shot=title|battle|enemy|victory arranges a fixed, deterministic pose of the
// real game (same renderer, same rules objects) and freezes the clock, so the
// screenshots in screenshots/ are reproducible renders, never composites.

function place(name, x, y, hp, acted = false) {
  const u = S.battle.units.find((v) => v.name === name);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== undefined) u.hp = hp;
  u.acted = acted;
  return u;
}

function stageShot(name) {
  S.now = 2.4;
  if (name === 'title') {
    S.screen = 'title';
    return;
  }
  S.screen = 'battle';
  if (name === 'battle') {
    S.battle.turn = 4;
    S.battle.log = [
      'Turn 4 — your move.',
      'Wren shoots Moss for 7.',
      'Odile burns Fen — 10 damage!',
      'Bram rides to the east bank.',
    ];
    place('Sera', 5, 5, 24, true);
    const bram = place('Bram', 6, 4, 21);
    place('Wren', 3, 6, 24, true);
    place('Odile', 6, 6, 18);
    place('Miren', 3, 7, 23);
    place('Tova', 7, 2, 25);
    place('Fen', 6, 1, 9);
    const garrick = place('Garrick', 7, 4, 15);
    place('Moss', 7, 6, 11);
    place('Sable', 9, 3, 23);
    bram.level = 3; bram.exp = 62; bram.atk += 2; bram.spd += 1;
    selectUnit(bram);
    S.targets = targetsFrom(S.battle, bram);
    S.forecastTarget = garrick;
    S.mode = 'target';
    S.cursor = { x: garrick.x, y: garrick.y };
    S.hoverUnit = garrick;
  } else if (name === 'enemy') {
    S.battle.turn = 5;
    S.battle.phase = 'enemy';
    S.mode = 'enemy';
    S.battle.log = [
      'Turn 5 — raider phase.',
      'Garrick falls to Bram\'s lance!',
      'Ilsa raises the gloam tome…',
    ];
    place('Sera', 7, 5, 13);
    place('Bram', 8, 5, 9);
    place('Wren', 5, 5, 19);
    place('Odile', 6, 7, 22);
    place('Miren', 5, 7, 23);
    place('Tova', 9, 2, 17);
    const garrick = place('Garrick', 8, 4, 0);
    garrick.alive = false;
    S.battle.kills = 2;
    place('Fen', 6, 2, 9);
    const ilsa = place('Ilsa', 10, 4, 21);
    place('Moss', 7, 7, 11);
    place('Sable', 9, 3, 23);
    place('Hollis', 10, 2, 29);
    banner('ENEMY PHASE', 'The Ashen raiders move', '#c8433a');
    S.banner.at = S.now - 0.55;
    // Gloam bolt mid-flight from Ilsa toward Sera, plus the last hit's number.
    const a = tileCenter(ilsa.x, ilsa.y);
    const sera = S.battle.units.find((u) => u.name === 'Sera');
    const b = tileCenter(sera.x, sera.y);
    S.projectiles.push({
      x0: a.cx - 8, y0: a.cy - 20, x1: b.cx, y1: b.cy - 8,
      t: 0.58, arc: 52, kind: 'gloam', dur: 1,
    });
    S.floaters.push({ x: b.cx - 14, y: b.cy - 44, text: 'MISS', color: '#bcd6e8', big: false, t: 0.18 });
    const bram = S.battle.units.find((u) => u.name === 'Bram');
    const bc = tileCenter(bram.x, bram.y);
    S.floaters.push({ x: bc.cx + 20, y: bc.cy - 40, text: '8', color: '#ffe9e0', big: false, t: 0.5 });
    S.hoverUnit = ilsa;
  } else if (name === 'victory') {
    S.battle.turn = 8;
    S.battle.kills = 9;
    S.battle.damageDealt = 214;
    S.battle.heals = 2;
    S.rank = 'S';
    for (const u of living(S.battle, 'enemy')) { u.hp = 0; u.alive = false; }
    place('Sera', 10, 8, 19);
    place('Bram', 11, 8, 14);
    place('Wren', 9, 8, 24);
    place('Odile', 10, 9, 16);
    place('Miren', 9, 9, 23);
    place('Tova', 12, 7, 21);
    S.battle.log = [
      'Vex, the Ashen Warden, has fallen.',
      'The fort is ours. The vale is free.',
    ];
    S.screen = 'won';
    S.battle.phase = 'won';
  }
}

if (shot) stageShot(shot);

// ---- main loop -----------------------------------------------------------------

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    S.now += dt;
    if (S.queue.length) {
      // Shift before updating: a step may splice new steps into the front of
      // the queue (the enemy planner does), and those must run next, not be
      // mistaken for the step that just finished.
      const step = S.queue.shift();
      if (!step.update(dt)) S.queue.unshift(step);
    }
    for (const p of S.projectiles) p.t += dt / (p.dur || 0.5);
    S.projectiles = S.projectiles.filter((p) => p.t < 1.02);
    for (const f of S.floaters) f.t += dt * 0.85;
    S.floaters = S.floaters.filter((f) => f.t < 1.15);
    for (const s of S.sparkles) s.t += dt * 0.9;
    S.sparkles = S.sparkles.filter((s) => s.t < 1);
    for (const u of S.battle.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3.2);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#100c07';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.scale, view.scale);
  render(ctx, S, S.now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
