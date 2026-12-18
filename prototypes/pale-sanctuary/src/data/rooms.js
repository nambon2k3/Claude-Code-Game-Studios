// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// The region's rooms as data: tiles, entities and exits. No drawing, no logic.
// Godot port: each room is a scene (TileMap layer + entity nodes + Area2D exits); `world` is the
// room's place on the region map (in tiles), used for the map screen.
//
// PROPOSED: every room name, entity name and lore line here is a slice proposal, not canon.

/** Tile size in art px. */
export const TILE = 16;
/** Rows in every room (368 px; the view is 360 px tall). */
export const ROOM_ROWS = 23;

/** Tile kinds. */
export const T = { EMPTY: 0, SOLID: 1, ONEWAY: 2, THORNS: 3 };

/**
 * Make an empty room.
 * @param {string} id @param {string} name @param {number} w width in tiles
 * @param {{ outdoor?: boolean, world: [number, number] }} o
 */
function room(id, name, w, o) {
  return { id, name, w, h: ROOM_ROWS, tiles: new Uint8Array(w * ROOM_ROWS), ents: /** @type {any[]} */ ([]),
    exits: /** @type {any[]} */ ([]), outdoor: !!o.outdoor, world: o.world };
}
/** Fill a tile rectangle. @param {any} r */
function fill(r, x, y, w, h, t) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < r.w && j < r.h) r.tiles[j * r.w + i] = t;
}
/** An entity standing on tile row `ty` (its feet at ty·TILE), centred on column tx. */
function ent(r, type, tx, ty, extra = {}) { r.ents.push({ type, x: tx * TILE + TILE / 2, y: ty * TILE, ...extra }); }
/**
 * An exit: crossing the room's edge on `side` inside rows [r0, r1] (or columns for top/bottom) leads to `to`,
 * arriving with feet at tile (tx, ty).
 */
function exit(r, side, a0, a1, to, tx, ty) { r.exits.push({ side, a0, a1, to, x: tx * TILE + TILE / 2, y: ty * TILE }); }

const { SOLID, ONEWAY, THORNS, EMPTY } = T;

// ---- R1 The Outer Gate: the first minute -------------------------------------------------------
const R1 = room('gate', 'The Outer Gate', 60, { outdoor: true, world: [0, 0] });
fill(R1, 0, 19, 60, 4, SOLID);
fill(R1, 0, 0, 2, 19, SOLID);            // the shut outer gate behind you
fill(R1, 58, 0, 2, 14, SOLID);
fill(R1, 11, 16, 6, 1, SOLID);           // the ledge with the first brazier
fill(R1, 24, 17, 6, 2, SOLID);
fill(R1, 40, 16, 4, 3, SOLID);
ent(R1, 'start', 4, 19);
ent(R1, 'eyes', 21, 19);                 // a lurker that only watches, then flees the first brazier
ent(R1, 'brazier', 14, 16, { id: 'gate-1' });
ent(R1, 'acolyte', 34, 19);
ent(R1, 'brazier', 42, 16, { id: 'gate-2' });
ent(R1, 'crawler', 49, 19);
ent(R1, 'door', 54, 19, { id: 'cloister-door', side: 'far' });   // barred from the other side
ent(R1, 'hint', 6, 19, { text: 'Strike a cold brazier to light it.', w: 6 * TILE, key: 'brazier' });
exit(R1, 'right', 14, 18, 'chasm', 3, 19);

// ---- R2 The Chasm Lip: shrine, the lock you remember, and the way down -------------------------
const R2 = room('chasm', 'The Chasm Lip', 54, { outdoor: true, world: [60, 0] });
fill(R2, 0, 19, 28, 4, SOLID);
fill(R2, 0, 0, 2, 14, SOLID);
fill(R2, 20, 19, 3, 4, EMPTY);           // broken floor: a one-way drop into the cloister
fill(R2, 28, 21, 8, 1, THORNS);          // the chasm: 8 tiles, too wide to jump
fill(R2, 28, 22, 8, 1, SOLID);
fill(R2, 36, 18, 18, 5, SOLID);          // the far side, one tile higher
fill(R2, 38, 13, 4, 1, SOLID);           // the wind-carved ledge
fill(R2, 52, 0, 2, 13, SOLID);
ent(R2, 'brazier', 5, 19, { id: 'chasm-1' });
ent(R2, 'shrine', 11, 19, { id: 'shrine' });
ent(R2, 'brazier', 26, 19, { id: 'chasm-2' });
ent(R2, 'crawler', 41, 18);
ent(R2, 'brazier', 46, 18, { id: 'chasm-3' });
ent(R2, 'acolyte', 49, 18);
ent(R2, 'hint', 25, 19, { text: 'Too far to leap.', w: 3 * TILE, key: 'chasm', needsNot: 'dash' });
ent(R2, 'hint', 19, 19, { text: 'The floor is broken here.', w: 2 * TILE, key: 'drop', needsNot: 'dash' });
exit(R2, 'left', 14, 18, 'gate', 57, 19);
exit(R2, 'bottom', 20, 22, 'cloister', 21, 3);
exit(R2, 'right', 13, 17, 'walk', 3, 18);

// ---- R3 The Lower Cloister: dark, crawlers, the shortcut's far side ---------------------------
const R3 = room('cloister', 'The Lower Cloister', 70, { world: [59, 23] });
fill(R3, 0, 0, 70, 2, SOLID);
fill(R3, 20, 0, 3, 2, EMPTY);            // the hole you fell through
fill(R3, 0, 19, 70, 4, SOLID);
fill(R3, 0, 2, 2, 17, SOLID);
fill(R3, 68, 2, 2, 12, SOLID);
fill(R3, 30, 2, 12, 7, SOLID);           // a low, heavy vault
fill(R3, 14, 16, 4, 1, ONEWAY);
fill(R3, 44, 17, 3, 2, SOLID);
fill(R3, 50, 16, 5, 1, ONEWAY);
fill(R3, 56, 13, 5, 1, ONEWAY);
ent(R3, 'door', 5, 19, { id: 'cloister-door', side: 'near' });   // the bar is on this side
ent(R3, 'brazier', 12, 19, { id: 'cloister-1' });
ent(R3, 'crawler', 26, 19);
ent(R3, 'brazier', 37, 19, { id: 'cloister-2' });
ent(R3, 'beast', 33, 19);                // the Forsaken Beast prowls under the low vault (PROPOSED)
ent(R3, 'crawler', 41, 19);
ent(R3, 'crawler', 53, 19);
ent(R3, 'brazier', 58, 13, { id: 'cloister-3' });
ent(R3, 'acolyte', 62, 19);
exit(R3, 'right', 14, 18, 'hall', 3, 19);

// ---- R4 The Bell Hall: the Bell-Warden guards the dash -------------------------------------------
const R4 = room('hall', 'The Bell Hall', 42, { world: [129, 23] });
fill(R4, 0, 0, 42, 2, SOLID);
fill(R4, 0, 19, 42, 4, SOLID);
fill(R4, 0, 2, 2, 12, SOLID);
fill(R4, 40, 2, 2, 17, SOLID);
fill(R4, 34, 17, 6, 2, SOLID);           // the relic's dais
ent(R4, 'brazier', 6, 19, { id: 'hall-1' });
ent(R4, 'brazier', 30, 19, { id: 'hall-2' });
ent(R4, 'warden', 24, 19, { id: 'bell-warden' });
ent(R4, 'relic', 37, 17, { id: 'dash' });
exit(R4, 'left', 14, 18, 'cloister', 66, 19);

// ---- R5 The Watch Walk: across the chasm, the lore, a second dash gap ----------------------------
const R5 = room('walk', 'The Watch Walk', 66, { outdoor: true, world: [114, 0] });
fill(R5, 0, 18, 16, 5, SOLID);
fill(R5, 0, 0, 2, 13, SOLID);
fill(R5, 16, 21, 4, 1, THORNS);
fill(R5, 16, 22, 4, 1, SOLID);
fill(R5, 20, 18, 12, 5, SOLID);
fill(R5, 21, 15, 3, 1, ONEWAY);
fill(R5, 25, 12, 5, 1, SOLID);           // the watch ledge with the note
fill(R5, 32, 18, 12, 5, SOLID);
fill(R5, 44, 21, 7, 1, THORNS);          // seven tiles: a dash gap
fill(R5, 44, 22, 7, 1, SOLID);
fill(R5, 51, 18, 15, 5, SOLID);
fill(R5, 64, 0, 2, 13, SOLID);
ent(R5, 'brazier', 8, 18, { id: 'walk-1' });
ent(R5, 'crawler', 13, 18);
ent(R5, 'note', 27, 12, { id: 'vigil-note' });
ent(R5, 'acolyte', 29, 18);
ent(R5, 'brazier', 36, 18, { id: 'walk-2' });
ent(R5, 'crawler', 41, 18);
ent(R5, 'brazier', 55, 18, { id: 'walk-3' });
ent(R5, 'acolyte', 60, 18);
exit(R5, 'left', 13, 17, 'chasm', 51, 18);
exit(R5, 'right', 13, 17, 'belfry', 3, 19);

// ---- R6 The Belfry of the Pale Bell: the Blessed Host --------------------------------------------
const R6 = room('belfry', 'The Belfry of the Pale Bell', 40, { world: [180, 0] });
fill(R6, 0, 0, 40, 2, SOLID);
fill(R6, 0, 19, 40, 4, SOLID);
fill(R6, 0, 2, 2, 12, SOLID);
fill(R6, 38, 2, 2, 17, SOLID);
fill(R6, 4, 16, 5, 1, ONEWAY);
fill(R6, 31, 16, 5, 1, ONEWAY);
ent(R6, 'brazier', 8, 19, { id: 'belfry-1', arena: true });
ent(R6, 'brazier', 6, 16, { id: 'belfry-2', arena: true });
ent(R6, 'brazier', 33, 16, { id: 'belfry-3', arena: true });
ent(R6, 'brazier', 31, 19, { id: 'belfry-4', arena: true });
ent(R6, 'boss', 26, 19, { id: 'pale-bell' });
ent(R6, 'gate', 1, 19, { id: 'arena-gate' });
exit(R6, 'left', 14, 18, 'walk', 62, 18);

/** Every room by id. */
export const ROOMS = Object.fromEntries([R1, R2, R3, R4, R5, R6].map((r) => [r.id, r]));
/** The room the slice starts in. */
export const FIRST_ROOM = 'gate';

/** Tile kind at tile (tx, ty); outside the room is solid at the sides of no exit, else empty. @param {any} r */
export function tileAt(r, tx, ty) {
  if (ty < 0) return EMPTY;
  if (ty >= r.h) return EMPTY;
  if (tx < 0 || tx >= r.w) return EMPTY;
  return r.tiles[ty * r.w + tx];
}

/** The lore collectible's text. PROPOSED: not canon until reviewed. */
export const LORE = {
  'vigil-note': {
    title: 'Vigil Note',
    lines: [
      'Keep the lamps lit, the Warden says,',
      'and the dark will keep its promise.',
      'My son went out past the lamps.',
      'The Warden says the dark took him',
      'because I doubted. I will not doubt again.',
      'I have stopped sleeping. I am safer awake.',
    ],
  },
};
