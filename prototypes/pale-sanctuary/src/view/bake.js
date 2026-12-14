// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// Bakes one room into lit-able pixel layers (pixelcore G-buffer): far towers, the rampart, the back
// wall, the stone you stand on, ledges, thorns, the shrine and the shortcut door. Albedo only: the
// engine's light (your lantern, the braziers, the moon) makes every value you see.
// Godot port: this becomes the room's TileSet art + a parallax background; the light becomes Light2D.

import {
  bakeScene, Z, shapeRect, shapeMask, formFlat, formRelief, formPlane, patternOf, paintSurface, hash2,
} from '../../vendor/pixelcore/pixelcore.js';
import { TILE, T } from '../data/rooms.js';
import { STONE, SLATE, WARM, IRON, THORN, LINEN, BELL } from './palette.js';

const W = 640, H = 360;

/**
 * Bake a room. @param {any} room @param {number} seed
 * @returns {any} bakeScene's result (layers + stats)
 */
export function bakeRoom(room, seed) {
  const RW = room.w * TILE, RH = room.h * TILE;
  const layers = room.outdoor
    ? [
      { name: 'far', z: Z.BG2, parallax: 0.42 },
      { name: 'mid', z: Z.BG1, parallax: 0.7 },
      { name: 'wall', z: Z.WALL, parallax: 1 },
      { name: 'play', z: Z.SURFACE, parallax: 1, finish: true },
    ]
    : [
      { name: 'wall', z: Z.WALL, parallax: 1 },
      { name: 'play', z: Z.SURFACE, parallax: 1, finish: true },
    ];
  const stages = [];
  if (room.outdoor) stages.push(farStage(), midStage());
  stages.push(wallStage(room), solidStage(room), propStage(room));
  return bakeScene({ seed, view: [W, H], size: [RW, RH], layers, stages });
}

// ---- the far town: towers with spires and barred slits, a very few lit windows -----------------
function farStage() {
  return {
    name: 'far', paint(ctx) {
      const F = ctx.layers.far, rng = ctx.rng;
      const pb = F.brush({ z: Z.BG2, occ: 0 });
      // the far wall of the town
      paintSurface(F, shapeRect(0, Math.round(F.h * 0.66), F.w, F.h), formFlat(), { ramp: SLATE, body: 1, pattern: patternOf('courses', { cell: [30, 10], seed: 3 }) }, { z: Z.BG2 + 0.01 });
      let lamps = 0;
      for (let x = rng.int(-10, 20); x < F.w; x += rng.int(46, 92)) {
        const w = rng.int(16, 34), top = Math.round(F.h * rng.range(0.18, 0.5)), body = rng.int(1, 3);
        paintSurface(F, shapeRect(x, top, w, F.h - top), formFlat(), { ramp: SLATE, body, pattern: patternOf('courses', { cell: [w > 24 ? 12 : 9, 7], seed: x }) }, { z: Z.BG2 });
        const sh = Math.round(w * rng.range(0.9, 1.6));
        pb.tri(x - 2, top, x + w + 2, top, x + w / 2, top - sh, SLATE[Math.max(0, body - 1)]);
        // slit windows, some barred
        for (let y = top + 10; y < F.h * 0.62; y += rng.int(16, 26)) {
          const wx = x + Math.round(w / 2) - 1;
          if (lamps < 3 && rng.chance(0.06)) { F.brush({ z: Z.BG2, occ: 0, emis: 110 }).rect(wx, y, 3, 5, WARM[4]); F.brush({ z: Z.BG2, occ: 0, emis: 0 }); lamps++; }
          else pb.rect(wx, y, 3, 6, SLATE[0]);
        }
      }
    },
  };
}

// ---- the rampart: a crenellated wall with watchtowers, nearer and paler ------------------------
function midStage() {
  return {
    name: 'mid', paint(ctx) {
      const M = ctx.layers.mid, rng = ctx.rng;
      const top = Math.round(M.h * 0.5);
      paintSurface(M, shapeRect(0, top, M.w, M.h - top), formFlat(), { ramp: STONE, body: 2, pattern: patternOf('courses', { cell: [24, 9], seed: 5 }), wear: 0.3 }, { z: Z.BG1 });
      const pb = M.brush({ z: Z.BG1 - 0.01, occ: 0 });
      for (let x = 0; x < M.w; x += 14) pb.rect(x, top - 7, 8, 7, STONE[2]);
      for (let x = rng.int(40, 120); x < M.w; x += rng.int(170, 260)) {
        const tw = rng.int(26, 40), tt = top - rng.int(40, 80);
        paintSurface(M, shapeRect(x, tt, tw, M.h - tt), formRelief({ shape: shapeRect(x, tt, tw, M.h - tt), round: 6 }), { ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [13, 8], seed: x }), wear: 0.25 }, { z: Z.BG1 - 0.015 });
        for (let k = 0; k < tw; k += 8) pb.rect(x + k - 1, tt - 6, 6, 6, STONE[3]);
        pb.rect(x + tw / 2 - 2, tt + 12, 4, 9, STONE[0]);
        IRONBARS(pb, x + tw / 2 - 2, tt + 12, 4, 9);
      }
    },
  };
}

/** Iron bars over a window. */
function IRONBARS(pb, x, y, w, h) { for (let i = 1; i < w; i += 2) pb.rect(Math.round(x + i), y, 1, h, IRON[2]); }

// ---- the back wall: masonry indoors; house fronts with barred windows outdoors ----------------
function wallStage(room) {
  return {
    name: 'wall', paint(ctx) {
      const P = ctx.layers.wall, RW = room.w * TILE, RH = room.h * TILE, rng = ctx.rng;
      const pat = patternOf('courses', { cell: [26, 11], seed: 11 });
      if (!room.outdoor) {
        paintSurface(P, shapeRect(0, 0, RW, RH), formFlat(), { ramp: STONE, body: 2, pattern: pat, wear: 0.35, occ: 0 }, { z: Z.WALL });
        // pillars and the arches between them
        for (let x = 96; x < RW - 40; x += rng.int(150, 210)) {
          const s = shapeRect(x, 0, 22, RH);
          paintSurface(P, s, formRelief({ shape: s, round: 7 }), { ramp: STONE, body: 3, pattern: patternOf('courses', { cell: [22, 14], seed: x }), wear: 0.2, occ: 0 }, { z: Z.WALL - 0.03 });
        }
        // tall barred windows with nothing behind but dark
        for (let x = 40; x < RW - 40; x += rng.int(120, 190)) {
          const pb = P.brush({ z: Z.WALL + 0.02, occ: 0 });
          const wy = rng.int(70, 120);
          pb.rect(x, wy, 14, 40, STONE[0]); pb.ellipse(x + 7, wy, 7, 7, STONE[0]);
          const ib = P.brush({ z: Z.WALL - 0.02, occ: 0 }); IRONBARS(ib, x, wy - 4, 14, 44);
        }
      } else {
        // house fronts and towers of the sanctuary behind the street
        let x = rng.int(-20, 30);
        while (x < RW) {
          const w = rng.int(90, 170), top = rng.int(60, 150), floor = 19 * TILE;
          const s = shapeRect(x, top, w, floor - top + 8);
          paintSurface(P, s, formFlat(), { ramp: STONE, body: rng.int(2, 3), pattern: pat, wear: 0.4, occ: 0 }, { z: Z.WALL });
          // a pitched roof
          const rb = P.brush({ z: Z.WALL + 0.01, occ: 0 });
          rb.tri(x - 6, top, x + w + 6, top, x + w / 2, top - Math.round(w * 0.42), SLATE[1]);
          for (let k = 0; k < 4; k++) rb.rect(x - 6 + k * 3, top - 1 - k, w + 12 - k * 6, 1, SLATE[2]);
          // barred windows: every one dark (no one answers the door here)
          for (let wx = x + 14; wx < x + w - 16; wx += rng.int(28, 40)) {
            const wy = top + rng.int(16, 30);
            rb.rect(wx, wy, 10, 16, STONE[0]);
            IRONBARS(P.brush({ z: Z.WALL - 0.02, occ: 0 }), wx, wy, 10, 16);
            rb.rect(wx - 1, wy + 16, 12, 2, STONE[4]);
          }
          x += w + rng.int(8, 40);
        }
      }
    },
  };
}

// ---- what you stand on: pale stone masonry, slab ledges, bramble thorns -------------------------
function solidStage(room) {
  return {
    name: 'stone', paint(ctx) {
      const P = ctx.layers.play, RW = room.w * TILE, RH = room.h * TILE;
      const m = new Uint8Array(RW * RH);
      const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= room.w || ty >= room.h ? 0 : room.tiles[ty * room.w + tx]);
      for (let ty = 0; ty < room.h; ty++) for (let tx = 0; tx < room.w; tx++) {
        if (at(tx, ty) !== T.SOLID) continue;
        for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
          const px = tx * TILE + x, py = ty * TILE + y;
          // a broken underside: chip up to 3 px off the bottom of masses with air below
          if (at(tx, ty + 1) !== T.SOLID && ty + 1 < room.h && y >= TILE - 3 && (hash2(px >> 1, ty, 7) * 4 | 0) > TILE - 1 - y) continue;
          m[py * RW + px] = 1;
        }
      }
      const body = shapeMask(m, RW, RH);
      paintSurface(P, body, formRelief({ shape: body, round: 6, bumps: [[0.05, 2.2], [0.14, 0.9]] }),
        { ramp: STONE, body: 4, pattern: patternOf('courses', { cell: [30, 12], seed: 21 }), wear: 0.35, occ: 255, seed: 22 }, { z: Z.SURFACE });
      // the walkable tops: two px facing up, a worn step paler
      const crust = new Uint8Array(RW * RH);
      for (let ty = 0; ty < room.h; ty++) for (let tx = 0; tx < room.w; tx++) {
        if (at(tx, ty) !== T.SOLID || at(tx, ty - 1) === T.SOLID) continue;
        for (let x = 0; x < TILE; x++) for (let y = 0; y < 2; y++) crust[(ty * TILE + y) * RW + tx * TILE + x] = 1;
      }
      paintSurface(P, shapeMask(crust, RW, RH), formPlane({ pitch: 60 }), { ramp: STONE, body: 6, occ: 255 }, { z: Z.SURFACE, ztest: false });
      // one-way ledges: stone slabs on iron brackets
      for (let ty = 0; ty < room.h; ty++) {
        let tx = 0;
        while (tx < room.w) {
          if (at(tx, ty) !== T.ONEWAY) { tx++; continue; }
          let n = 0; while (at(tx + n, ty) === T.ONEWAY) n++;
          const s = shapeRect(tx * TILE, ty * TILE, n * TILE, 6);
          paintSurface(P, s, formRelief({ shape: s, round: 3 }), { ramp: STONE, body: 5, pattern: patternOf('courses', { cell: [20, 6], seed: tx }), occ: 200 }, { z: Z.SURFACE });
          const ib = P.brush({ z: Z.SURFACE + 0.01, occ: 0 });
          for (const bx of [tx * TILE + 6, (tx + n) * TILE - 8]) { ib.rect(bx, ty * TILE + 6, 2, 8, IRON[2]); ib.line(bx, ty * TILE + 13, bx + (bx > tx * TILE + 8 ? 6 : -6) * 0 + 5, ty * TILE + 6, IRON[1], 1); }
          tx += n;
        }
      }
      // thorns: pale bramble, sharp and dry
      const tb = P.brush({ z: Z.SURFACE - 0.02, occ: 0 });
      for (let ty = 0; ty < room.h; ty++) for (let tx = 0; tx < room.w; tx++) {
        if (at(tx, ty) !== T.THORNS) continue;
        for (let k = 0; k < 4; k++) {
          const bx = tx * TILE + 2 + k * 4 + Math.round(hash2(tx, k, 3) * 2), by = (ty + 1) * TILE, hgt = 8 + Math.round(hash2(tx, k, 9) * 9);
          const lean = Math.round((hash2(k, tx, 5) - 0.5) * 6);
          tb.line(bx, by, bx + lean, by - hgt, THORN[2], 2);
          tb.line(bx + lean, by - hgt, bx + lean, by - hgt - 3, THORN[4], 1);
          for (let j = 4; j < hgt; j += 4) tb.put(bx + Math.round(lean * j / hgt) + (j % 8 ? 2 : -2), by - j, THORN[3]);
        }
      }
    },
  };
}

// ---- the shrine and the shortcut door, baked where they stand ----------------------------------
function propStage(room) {
  return {
    name: 'props', paint(ctx) {
      const P = ctx.layers.play;
      for (const d of room.ents) {
        if (d.type === 'shrine') {
          const x = d.x, y = d.y;
          const base = shapeRect(x - 14, y - 8, 28, 8);
          paintSurface(P, base, formRelief({ shape: base, round: 3 }), { ramp: STONE, body: 5, occ: 0 }, { z: Z.PROP });
          const col = shapeRect(x - 8, y - 26, 16, 18);
          paintSurface(P, col, formRelief({ shape: col, round: 4 }), { ramp: STONE, body: 6, pattern: patternOf('courses', { cell: [16, 6], seed: 4 }), occ: 0 }, { z: Z.PROP });
          // a small hooded figure, hands cupped round a flame: the keeper of the place
          const pb = P.brush({ z: Z.PROP - 0.02, occ: 0 });
          pb.ellipse(x, y - 36, 6, 10, LINEN[2]); pb.disc(x, y - 46, 4, LINEN[3]); pb.rect(x - 3, y - 44, 6, 3, LINEN[1]);
          pb.rect(x - 4, y - 33, 8, 3, LINEN[1]);
          // candles
          for (const cx of [x - 11, x + 11]) { pb.rect(cx - 1, y - 14, 3, 6, LINEN[3]); P.brush({ z: Z.PROP - 0.03, occ: 0, emis: 120 }).rect(cx, y - 17, 1, 3, WARM[5]); P.brush({ z: Z.PROP - 0.03, occ: 0, emis: 0 }); }
          P.brush({ z: Z.PROP - 0.03, occ: 0, emis: 110 }).rect(x - 1, y - 33, 3, 2, WARM[6]); P.brush({ z: Z.PROP, occ: 0, emis: 0 });
        } else if (d.type === 'door') {
          const x = d.x, y = d.y;
          const pb = P.brush({ z: Z.WALL - 0.04, occ: 0 });
          // arch frame
          const fr = shapeRect(x - 16, y - 46, 32, 46);
          paintSurface(P, fr, formRelief({ shape: fr, round: 4 }), { ramp: STONE, body: 5, pattern: patternOf('courses', { cell: [10, 8], seed: 8 }), occ: 0 }, { z: Z.WALL - 0.05 });
          // the door: dark oak in iron bands
          const db = P.brush({ z: Z.WALL - 0.06, occ: 0 });
          db.rect(x - 11, y - 38, 22, 38, BELL[1]); db.ellipse(x, y - 38, 11, 6, BELL[1]);
          for (let k = -8; k <= 8; k += 4) db.rect(x + k, y - 40, 1, 40, BELL[0]);
          for (const by of [y - 30, y - 12]) db.rect(x - 11, by, 22, 2, IRON[2]);
          db.rect(x + 6, y - 20, 2, 3, IRON[3]);
          void pb;
        } else if (d.type === 'relic') {
          // a dais with a carved bell
          const pb = P.brush({ z: Z.PROP, occ: 0 });
          pb.rect(d.x - 10, d.y - 4, 20, 4, STONE[6]);
        }
      }
    },
  };
}
