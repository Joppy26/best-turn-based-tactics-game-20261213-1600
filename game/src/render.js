// Ember Banner — rendering. Draws the whole 1280x720 frame on one canvas: top bar
// (title, turn, phase order), the Ashen Vale map with range overlays and units, and
// the right-hand command panel (objective, unit card, damage forecast, action menu,
// battle log). Title, help, victory and defeat are overlays over the live map.
// Button rectangles are published on the state object for the input layer.

import { COLS, ROWS, TURN_LIMIT, OBJECTIVE, DEFEAT_RULE, CLASSES } from './data.js';
import { terrainAt, forecast, living, key } from './engine.js';
import { TILE, MAP_W, MAP_H, drawTerrain, drawUnit, drawUnitTag } from './art.js';

export const W = 1280;
export const H = 720;
export const MAP_X = 16;
export const MAP_Y = 72;
export const PANEL_X = 928;
export const PANEL_W = W - PANEL_X - 16;

const INK = '#f4ecd8';
const DIM = '#c9bda0';
const GOLD = '#e8b84b';
const PANEL_BG = '#241c14';
const PANEL_EDGE = '#5a4630';

export const tileCenter = (x, y) => ({ cx: MAP_X + x * TILE + TILE / 2, cy: MAP_Y + y * TILE + TILE / 2 });

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = PANEL_BG) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, x + 3, y + 4, w, h, 10); ctx.fill();
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,184,75,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x + 4, y + 4, w - 8, h - 8, 7); ctx.stroke();
}

function text(ctx, str, x, y, size = 15, color = INK, align = 'left', weight = 400, font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH = size + 5, weight = 400) {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, cy, size, color, 'left', weight);
      line = word; cy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, size, color, 'left', weight);
  return cy + lineH;
}

function hpBar(ctx, x, y, w, unit, h = 12) {
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = '#171310';
  rr(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#e8b84b' : '#e05a4b';
  if (frac > 0) { rr(ctx, x + 1.5, y + 1.5, Math.max(h - 3, (w - 3) * frac), h - 3, (h - 3) / 2); ctx.fill(); }
  text(ctx, `${unit.hp} / ${unit.maxHp}`, x + w / 2, y + h / 2 + 0.5, 11, '#fff8e8', 'center', 700);
}

function drawTopBar(ctx, S) {
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#332619');
  grad.addColorStop(1, '#20180f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 63, W, 1.6);
  // Ember sigil: a flame in a ring.
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(34, 32, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ff8a3d';
  ctx.beginPath();
  ctx.moveTo(34, 18);
  ctx.quadraticCurveTo(44, 30, 40, 40);
  ctx.quadraticCurveTo(37, 46, 34, 46);
  ctx.quadraticCurveTo(28, 46, 27, 38);
  ctx.quadraticCurveTo(26, 30, 34, 18);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.moveTo(34, 30);
  ctx.quadraticCurveTo(39, 37, 36, 43);
  ctx.quadraticCurveTo(31, 43, 30, 37);
  ctx.quadraticCurveTo(30, 33, 34, 30);
  ctx.fill();
  text(ctx, 'EMBER BANNER', 62, 25, 24, INK, 'left', 700);
  text(ctx, 'Tactics of the Ashen Vale', 63, 47, 13.5, DIM, 'left', 400);

  const b = S.battle;
  // Turn + phase order: the two chips light up in sequence each round.
  const cx = 640;
  panel(ctx, cx - 228, 8, 456, 48, '#2b2013');
  text(ctx, `TURN ${Math.min(b.turn, TURN_LIMIT)} / ${TURN_LIMIT}`, cx - 208, 32, 17, GOLD, 'left', 700);
  const phases = [
    { id: 'player', label: '▶ EMBER BANNER', color: '#2fa8c4' },
    { id: 'enemy', label: '▶ ASHEN RAIDERS', color: '#c8433a' },
  ];
  phases.forEach((p, i) => {
    const x = cx - 66 + i * 142;
    const active = b.phase === p.id;
    ctx.fillStyle = active ? p.color : 'rgba(255,255,255,0.07)';
    rr(ctx, x, 16, 136, 32, 8); ctx.fill();
    text(ctx, p.label, x + 68, 32.5, 13, active ? '#ffffff' : DIM, 'center', 700);
  });
  const foes = living(b, 'enemy').length;
  const mine = living(b, 'player').length;
  text(ctx, `Company ${mine}   ·   Raiders ${foes}`, W - 24, 25, 16, INK, 'right', 700);
  text(ctx, `seed ${S.seed}${S.muted ? '   ·   muted (M)' : ''}`, W - 24, 47, 12.5, DIM, 'right');
}

function drawRanges(ctx, S, time) {
  const pulse = 0.5 + Math.sin(time * 4) * 0.14;
  const paint = (tiles, fill, stroke) => {
    for (const t of tiles) {
      const x = MAP_X + t.x * TILE, y = MAP_Y + t.y * TILE;
      ctx.fillStyle = fill;
      ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 1.5, y + 1.5, TILE - 3, TILE - 3);
    }
  };
  // Enemy threat preview while hovering a raider.
  if (S.hoverThreat && S.mode === 'idle') {
    paint(S.hoverThreat, 'rgba(200,60,45,0.30)', 'rgba(255,110,90,0.75)');
  }
  if (S.selected && (S.mode === 'selected' || S.mode === 'menu' || S.mode === 'target')) {
    const moveTiles = [...S.moveRange.keys()].map((k) => {
      const [x, y] = k.split(',').map(Number);
      return { x, y };
    });
    const moveSet = new Set(S.moveRange.keys());
    const atkTiles = (S.threat || []).filter((t) => !moveSet.has(key(t.x, t.y)));
    paint(atkTiles, `rgba(214,64,48,${0.30 + pulse * 0.12})`, 'rgba(255,120,95,0.8)');
    paint(moveTiles, `rgba(52,130,220,${0.34 + pulse * 0.12})`, 'rgba(140,200,255,0.9)');
    // Path preview to the hovered destination.
    if (S.pathPreview && S.pathPreview.length > 1) {
      ctx.strokeStyle = 'rgba(255,240,200,0.95)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.setLineDash([2, 9]);
      ctx.beginPath();
      S.pathPreview.forEach((p, i) => {
        const { cx, cy } = tileCenter(p.x, p.y);
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Target markers.
  if (S.mode === 'target') {
    for (const t of S.targets) {
      const { cx, cy } = tileCenter(t.x, t.y);
      const r = 26 + Math.sin(time * 6) * 3;
      ctx.strokeStyle = t.side === 'enemy' ? '#ff5a3d' : '#58c96b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - r - 12); ctx.lineTo(cx + 7, cy - r - 12); ctx.lineTo(cx, cy - r - 2);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawCursor(ctx, S, time) {
  if (S.screen !== 'battle' || S.mode === 'anim' || S.mode === 'enemy') return;
  const { x, y } = S.cursor;
  const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
  const inset = 3 + Math.sin(time * 5) * 1.6;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  const L = 15;
  const corners = [
    [px + inset, py + inset, 1, 1], [px + TILE - inset, py + inset, -1, 1],
    [px + inset, py + TILE - inset, 1, -1], [px + TILE - inset, py + TILE - inset, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * L, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * L);
    ctx.stroke();
  }
}

function drawProjectiles(ctx, S) {
  for (const p of S.projectiles) {
    const t = p.t;
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * p.arc;
    if (p.kind === 'arrow') {
      const ang = Math.atan2(p.y1 - p.y0 - Math.cos(t * Math.PI) * p.arc * Math.PI, p.x1 - p.x0);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#5d4126'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#e8e2d0';
      ctx.beginPath(); ctx.moveTo(9, -3.4); ctx.lineTo(16, 0); ctx.lineTo(9, 3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c8433a';
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-16, -4); ctx.lineTo(-14, 0); ctx.lineTo(-16, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      // Fireball / gloam bolt: layered glowing spheres with a trail.
      const cols = p.kind === 'gloam' ? ['#c9a7ff', '#9a6ae0', 'rgba(120,70,220,0)'] : ['#fff3c4', '#ff8a3d', 'rgba(255,90,40,0)'];
      for (let i = 4; i >= 0; i--) {
        const tt = Math.max(0, t - i * 0.045);
        const tx = p.x0 + (p.x1 - p.x0) * tt;
        const ty = p.y0 + (p.y1 - p.y0) * tt - Math.sin(tt * Math.PI) * p.arc;
        const r = 13 - i * 2.2;
        const grad = ctx.createRadialGradient(tx, ty, 1, tx, ty, r);
        grad.addColorStop(0, cols[0]);
        grad.addColorStop(0.5, cols[1]);
        grad.addColorStop(1, cols[2]);
        ctx.fillStyle = grad;
        ctx.globalAlpha = 1 - i * 0.16;
        ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  // Heal sparkles rising over the mended ally.
  for (const s of S.sparkles) {
    ctx.fillStyle = `rgba(255,222,130,${Math.max(0, 1 - s.t)})`;
    const x = s.x + Math.sin(s.t * 9 + s.seed) * 9;
    const y = s.y - s.t * 52;
    ctx.beginPath();
    ctx.moveTo(x, y - 6); ctx.lineTo(x + 2.4, y - 2.4); ctx.lineTo(x + 6, y); ctx.lineTo(x + 2.4, y + 2.4);
    ctx.lineTo(x, y + 6); ctx.lineTo(x - 2.4, y + 2.4); ctx.lineTo(x - 6, y); ctx.lineTo(x - 2.4, y - 2.4);
    ctx.closePath(); ctx.fill();
  }
}

function drawFloaters(ctx, S) {
  for (const f of S.floaters) {
    const a = Math.max(0, 1 - f.t * f.t);
    ctx.globalAlpha = a;
    const size = f.big ? 34 : 24;
    ctx.font = `700 ${size}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,12,6,0.85)';
    const y = f.y - f.t * 46;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;
}

function statCell(ctx, x, y, label, value) {
  text(ctx, label, x, y, 11, DIM, 'left', 700);
  text(ctx, String(value), x + 40, y, 15, INK, 'left', 700);
}

function drawUnitCard(ctx, S, unit, x, y, w) {
  const h = 196;
  panel(ctx, x, y, w, h, unit.side === 'player' ? '#1d2b2e' : '#2e1d18');
  // Portrait plinth.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  rr(ctx, x + 12, y + 12, 84, 96, 8); ctx.fill();
  ctx.save();
  rr(ctx, x + 12, y + 12, 84, 96, 8); ctx.clip();
  const grad = ctx.createLinearGradient(x, y, x, y + 110);
  grad.addColorStop(0, unit.side === 'player' ? '#3d6b74' : '#6e3a2c');
  grad.addColorStop(1, '#241c14');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 12, y + 12, 84, 96);
  drawUnit(ctx, unit, x + 54, y + 66, { scale: 1.45, still: true });
  ctx.restore();
  const tx = x + 108;
  text(ctx, unit.name + (unit.boss ? ' ★' : ''), tx, y + 26, 23, INK, 'left', 700);
  text(ctx, `${unit.label} · Lv ${unit.level}${unit.lord ? ' · LEADER' : ''}`, tx, y + 49, 13.5, GOLD, 'left', 700);
  text(ctx, unit.weapon, tx, y + 69, 13.5, DIM);
  hpBar(ctx, tx, y + 82, w - 124, unit, 15);
  if (unit.side === 'player') {
    ctx.fillStyle = '#171310';
    rr(ctx, tx, y + 102, w - 124, 7, 3.5); ctx.fill();
    ctx.fillStyle = '#7ac7e0';
    if (unit.exp > 0) { rr(ctx, tx + 1, y + 103, Math.max(5, (w - 126) * unit.exp / 100), 5, 2.5); ctx.fill(); }
    text(ctx, `EXP ${unit.exp}`, tx + (w - 124) + 6, y + 105.5, 10.5, DIM);
  }
  const sy = y + 128;
  const cols = [x + 16, x + 118, x + 220];
  statCell(ctx, cols[0], sy, 'ATK', unit.healPower ? `+${unit.healPower}` : unit.atk);
  statCell(ctx, cols[1], sy, 'DEF', unit.def);
  statCell(ctx, cols[2], sy, 'RES', unit.res);
  statCell(ctx, cols[0], sy + 24, 'SPD', unit.spd);
  statCell(ctx, cols[1], sy + 24, 'SKL', unit.skl);
  statCell(ctx, cols[2], sy + 24, 'MOV', unit.move);
  const t = terrainAt(unit.x, unit.y);
  const cover = unit.fly ? 'airborne' : `DEF +${t.def} · AVO +${t.avoid}${t.heal ? ` · heal ${t.heal}` : ''}`;
  text(ctx, `Range ${unit.range[0]}${unit.range[1] > unit.range[0] ? '–' + unit.range[1] : ''} · ${t.name} (${cover})`,
    x + 16, y + h - 16, 13, DIM);
  return h;
}

function drawForecast(ctx, S, x, y, w) {
  const atk = S.selected;
  const def = S.forecastTarget;
  if (!atk || !def) return 0;
  const h = 118;
  panel(ctx, x, y, w, h, '#2b2013');
  text(ctx, 'FORECAST', x + 16, y + 20, 13, GOLD, 'left', 700);
  if (atk.healPower) {
    text(ctx, `${atk.name} mends ${def.name}`, x + 16, y + 48, 17, INK, 'left', 700);
    text(ctx, `Restores ${Math.min(atk.healPower, def.maxHp - def.hp)} HP  (${def.hp} → ${Math.min(def.maxHp, def.hp + atk.healPower)})`,
      x + 16, y + 76, 15, '#8fe3a0');
    text(ctx, 'Click the ally to confirm · Esc to step back', x + 16, y + 100, 12.5, DIM);
    return h;
  }
  const f = forecast(atk, def);
  const row = (yy, who, s, hpNow, hpAfter) => {
    text(ctx, who, x + 16, yy, 15, INK, 'left', 700);
    text(ctx, `${s.dmg}${s.strikes > 1 ? ' ×2' : ''} dmg`, x + 110, yy, 15, '#ffb03d', 'left', 700);
    text(ctx, `${s.hit}% hit`, x + 168, yy, 13.5, DIM);
    text(ctx, `${s.crit}% crit`, x + 224, yy, 13.5, DIM);
    text(ctx, `${hpNow} → ${hpAfter}`, x + w - 14, yy, 14.5, hpAfter === 0 ? '#ff7a5c' : INK, 'right', 700);
  };
  const defAfter = Math.max(0, def.hp - f.atk.dmg * f.atk.strikes);
  row(y + 48, `${atk.name} ▸`, f.atk, def.hp, defAfter);
  if (f.counter && defAfter > 0) {
    const atkAfter = Math.max(0, atk.hp - f.counter.dmg * f.counter.strikes);
    row(y + 76, `${def.name} ↩`, f.counter, atk.hp, atkAfter);
  } else {
    text(ctx, defAfter === 0 ? 'A killing blow — no counter.' : 'No counterattack in range.',
      x + 16, y + 76, 14, '#8fe3a0');
  }
  text(ctx, 'Click the target to strike · Esc to step back', x + 16, y + 102, 12.5, DIM);
  return h;
}

function button(ctx, S, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const hover = S.hoverButton === id && enabled;
  ctx.fillStyle = !enabled ? 'rgba(255,255,255,0.05)' : hover ? (opts.color || '#8c6420') : (opts.color || '#5a4630');
  rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = enabled ? GOLD : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.4;
  rr(ctx, x, y, w, h, 9); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 0.5, opts.size || 16, enabled ? '#fff6e0' : DIM, 'center', 700);
  if (enabled) S.buttons.push({ id, x, y, w, h });
}

function drawPanel(ctx, S, time) {
  const x = PANEL_X, w = PANEL_W;
  let y = MAP_Y;
  // Objective.
  panel(ctx, x, y, w, 74);
  text(ctx, '⚔ OBJECTIVE', x + 16, y + 19, 13, GOLD, 'left', 700);
  wrap(ctx, OBJECTIVE, x + 16, y + 40, w - 32, 14.5, INK, 18, 700);
  text(ctx, `Defeat: ${DEFEAT_RULE}`, x + w - 16, y + 19, 12, '#e08a7a', 'right');
  y += 86;

  // Roster order strip: who still has to act this phase.
  panel(ctx, x, y, w, 58);
  text(ctx, S.battle.phase === 'enemy' ? 'ENEMY MOVE — raider order' : 'YOUR MOVE — company order',
    x + 16, y + 17, 12.5, GOLD, 'left', 700);
  const side = S.battle.phase === 'enemy' ? 'enemy' : 'player';
  const roster = S.battle.units.filter((u) => u.side === side);
  roster.forEach((u, i) => {
    const cx = x + 30 + i * 36;
    ctx.globalAlpha = u.alive ? (u.acted ? 0.38 : 1) : 0.16;
    ctx.fillStyle = u.side === 'player' ? '#1f7a8c' : '#8c3b2e';
    ctx.beginPath(); ctx.arc(cx, y + 40, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = S.selected === u ? GOLD : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = S.selected === u ? 2.6 : 1.2;
    ctx.beginPath(); ctx.arc(cx, y + 40, 14, 0, Math.PI * 2); ctx.stroke();
    text(ctx, u.name[0], cx, y + 40.5, 13, '#ffffff', 'center', 700);
    ctx.globalAlpha = 1;
    if (!u.alive) text(ctx, '✕', cx, y + 40.5, 14, '#ff7a5c', 'center', 700);
  });
  y += 70;

  const focus = S.forecastTarget && S.mode === 'target' ? S.forecastTarget
    : S.selected || S.hoverUnit;
  if (focus) y += drawUnitCard(ctx, S, focus, x, y, w) + 12;
  else {
    panel(ctx, x, y, w, 196);
    text(ctx, 'The Ashen Vale', x + 16, y + 26, 19, INK, 'left', 700);
    let ly = wrap(ctx, 'Select a blue-ringed unit to see its movement (blue) and attack (red) ranges. Hover a raider to preview the ground it threatens.',
      x + 16, y + 54, w - 32, 14, DIM, 19);
    ly = wrap(ctx, 'Pinewood and crags grant cover. The fort mends whoever holds it. Archers cannot counter up close; a speed lead of 4 strikes twice.',
      x + 16, ly + 6, w - 32, 14, DIM, 19);
    text(ctx, 'Tab cycles units · H help · M mute', x + 16, y + 176, 12.5, GOLD);
    y += 208;
  }

  if (S.mode === 'target' && S.forecastTarget) {
    y += drawForecast(ctx, S, x, y, w) + 12;
  }

  // Action menu / end turn.
  S.buttons = [];
  if (S.mode === 'menu' && S.selected) {
    const items = S.menuItems;
    items.forEach((item, i) => {
      button(ctx, S, 'menu:' + item.id, x, y + i * 46, w, 40,
        `${item.label}${item.hint ? '   ' + item.hint : ''}`,
        { color: item.id === 'attack' ? '#7a3428' : item.id === 'heal' ? '#2e5d3a' : '#5a4630' });
    });
    y += items.length * 46 + 4;
  } else if (S.screen === 'battle') {
    const canEnd = S.battle.phase === 'player' && (S.mode === 'idle' || S.mode === 'selected');
    button(ctx, S, 'end-turn', x, y, w - 108, 42, 'End Turn  (E)', { enabled: canEnd, color: '#7a3428' });
    button(ctx, S, 'help', x + w - 98, y, 98, 42, 'Help (H)');
    y += 54;
  }

  // Battle log.
  const logH = MAP_Y + MAP_H - y;
  if (logH > 44) {
    panel(ctx, x, y, w, logH, '#1c150e');
    text(ctx, 'BATTLE LOG', x + 16, y + 17, 11.5, GOLD, 'left', 700);
    const lines = S.battle.log.slice(-Math.max(1, Math.floor((logH - 34) / 19)));
    lines.forEach((line, i) => {
      text(ctx, line, x + 16, y + 38 + i * 19, 12.8, i === lines.length - 1 ? INK : DIM);
    });
  }
}

function drawBanner(ctx, S, time) {
  if (!S.banner) return;
  const age = time - S.banner.at;
  if (age > 1.7) return;
  const slide = Math.min(1, age / 0.28);
  const fade = age > 1.35 ? Math.max(0, 1 - (age - 1.35) / 0.35) : 1;
  const cy = MAP_Y + MAP_H / 2 - 128;
  ctx.globalAlpha = fade;
  const w = 560 * (0.7 + 0.3 * slide);
  const x = MAP_X + MAP_W / 2 - w / 2;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, 'rgba(20,14,8,0)');
  grad.addColorStop(0.18, 'rgba(20,14,8,0.92)');
  grad.addColorStop(0.82, 'rgba(20,14,8,0.92)');
  grad.addColorStop(1, 'rgba(20,14,8,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, cy - 52, w, 104);
  ctx.fillStyle = S.banner.color || GOLD;
  ctx.fillRect(x + 60, cy - 52, w - 120, 2.4);
  ctx.fillRect(x + 60, cy + 50, w - 120, 2.4);
  text(ctx, S.banner.text, MAP_X + MAP_W / 2, cy - 12, 42, INK, 'center', 700);
  if (S.banner.sub) text(ctx, S.banner.sub, MAP_X + MAP_W / 2, cy + 26, 17, DIM, 'center');
  ctx.globalAlpha = 1;
}

function dim(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(12,9,6,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx, S, time) {
  dim(ctx, 0.68);
  const cx = W / 2;
  // Banner ribbons behind the title.
  for (const dir of [-1, 1]) {
    ctx.fillStyle = dir < 0 ? '#1f7a8c' : '#8c3b2e';
    ctx.beginPath();
    ctx.moveTo(cx + dir * 120, 96);
    ctx.lineTo(cx + dir * 330, 120);
    ctx.lineTo(cx + dir * 300, 168);
    ctx.lineTo(cx + dir * 120, 150);
    ctx.closePath();
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.font = '700 84px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(16,10,5,0.9)';
  ctx.strokeText('EMBER BANNER', cx, 138);
  const grad = ctx.createLinearGradient(0, 96, 0, 182);
  grad.addColorStop(0, '#ffe9b0');
  grad.addColorStop(0.55, '#e8b84b');
  grad.addColorStop(1, '#c47b2b');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER BANNER', cx, 138);
  text(ctx, '— Tactics of the Ashen Vale —', cx, 196, 24, INK, 'center', 400);
  ctx.fillStyle = 'rgba(18,13,8,0.72)';
  rr(ctx, cx - 386, 216, 772, 88, 10); ctx.fill();
  wrap(ctx, 'Vex the Ashen Warden has seized the fort above the River Sarn and his raiders hold the only bridge. Captain Sera leads six of the Ember Banner across the vale to break them — every tile of pinewood, crag and stonework is cover, and every order is yours.',
    cx - 360, 238, 720, 16.5, '#e8dfc8', 23);

  panel(ctx, cx - 370, 322, 740, 168, 'rgba(28,20,12,0.94)');
  text(ctx, '⚔  ' + OBJECTIVE, cx, 350, 18, GOLD, 'center', 700);
  const rows = [
    ['Click a unit', 'blue = movement range · red = attack range'],
    ['Move, then act', 'Attack, Heal or Wait — foes counter if they can reach you'],
    ['End Turn (E)', 'the raiders move; cover, speed and crits decide the exchange'],
    ['Keyboard', 'arrows/WASD cursor · Enter select · Tab next unit · Esc back · H help'],
  ];
  rows.forEach(([a, b], i) => {
    text(ctx, a, cx - 340, 386 + i * 27, 15.5, INK, 'left', 700);
    text(ctx, b, cx - 150, 386 + i * 27, 15.5, DIM, 'left');
  });
  const pulse = 0.72 + Math.sin(time * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to take the field', cx, 538, 23, '#ffe9b0', 'center', 700);
  ctx.globalAlpha = 1;
  text(ctx, 'Sera · Bram · Wren · Odile · Miren · Tova   —   six against nine, and the fort is theirs',
    cx, 578, 15, DIM, 'center');
}

function drawHelp(ctx, S) {
  dim(ctx, 0.72);
  const x = W / 2 - 400, y = 92, w = 800, h = 536;
  panel(ctx, x, y, w, h, '#241c14');
  text(ctx, 'How to command the Ember Banner', x + w / 2, y + 40, 27, GOLD, 'center', 700);
  const lines = [
    ['Your phase', 'Each of your six units may move once and act once, in any order. Blue tiles are where it can move, red tiles where it can strike after moving. A dashed line previews the path.'],
    ['Combat', 'Damage is ATK minus DEF (or RES against magic) minus terrain cover. Pinewood +2, crag and fort +3, and cover also lowers the attacker\'s hit chance. A speed lead of 4+ strikes twice; criticals deal triple. Defenders counter when the attacker is inside their weapon range — archers (range 2) cannot counter adjacent foes.'],
    ['The company', 'Sera the captain must survive. Bram the cavalier charges 7 tiles but cannot enter crags. Wren shoots from 2 tiles. Odile\'s fire ignores armor. Miren mends an adjacent ally for 14 HP. Tova flies over river and crag and takes no cover. Kills earn experience; level-ups raise stats.'],
    ['The vale', 'The fort and village mend their occupant each phase. The river is impassable except at the stone bridge — or on wings. Hover any raider to see the ground it threatens next phase.'],
    ['Keys', 'Arrows / WASD move the cursor, Enter or click selects and confirms, Tab jumps to the next unit that can act, E ends the turn, Esc steps back, H toggles this help, M mutes. Add ?seed=N to the address for a reproducible battle.'],
  ];
  let ly = y + 82;
  for (const [head, body] of lines) {
    text(ctx, head, x + 36, ly, 16.5, GOLD, 'left', 700);
    ly = wrap(ctx, body, x + 36, ly + 24, w - 72, 14.5, INK, 20) + 14;
  }
  text(ctx, 'Press H or Esc, or click, to return to the battle', x + w / 2, y + h - 28, 15, DIM, 'center');
}

function drawEnd(ctx, S, time) {
  const won = S.screen === 'won';
  dim(ctx, 0.6);
  const cx = W / 2;
  const b = S.battle;
  text(ctx, won ? 'VICTORY' : 'DEFEAT', cx, 168, 84, won ? '#ffe9b0' : '#e08a7a', 'center', 700);
  text(ctx, won
    ? 'The Ashen Warden is broken and the vale breathes again.'
    : (living(b, 'player').some((u) => u.lord)
      ? 'Turn 15 ends with the fort still in raider hands.'
      : 'Captain Sera has fallen, and the banner with her.'),
  cx, 228, 20, INK, 'center');
  panel(ctx, cx - 300, 272, 600, 252, 'rgba(28,20,12,0.95)');
  if (won) {
    // Rank seal.
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, 348, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(232,184,75,0.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, 348, 37, 0, Math.PI * 2); ctx.stroke();
    text(ctx, S.rank, cx, 350, 52, GOLD, 'center', 700);
    text(ctx, 'BATTLE RANK', cx, 408, 12, DIM, 'center', 700);
  }
  const stats = [
    ['Turns taken', `${Math.min(b.turn, TURN_LIMIT)} / ${TURN_LIMIT}`],
    ['Raiders routed', `${b.kills} / 9`],
    ['Company standing', `${living(b, 'player').length} / 6`],
    ['Damage dealt', String(b.damageDealt)],
    ['Allies mended', `${b.heals} time${b.heals === 1 ? '' : 's'}`],
  ];
  const sy = won ? 442 : 316;
  stats.forEach(([label, value], i) => {
    const colX = cx - 260 + (i % 2) * 280;
    const rowY = sy + Math.floor(i / 2) * 30;
    if (i === 4) {
      text(ctx, label, cx - 120, rowY, 15, DIM, 'left');
      text(ctx, value, cx + 40, rowY, 15, INK, 'left', 700);
    } else {
      text(ctx, label, colX, rowY, 15, DIM, 'left');
      text(ctx, value, colX + 170, rowY, 15, INK, 'left', 700);
    }
  });
  const pulse = 0.72 + Math.sin(time * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press R or click to fight the vale again', cx, 580, 21, '#ffe9b0', 'center', 700);
  ctx.globalAlpha = 1;
}

export function render(ctx, S, time) {
  ctx.fillStyle = '#171208';
  ctx.fillRect(0, 0, W, H);
  drawTopBar(ctx, S);

  // Map frame.
  ctx.fillStyle = '#0f0c07';
  rr(ctx, MAP_X - 5, MAP_Y - 5, MAP_W + 10, MAP_H + 10, 8); ctx.fill();
  ctx.save();
  rr(ctx, MAP_X, MAP_Y, MAP_W, MAP_H, 5);
  ctx.clip();
  ctx.translate(MAP_X, MAP_Y);
  drawTerrain(ctx, time);
  ctx.restore();

  drawRanges(ctx, S, time);

  // Units sorted by row so southern figures overlap northern ones.
  const units = living(S.battle).slice().sort((a, b) => a.py - b.py);
  for (const unit of units) {
    const cx = MAP_X + unit.px * TILE + TILE / 2;
    const cy = MAP_Y + unit.py * TILE + TILE / 2;
    if (S.selected === unit && S.screen === 'battle') {
      ctx.strokeStyle = `rgba(255,220,120,${0.75 + Math.sin(time * 5) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy + 21, 24, 9.5, 0, 0, Math.PI * 2); ctx.stroke();
    }
    drawUnit(ctx, unit, cx, cy, { acted: unit.acted && unit.side === 'player' && S.battle.phase === 'player', time });
    drawUnitTag(ctx, unit, cx, cy);
  }

  drawProjectiles(ctx, S);
  drawCursor(ctx, S, time);
  drawFloaters(ctx, S);
  drawBanner(ctx, S, time);
  drawPanel(ctx, S, time);

  if (S.screen === 'title') drawTitle(ctx, S, time);
  else if (S.screen === 'help') drawHelp(ctx, S);
  else if (S.screen === 'won' || S.screen === 'lost') drawEnd(ctx, S, time);
}
