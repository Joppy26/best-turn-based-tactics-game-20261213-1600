// Ember Banner — all artwork is canvas paths drawn here: the Ashen Vale terrain
// (meadow, pinewood, crag, river, bridge, fort, village) and every unit class as a
// small heraldic figure with its own silhouette and weapon. No image files.
// Decoration placement comes from a coordinate hash, so the map is identical on
// every load; only water shimmer and idle bobbing read the clock.

import { COLS, ROWS, MAP } from './data.js';
import { tileHash } from './rng.js';

export const TILE = 64;
export const MAP_W = COLS * TILE; // 896
export const MAP_H = ROWS * TILE; // 640

const GRASS = ['#7fae56', '#86b45c', '#79a652', '#8cb862'];
const GRASS_DARK = '#6d9a49';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pine(ctx, cx, cy, s, tone) {
  ctx.fillStyle = '#5d4126';
  ctx.fillRect(cx - 2 * s, cy + 8 * s, 4 * s, 7 * s);
  const greens = tone ? ['#2e5d3a', '#37704a', '#42855a'] : ['#27543a', '#316b47', '#3d7f55'];
  for (let i = 0; i < 3; i++) {
    const w = (17 - i * 4.5) * s;
    const y = cy + (10 - i * 9) * s;
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(cx - w, y);
    ctx.lineTo(cx, y - 15 * s);
    ctx.lineTo(cx + w, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,240,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 26 * s);
  ctx.lineTo(cx + 5 * s, cy - 14 * s);
  ctx.lineTo(cx, cy - 14 * s);
  ctx.closePath();
  ctx.fill();
}

function crag(ctx, cx, cy, s, seed) {
  const peaks = [
    [-16, 14, 4, -20, 18, 14, '#7c7f88'],
    [-4, 14, 14, -26, 26, 14, '#8d9099'],
  ];
  for (const [x1, y1, x2, y2, x3, y3, col] of peaks) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx + x1 * s, cy + y1 * s);
    ctx.lineTo(cx + x2 * s, cy + y2 * s);
    ctx.lineTo(cx + x3 * s, cy + y3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.moveTo(cx + x2 * s, cy + y2 * s);
    ctx.lineTo(cx + x3 * s, cy + y3 * s);
    ctx.lineTo(cx + (x2 + 3) * s, cy + y3 * s);
    ctx.closePath();
    ctx.fill();
    // Snow cap.
    ctx.fillStyle = '#f2f4f6';
    ctx.beginPath();
    ctx.moveTo(cx + (x2 - 5) * s, cy + (y2 + 9) * s);
    ctx.lineTo(cx + x2 * s, cy + y2 * s);
    ctx.lineTo(cx + (x2 + 5) * s, cy + (y2 + 9) * s);
    ctx.lineTo(cx + x2 * s, cy + (y2 + 6 + seed * 3) * s);
    ctx.closePath();
    ctx.fill();
  }
}

function fortTile(ctx, x, y, tx, ty) {
  // Stone keep: two of the four fort tiles carry towers, the road tile a gate.
  ctx.fillStyle = '#9a8f7d';
  ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
  ctx.fillStyle = '#8a7f6c';
  for (let i = 0; i < 4; i++) ctx.fillRect(x + 3, y + 8 + i * 14, TILE - 6, 2);
  ctx.strokeStyle = 'rgba(60,50,38,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 14 + i * 18 + ((ty + i) % 2) * 6, y + 4);
    ctx.lineTo(x + 14 + i * 18 + ((ty + i) % 2) * 6, y + TILE - 4);
    ctx.stroke();
  }
  if ((tx + ty) % 2 === 0) {
    // Tower with a rust-red conical roof and a pennant.
    const cx = x + TILE / 2, cy = y + TILE / 2;
    ctx.fillStyle = '#a89a83';
    ctx.beginPath(); ctx.arc(cx, cy + 6, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7e3b2e';
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 4);
    ctx.lineTo(cx, cy - 30);
    ctx.lineTo(cx + 22, cy + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,180,0.25)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30); ctx.lineTo(cx + 22, cy + 4); ctx.lineTo(cx + 4, cy + 4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 40); ctx.stroke();
    ctx.fillStyle = '#c8433a';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 40); ctx.lineTo(cx + 14, cy - 36); ctx.lineTo(cx, cy - 32);
    ctx.closePath(); ctx.fill();
  }
}

function villageTile(ctx, x, y) {
  const cx = x + TILE / 2, cy = y + TILE / 2 + 4;
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(cx - 18, cy - 6, 36, 22);
  ctx.fillStyle = '#a85f3c';
  ctx.beginPath();
  ctx.moveTo(cx - 23, cy - 6); ctx.lineTo(cx, cy - 26); ctx.lineTo(cx + 23, cy - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(cx - 5, cy + 2, 10, 14);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(cx - 14, cy, 7, 7);
  ctx.fillRect(cx + 8, cy, 7, 7);
  ctx.fillStyle = '#8a8d94';
  ctx.fillRect(cx + 11, cy - 24, 6, 12);
}

export function drawTerrain(ctx, time) {
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const x = tx * TILE, y = ty * TILE;
      const ch = MAP[ty][tx];
      const h1 = tileHash(tx, ty, 1), h2 = tileHash(tx, ty, 2), h3 = tileHash(tx, ty, 3);
      // Base grass everywhere first so edges blend.
      ctx.fillStyle = GRASS[Math.floor(h1 * GRASS.length)];
      ctx.fillRect(x, y, TILE, TILE);
      if (h2 > 0.55) { // worn patch
        ctx.fillStyle = 'rgba(109,154,73,0.5)';
        ctx.beginPath();
        ctx.ellipse(x + 14 + h3 * 36, y + 14 + h1 * 36, 16, 9, h2 * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Grass tufts and the odd wildflower.
      ctx.strokeStyle = GRASS_DARK;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const gx = x + 8 + tileHash(tx, ty, 10 + i) * 48;
        const gy = y + 12 + tileHash(tx, ty, 20 + i) * 44;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 6);
        ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 4, gy - 7);
        ctx.stroke();
      }
      if (h3 > 0.78) {
        ctx.fillStyle = h1 > 0.5 ? '#f4e38a' : '#e8a7bf';
        const fx = x + 12 + h2 * 40, fy = y + 12 + h1 * 40;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#e09a2b';
        ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
      }

      if (ch === '=') {
        ctx.fillStyle = '#c9b183';
        ctx.fillRect(x, y + 14, TILE, TILE - 28);
        ctx.fillStyle = 'rgba(160,132,90,0.55)';
        for (let i = 0; i < 5; i++) {
          const sx = x + 6 + tileHash(tx, ty, 30 + i) * 52;
          const sy = y + 20 + tileHash(tx, ty, 40 + i) * 26;
          ctx.beginPath(); ctx.ellipse(sx, sy, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = 'rgba(120,96,60,0.5)';
        ctx.fillRect(x, y + 14, TILE, 2);
        ctx.fillRect(x, y + TILE - 16, TILE, 2);
      } else if (ch === 'T') {
        ctx.fillStyle = 'rgba(38,80,48,0.35)';
        ctx.beginPath(); ctx.ellipse(x + 32, y + 48, 27, 11, 0, 0, Math.PI * 2); ctx.fill();
        pine(ctx, x + 18 + h1 * 8, y + 34, 0.92, false);
        pine(ctx, x + 44 - h2 * 6, y + 40, 1.08, true);
        pine(ctx, x + 30 + h3 * 10, y + 22, 0.7, false);
      } else if (ch === '^') {
        ctx.fillStyle = 'rgba(90,92,100,0.4)';
        ctx.beginPath(); ctx.ellipse(x + 32, y + 50, 29, 10, 0, 0, Math.PI * 2); ctx.fill();
        crag(ctx, x + 30, y + 36, 1.05, h1);
      } else if (ch === '~') {
        const grad = ctx.createLinearGradient(x, y, x, y + TILE);
        grad.addColorStop(0, '#3f7fae');
        grad.addColorStop(1, '#2f6694');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = 'rgba(220,242,255,0.55)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const wy = y + 12 + i * 20 + Math.sin(time * 1.6 + tx * 1.3 + i * 2.1) * 2.5;
          const wx = x + 6 + tileHash(tx, ty, 50 + i) * 22;
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.quadraticCurveTo(wx + 9, wy - 4, wx + 18, wy);
          ctx.quadraticCurveTo(wx + 27, wy + 4, wx + 36, wy);
          ctx.stroke();
        }
        // Sandy banks where water meets land.
        ctx.fillStyle = 'rgba(214,192,140,0.8)';
        if (tx > 0 && MAP[ty][tx - 1] !== '~' && MAP[ty][tx - 1] !== '#') ctx.fillRect(x, y, 5, TILE);
        if (tx < COLS - 1 && MAP[ty][tx + 1] !== '~' && MAP[ty][tx + 1] !== '#') ctx.fillRect(x + TILE - 5, y, 5, TILE);
      } else if (ch === '#') {
        ctx.fillStyle = '#2f6694';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#a89a83';
        ctx.fillRect(x, y + 10, TILE, TILE - 20);
        ctx.fillStyle = '#8a7f6c';
        for (let i = 0; i < 4; i++) ctx.fillRect(x + 4 + i * 16, y + 12, 2, TILE - 24);
        ctx.fillStyle = '#7d7260';
        ctx.fillRect(x, y + 6, TILE, 6);
        ctx.fillRect(x, y + TILE - 12, TILE, 6);
        ctx.fillStyle = '#5d5342';
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(x + 6 + i * 16, y + 2, 5, 10);
          ctx.fillRect(x + 6 + i * 16, y + TILE - 12, 5, 10);
        }
      } else if (ch === 'F') {
        fortTile(ctx, x, y, tx, ty);
      } else if (ch === 'V') {
        villageTile(ctx, x, y);
      }
    }
  }
  // Grid lines, soft enough to read as a tactics board without shouting.
  ctx.strokeStyle = 'rgba(30,45,25,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let tx = 0; tx <= COLS; tx++) { ctx.moveTo(tx * TILE + 0.5, 0); ctx.lineTo(tx * TILE + 0.5, MAP_H); }
  for (let ty = 0; ty <= ROWS; ty++) { ctx.moveTo(0, ty * TILE + 0.5); ctx.lineTo(MAP_W, ty * TILE + 0.5); }
  ctx.stroke();
}

// ---- Units ---------------------------------------------------------------

const SIDE = {
  player: { main: '#1f7a8c', dark: '#155263', accent: '#e8b84b', cloth: '#f2e8d0', ring: '#2fa8c4' },
  enemy: { main: '#8c3b2e', dark: '#5f271e', accent: '#d97b4f', cloth: '#3a3230', ring: '#c8433a' },
};

function head(ctx, cx, cy, skin = '#e8b98d') {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(cx - 2.4, cy + 0.5, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 2.4, cy + 0.5, 1.1, 0, Math.PI * 2); ctx.fill();
}

function body(ctx, cx, cy, pal, w = 11) {
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(cx - w, cy + 18);
  ctx.quadraticCurveTo(cx - w - 1, cy - 2, cx - 6, cy - 6);
  ctx.lineTo(cx + 6, cy - 6);
  ctx.quadraticCurveTo(cx + w + 1, cy - 2, cx + w, cy + 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pal.dark;
  ctx.fillRect(cx - w + 1, cy + 12, (w - 1) * 2, 4); // belt / hem shadow
  ctx.fillStyle = pal.accent;
  ctx.fillRect(cx - 2, cy - 6, 4, 18); // tabard stripe
}

function sword(ctx, cx, cy, angle = -0.7) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#cfd6dd';
  ctx.beginPath();
  ctx.moveTo(-2, 0); ctx.lineTo(0, -26); ctx.lineTo(2, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6a35';
  ctx.fillRect(-6, 0, 12, 3);
  ctx.fillRect(-1.5, 3, 3, 7);
  ctx.restore();
}

function shield(ctx, cx, cy, pal) {
  ctx.fillStyle = pal.dark;
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy - 10);
  ctx.lineTo(cx + 9, cy - 10);
  ctx.lineTo(cx + 9, cy + 4);
  ctx.quadraticCurveTo(cx + 9, cy + 13, cx, cy + 17);
  ctx.quadraticCurveTo(cx - 9, cy + 13, cx - 9, cy + 4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = pal.accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.beginPath(); ctx.arc(cx, cy + 1, 3.4, 0, Math.PI * 2); ctx.fill();
}

function bow(ctx, cx, cy) {
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 15, -1.25, 1.25);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,240,230,0.85)';
  ctx.lineWidth = 1.2;
  const x1 = cx + Math.cos(-1.25) * 15, y1 = cy + Math.sin(-1.25) * 15;
  const x2 = cx + Math.cos(1.25) * 15, y2 = cy + Math.sin(1.25) * 15;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(cx - 4, cy); ctx.lineTo(x2, y2); ctx.stroke();
  // Nocked arrow.
  ctx.strokeStyle = '#5d4126'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 4, cy); ctx.lineTo(cx + 16, cy); ctx.stroke();
  ctx.fillStyle = '#cfd6dd';
  ctx.beginPath();
  ctx.moveTo(cx + 16, cy - 3); ctx.lineTo(cx + 22, cy); ctx.lineTo(cx + 16, cy + 3);
  ctx.closePath(); ctx.fill();
}

function staff(ctx, cx, cy, orb) {
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(cx, cy + 18); ctx.lineTo(cx + 3, cy - 20); ctx.stroke();
  const grad = ctx.createRadialGradient(cx + 3, cy - 24, 1, cx + 3, cy - 24, 9);
  grad.addColorStop(0, '#fff6dd');
  grad.addColorStop(0.45, orb);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx + 3, cy - 24, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = orb;
  ctx.beginPath(); ctx.arc(cx + 3, cy - 24, 4.4, 0, Math.PI * 2); ctx.fill();
}

function horse(ctx, cx, cy, pal, winged) {
  const coat = winged ? '#e9e2d2' : '#8a5f3d';
  const mane = winged ? '#c9b98a' : '#4e3421';
  if (winged) {
    // Great feathered wings, swept back.
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#f4eedd';
      ctx.beginPath();
      ctx.moveTo(cx + dir * 4, cy - 6);
      ctx.quadraticCurveTo(cx + dir * 30, cy - 30, cx + dir * 34, cy - 12);
      ctx.quadraticCurveTo(cx + dir * 24, cy - 14, cx + dir * 26, cy - 4);
      ctx.quadraticCurveTo(cx + dir * 16, cy - 6, cx + dir * 14, cy + 2);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(160,140,100,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  // Legs.
  ctx.strokeStyle = coat; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
  for (const [lx, bend] of [[-13, -3], [-7, 3], [10, -3], [16, 3]]) {
    ctx.beginPath();
    ctx.moveTo(cx + lx, cy + 8);
    ctx.lineTo(cx + lx + bend, cy + 19);
    ctx.stroke();
  }
  // Barrel body.
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.ellipse(cx + 1, cy + 3, 19, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Neck and head, facing right.
  ctx.beginPath();
  ctx.moveTo(cx + 12, cy - 2);
  ctx.quadraticCurveTo(cx + 20, cy - 14, cx + 26, cy - 15);
  ctx.lineTo(cx + 31, cy - 9);
  ctx.quadraticCurveTo(cx + 24, cy - 4, cx + 18, cy + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = mane;
  ctx.beginPath();
  ctx.moveTo(cx + 12, cy - 4);
  ctx.quadraticCurveTo(cx + 18, cy - 16, cx + 24, cy - 17);
  ctx.quadraticCurveTo(cx + 18, cy - 8, cx + 16, cy + 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(cx + 26, cy - 12, 1.5, 0, Math.PI * 2); ctx.fill();
  // Tail.
  ctx.strokeStyle = mane; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy - 2);
  ctx.quadraticCurveTo(cx - 26, cy + 6, cx - 23, cy + 16);
  ctx.stroke();
  // Saddle blanket in side colours.
  ctx.fillStyle = pal.main;
  roundRect(ctx, cx - 9, cy - 6, 17, 12, 3); ctx.fill();
  ctx.fillStyle = pal.accent;
  ctx.fillRect(cx - 9, cy + 3, 17, 3);
}

// Draw one unit centred on (cx, cy) — cy is the tile centre. `opts`: acted (greyed),
// time for idle bob, scale for the boss and panel portraits.
export function drawUnit(ctx, unit, cx, cy, opts = {}) {
  const pal = SIDE[unit.side];
  const s = (opts.scale || 1) * (unit.boss ? 1.22 : 1);
  const bob = opts.still ? 0 : Math.sin((opts.time || 0) * 2.4 + unit.bobSeed) * 1.6;
  const flyLift = unit.fly ? -7 + (opts.still ? 0 : Math.sin((opts.time || 0) * 3.1 + unit.bobSeed) * 2.4) : 0;

  ctx.save();
  ctx.translate(cx + (unit.lungeX || 0), cy + (unit.lungeY || 0));
  ctx.scale(s, s);
  if (opts.acted) ctx.globalAlpha = 0.55;

  // Ground shadow + side ring.
  ctx.fillStyle = 'rgba(20,30,15,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 21, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = pal.ring;
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 21, 19, 7.5, 0, 0, Math.PI * 2); ctx.stroke();

  ctx.translate(0, bob + flyLift);
  const cls = unit.cls;

  if (cls === 'cavalier' || cls === 'skyrider') {
    horse(ctx, 0, 2, pal, cls === 'skyrider');
    body(ctx, -1, -14, pal, 9);
    head(ctx, -1, -24);
    if (cls === 'cavalier') {
      // Helm with plume, couched lance.
      ctx.fillStyle = '#b9c2cb';
      ctx.beginPath(); ctx.arc(-1, -25, 7.6, Math.PI, 0); ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(-8, -31); ctx.quadraticCurveTo(-1, -40, 7, -32); ctx.quadraticCurveTo(-1, -35, -8, -31);
      ctx.fill();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(30, -20); ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(30, -23); ctx.lineTo(39, -21.5); ctx.lineTo(30, -17);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(24, -19); ctx.lineTo(15, -13); ctx.lineTo(23, -14.5);
      ctx.closePath(); ctx.fill();
    } else {
      // Circlet and gale spear held high.
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(-1, -25, 7.4, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(15, -30); ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(11, -30); ctx.lineTo(16, -40); ctx.lineTo(19, -29);
      ctx.closePath(); ctx.fill();
    }
  } else if (cls === 'archer' || cls === 'bowman') {
    body(ctx, -4, 0, pal, 10);
    head(ctx, -4, -11);
    // Hood.
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(-4, -12, 9, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(-13, -2, -9, -4);
    ctx.lineTo(1, -4);
    ctx.quadraticCurveTo(5, -2, 5, -12);
    ctx.closePath(); ctx.fill();
    bow(ctx, 9, -2);
    // Quiver on the back.
    ctx.fillStyle = '#6b4a2f';
    ctx.save(); ctx.translate(-14, 2); ctx.rotate(0.35);
    ctx.fillRect(-3, -12, 6, 20);
    ctx.restore();
  } else if (cls === 'mage' || cls === 'hexer' || cls === 'cleric') {
    // Robe: a long triangle instead of the tabard body.
    const robe = cls === 'cleric' ? '#efe6cf' : pal.main;
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(-13, 19);
    ctx.quadraticCurveTo(-9, -4, -5, -8);
    ctx.lineTo(5, -8);
    ctx.quadraticCurveTo(9, -4, 13, 19);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-2, -8, 4, 27);
    head(ctx, 0, -14);
    if (cls === 'cleric') {
      // Dawn circlet + halo ring.
      ctx.strokeStyle = '#e8b84b'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(0, -24, 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
      staff(ctx, 13, 0, '#ffd98a');
      ctx.fillStyle = '#e8b84b';
      ctx.fillRect(14.6, -16, 3, 9);
      ctx.fillRect(11.6, -13.4, 9, 3);
    } else {
      // Pointed hat, brim first.
      ctx.fillStyle = pal.dark;
      ctx.beginPath(); ctx.ellipse(0, -19, 13, 3.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, -19);
      ctx.quadraticCurveTo(-2, -38, 6, -42);
      ctx.quadraticCurveTo(4, -30, 8, -19);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.fillRect(-7, -22, 14, 3.4);
      staff(ctx, 13, 0, cls === 'mage' ? '#ff8a3d' : '#9a6ae0');
    }
  } else {
    // Foot soldiers: captain, raider, lancer, warden.
    // Cape for the captain and the boss.
    if (cls === 'captain' || cls === 'warden') {
      ctx.fillStyle = cls === 'captain' ? '#8c2f35' : '#2e2a33';
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.quadraticCurveTo(-18, 6, -15, 20);
      ctx.lineTo(-4, 20);
      ctx.quadraticCurveTo(-6, 4, -4, -8);
      ctx.closePath(); ctx.fill();
    }
    body(ctx, 0, 0, pal, cls === 'warden' ? 13 : 11);
    head(ctx, 0, -12);
    if (cls === 'captain') {
      // Circlet, hair, ember blade and shield.
      ctx.fillStyle = '#5a3a22';
      ctx.beginPath(); ctx.arc(0, -13, 7.6, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.fillRect(-8, -13, 3.4, 12);
      ctx.fillRect(4.6, -13, 3.4, 12);
      ctx.strokeStyle = '#e8b84b'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, -13.6, 7.5, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.fillStyle = '#c8433a';
      ctx.beginPath(); ctx.arc(0, -20.6, 2.2, 0, Math.PI * 2); ctx.fill();
      shield(ctx, -13, 2, pal);
      sword(ctx, 13, -2, -0.55);
      // Ember glow on the blade.
      ctx.fillStyle = 'rgba(255,140,60,0.35)';
      ctx.beginPath(); ctx.arc(20, -16, 8, 0, Math.PI * 2); ctx.fill();
    } else if (cls === 'warden') {
      // Horned helm.
      ctx.fillStyle = '#4a4d55';
      ctx.beginPath(); ctx.arc(0, -13, 8.4, Math.PI, 0); ctx.fill();
      ctx.fillRect(-8.4, -13, 16.8, 4);
      ctx.strokeStyle = '#d8cfb8'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 7, -17);
        ctx.quadraticCurveTo(dir * 16, -20, dir * 17, -29);
        ctx.stroke();
      }
      ctx.fillStyle = '#ff5a3d';
      ctx.beginPath(); ctx.arc(-2.6, -11, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(2.6, -11, 1.5, 0, Math.PI * 2); ctx.fill();
      shield(ctx, -15, 2, pal);
      sword(ctx, 15, -2, -0.5);
      ctx.fillStyle = 'rgba(255,90,50,0.4)';
      ctx.beginPath(); ctx.arc(23, -17, 10, 0, Math.PI * 2); ctx.fill();
    } else if (cls === 'lancer') {
      ctx.fillStyle = '#9aa3ad';
      ctx.beginPath(); ctx.arc(0, -13, 7.8, Math.PI, 0); ctx.fill();
      ctx.fillRect(-7.8, -13, 15.6, 3.4);
      shield(ctx, -13, 3, pal);
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(11, 18); ctx.lineTo(15, -30); ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(11, -30); ctx.lineTo(15.6, -41); ctx.lineTo(19, -29);
      ctx.closePath(); ctx.fill();
    } else {
      // Raider: iron cap and notched axe.
      ctx.fillStyle = '#6e7278';
      ctx.beginPath(); ctx.arc(0, -13, 7.8, Math.PI, 0); ctx.fill();
      ctx.fillRect(-8.6, -13.6, 17.2, 3);
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(11, 14); ctx.lineTo(16, -14); ctx.stroke();
      ctx.fillStyle = '#b9c2cb';
      ctx.beginPath();
      ctx.moveTo(15, -16);
      ctx.quadraticCurveTo(28, -14, 27, -2);
      ctx.quadraticCurveTo(20, -6, 15, -4);
      ctx.closePath(); ctx.fill();
    }
  }

  // Hit flash washes the figure white-red for a beat.
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash) * (opts.acted ? 0.55 : 1);
    ctx.fillStyle = '#ffe9e0';
    ctx.beginPath(); ctx.ellipse(0, -4, 20, 26, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// HP bar + name tag under a unit on the map. Width tracks the tile.
export function drawUnitTag(ctx, unit, cx, cy) {
  const w = 46, x = cx - w / 2, y = cy + 25;
  ctx.fillStyle = 'rgba(18,16,12,0.72)';
  roundRect(ctx, x - 2, y - 2, w + 4, 13, 4);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = '#3a3f3a';
  ctx.fillRect(x, y, w, 5);
  ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#e8b84b' : '#e05a4b';
  ctx.fillRect(x, y, w * frac, 5);
  ctx.fillStyle = '#f4ecd8';
  ctx.font = '700 9.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${unit.name} ${unit.hp}`, cx, y + 2.6);
  if (unit.boss) {
    ctx.fillStyle = '#ffb03d';
    ctx.font = '700 10px Georgia, serif';
    ctx.fillText('★', cx + w / 2 + 7, y + 2.6);
  }
}
