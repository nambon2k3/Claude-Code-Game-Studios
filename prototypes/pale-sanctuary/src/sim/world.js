// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// The region's rules: rooms and exits, braziers, the shrine, the shortcut door, the relic, the lore,
// combat resolution, death and the win. Pure logic over plain data; it emits events the view and the
// sound read. No drawing here.
// Godot port: World.gd (autoload: progress + save) + Room.gd (per room scene) + a signal per event.

import { tune, seedRng } from '../tune.js';
import { ROOMS, FIRST_ROOM, TILE } from '../data/rooms.js';
import { overlap, boxOf } from './physics.js';
import { createHero, updateHero, attackActive, attackBox, hurtHero } from './player.js';
import { createAcolyte, createCrawler, createWarden, createBeast, createBoss, updateEnemy, damageEnemy, hurtBox } from './enemies.js';

/** A fresh run of the slice. @param {number} seed */
export function createWorld(seed) {
  seedRng(seed);
  const start = ROOMS[FIRST_ROOM].ents.find((e) => e.type === 'start');
  const w = {
    t: 0, roomId: FIRST_ROOM, room: ROOMS[FIRST_ROOM],
    hero: createHero(start.x, start.y),
    enemies: /** @type {any[]} */ ([]), braziers: /** @type {any[]} */ ([]), props: /** @type {any[]} */ ([]), shocks: /** @type {any[]} */ ([]),
    events: /** @type {any[]} */ ([]),
    progress: {
      dash: false, lit: new Set(), doors: new Set(), dead: new Set(), note: false,
      visited: new Set([FIRST_ROOM]), shrine: { room: FIRST_ROOM, x: start.x, y: start.y, rested: false }, hints: new Set(),
    },
    deaths: 0, won: false, wonT: 0,
    toast: { text: '', t: 0, sub: '' },
    lore: /** @type {any} */ (null),          // the open lore panel
    moment: /** @type {any} */ (null),        // the new-move moment
    fade: { t: 0, phase: 'none', then: /** @type {any} */ (null) },
    bossFight: false, prompt: '',
  };
  loadRoom(w, FIRST_ROOM);
  // a designer's start: ?room=<id> begins there (at its first exit's arrival), ?dash=1 gives the dash
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  const rid = q && q.get('room');
  if (rid && ROOMS[rid]) {
    const into = Object.values(ROOMS).flatMap((r) => r.exits).find((x) => x.to === rid);
    loadRoom(w, rid); if (into) { w.hero.body.x = into.x; w.hero.body.y = into.y; w.hero.safe = { x: into.x, y: into.y }; }
  }
  if (q && q.get('dash') === '1') w.progress.dash = true;
  return w;
}

/** Emit an event for the view and the sound. @param {any} w */
function emit(w, type, e = {}) { w.events.push({ type, ...e }); }

/** Build a room's live entities from its data and the progress so far. @param {any} w @param {string} id */
export function loadRoom(w, id) {
  const room = ROOMS[id], P = w.progress;
  w.roomId = id; w.room = room; P.visited.add(id);
  w.enemies = []; w.braziers = []; w.props = []; w.shocks = []; w.bossFight = false;
  for (const d of room.ents) {
    switch (d.type) {
      case 'acolyte': w.enemies.push(createAcolyte(d.x, d.y)); break;
      case 'crawler': w.enemies.push(createCrawler(d.x, d.y)); break;
      case 'eyes': if (!P.lit.has('gate-1')) w.enemies.push(createCrawler(d.x, d.y, true)); break;
      case 'beast': w.enemies.push(createBeast(d.x, d.y)); break;
      case 'warden': if (!P.dead.has(d.id)) w.enemies.push(createWarden(d.x, d.y, d.id)); break;
      case 'boss': if (!P.dead.has(d.id)) w.enemies.push(createBoss(d.x, d.y, d.id)); break;
      case 'brazier': w.braziers.push({ id: d.id, x: d.x, y: d.y, lit: P.lit.has(d.id) || (d.arena && P.dead.has('pale-bell')), arena: !!d.arena, flicker: 0, litT: 9 }); break;
      default: w.props.push({ ...d, t: 0 });
    }
  }
}

/** The lit brazier whose protecting light covers (x, y), or null. @param {any} w */
export function litAt(w, x, y) {
  const r = tune.brazier_radius * 0.6;
  for (const z of w.braziers) if (z.lit && Math.hypot(z.x - x, (z.y - 14) - y) < r) return z;
  return null;
}

/** Solid boxes that are not tiles: the arena gate while the fight is on. @param {any} w */
function wallsOf(w) {
  const out = [];
  for (const p of w.props) if (p.type === 'gate' && p.closed) out.push({ x: 0, y: 14 * TILE, w: 2 * TILE, h: 5 * TILE });
  return out;
}

/** Show a line at the bottom of the screen. @param {any} w */
function toast(w, text, sub = '', t = 3) { w.toast = { text, sub, t }; }

/**
 * One fixed tick of the whole slice.
 * @param {any} w @param {import('./player.js').Controls} c @param {number} dt
 */
export function stepWorld(w, c, dt) {
  w.events.length = 0;
  w.t += dt;
  w.toast.t = Math.max(0, w.toast.t - dt);
  // ---- screens that hold the world still ----
  if (w.fade.phase !== 'none') return stepFade(w, dt);
  if (w.lore) { if (w.lore.t > 0.3 && (c.attack || c.jump || c.interact || c.upP)) w.lore = null; else w.lore.t += dt; return; }
  if (w.moment) { w.moment.t += dt; if (w.moment.t >= 2.4 || (w.moment.t > 1.0 && (c.attack || c.jump || c.interact))) w.moment = null; return; }
  if (w.won) { w.wonT += dt; return; }

  const hero = w.hero, P = w.progress, walls = wallsOf(w);
  const ctx = {
    room: w.room, hero, walls, braziers: w.braziers, lanternR: tune.lantern_radius,
    emit: (type, e) => emit(w, type, e), litAt: (x, y) => litAt(w, x, y),
    addShock: (x, y, dir, speed) => w.shocks.push({ x, y, dir, speed, t: 0 }),
    addEnemy: (e) => w.enemies.push(e), canDash: P.dash,
  };
  updateHero(hero, c, dt, ctx);
  const hb = boxOf(hero.body);

  // ---- thorns: hurt, then back to the last firm ground ----
  if (w.events.some((e) => e.type === 'thorns') && hero.state !== 'dead') {
    hero.iframes = 0;
    hurtHero(hero, 1, hero.body.x);
    if (hero.state !== 'dead') { hero.body.x = hero.safe.x; hero.body.y = hero.safe.y; hero.body.vx = hero.body.vy = 0; hero.hurtT = 0.3; hero.iframes = tune.hurt_iframes; }
    emit(w, 'hurt', { x: hero.body.x, y: hero.body.y, thorns: true });
  }

  // ---- enemies ----
  for (const e of w.enemies) updateEnemy(e, ctx, dt);

  // ---- the blade ----
  if (attackActive(hero)) {
    const ab = attackBox(hero);
    for (const e of w.enemies) {
      if (e.dead || e.gone || hero.hitSet.has(e) || !overlap(ab, hurtBox(e))) continue;
      const r = damageEnemy(e, tune.blade_damage, hero.body.x, hero.aim);
      if (r === 'none') continue;
      hero.hitSet.add(e);
      const hx = Math.max(ab.x, e.body.x - e.body.hw), hy = e.body.y - e.body.h / 2;
      if (r === 'blocked') {
        emit(w, 'blocked', { x: hx, y: hy });
        hero.body.vx = -hero.face * tune.self_recoil * 1.6;
      } else {
        emit(w, r === 'kill' ? 'kill' : 'hit', { x: hx, y: hy, kind: e.kind, heavy: e.kind === 'boss' || e.kind === 'warden' });
        if (hero.aim > 0) { hero.body.vy = -tune.pogo_speed; hero.airDash = true; }
        else if (hero.aim === 0) hero.body.vx = -hero.face * tune.self_recoil;
        if (r === 'kill' && e.kind === 'warden') { P.dead.add(e.id); toast(w, 'The Bell-Warden falls.', 'Something waits on the dais.'); }
        if (r === 'kill' && e.kind === 'boss') { emit(w, 'bossFall', { x: e.body.x, y: e.body.y }); }
      }
    }
    // strike a cold brazier to light it
    for (const z of w.braziers) {
      if (z.lit || hero.hitSet.has(z)) continue;
      if (overlap(ab, { x: z.x - 8, y: z.y - 24, w: 16, h: 24 })) {
        hero.hitSet.add(z); z.lit = true; z.litT = 0; z.flicker = 0;
        if (!z.arena) P.lit.add(z.id);
        emit(w, 'brazier', { x: z.x, y: z.y - 20 });
        if (!P.hints.has('brazier-lit')) { P.hints.add('brazier-lit'); toast(w, 'The light holds. The dark draws back.'); }
      }
    }
    // strike the bar of the shortcut door from its near side
    for (const p of w.props) {
      if (p.type === 'door' && p.side === 'near' && !P.doors.has(p.id) && !hero.hitSet.has(p) && overlap(ab, { x: p.x - 12, y: p.y - 34, w: 24, h: 34 })) {
        hero.hitSet.add(p); openDoor(w, p);
      }
    }
  }
  for (const z of w.braziers) z.litT += dt;

  // ---- enemy attacks, contact, shocks ----
  if (hero.state !== 'dead') {
    for (const e of w.enemies) {
      if (e.dead || e.gone) continue;
      if (e.attack && overlap(e.attack, hb)) { if (hurtHero(hero, e.attack.dmg, e.body.x)) emit(w, 'hurt', { x: hero.body.x, y: hero.body.y }); }
      else if (e.contact && overlap(hurtBox(e), hb)) { if (hurtHero(hero, e.contact, e.body.x)) emit(w, 'hurt', { x: hero.body.x, y: hero.body.y }); }
    }
    for (const s of w.shocks) {
      const sb = { x: s.x - 7, y: s.y - 12, w: 14, h: 12 };
      if (overlap(sb, hb) && hurtHero(hero, 1, s.x - s.dir * 10)) emit(w, 'hurt', { x: hero.body.x, y: hero.body.y });
    }
  }
  for (const s of w.shocks) { s.t += dt; s.x += s.dir * s.speed * dt; }
  w.shocks = w.shocks.filter((s) => s.t < 1.1 && s.x > 0 && s.x < w.room.w * TILE);
  w.enemies = w.enemies.filter((e) => !(e.dead && e.kind !== 'boss') && !e.gone);

  // ---- the boss fight ----
  const boss = w.enemies.find((e) => e.kind === 'boss');
  if (boss && boss.state === 'intro' && !w.bossFight) {
    w.bossFight = true;
    for (const p of w.props) if (p.type === 'gate') p.closed = true;
    for (const z of w.braziers) { z.lit = true; z.litT = 0; }
    toast(w, 'The Hollow Warden', 'A Blessed Host', 3);
  }
  if (boss && w.events.some((e) => e.type === 'roar')) toast(w, 'The lamps go out.', 'Strike the braziers to drag him into the light.', 4);
  if (boss && boss.dead && !w.won) {
    P.dead.add(boss.id); w.won = true; w.wonT = 0;
    for (const z of w.braziers) z.lit = true;
    for (const p of w.props) if (p.type === 'gate') p.closed = false;
  }

  // ---- props: shrine, door, relic, note, hints, the arena gate ----
  w.prompt = '';
  for (const p of w.props) {
    p.t += dt;
    const near = Math.abs(p.x - hero.body.x) < (p.w || 20) && Math.abs(p.y - hero.body.y) < 30;
    if (!near || hero.state === 'dead') continue;
    if (p.type === 'shrine') {
      w.prompt = 'Up: rest at the shrine';
      if (c.upP || c.interact) rest(w, p);
    } else if (p.type === 'door') {
      const open = P.doors.has(p.id);
      if (open) { w.prompt = 'Up: go through'; if (c.upP || c.interact) throughDoor(w, p); }
      else if (p.side === 'far') { w.prompt = 'Barred from the other side.'; }
      else { w.prompt = 'Up or strike: lift the bar'; if (c.upP || c.interact) openDoor(w, p); }
    } else if (p.type === 'relic') {
      if (!P.dead.has('bell-warden')) w.prompt = 'An iron grille guards it.';
      else if (!P.dash) { P.dash = true; w.moment = { t: 0, name: 'DASH', how: 'C, Shift or L', what: 'Through attacks. Across gaps. In the air once.' }; emit(w, 'newMove', { x: p.x, y: p.y }); }
    } else if (p.type === 'note') {
      w.prompt = 'Up: read the note';
      if (c.upP || c.interact) { w.lore = { id: p.id, t: 0 }; if (!P.note) { P.note = true; emit(w, 'lore', { x: p.x, y: p.y }); } }
    } else if (p.type === 'hint') {
      if (p.needsNot && P[p.needsNot]) continue;
      if (!P.hints.has(p.key)) { P.hints.add(p.key); toast(w, p.text); }
    }
  }

  // ---- exits ----
  const b = hero.body, R = w.room;
  for (const x of R.exits) {
    const tyFeet = Math.floor((b.y - 1) / TILE), txMid = Math.floor(b.x / TILE);
    const hit = (x.side === 'right' && b.x > R.w * TILE && tyFeet >= x.a0 && tyFeet <= x.a1)
      || (x.side === 'left' && b.x < 0 && tyFeet >= x.a0 && tyFeet <= x.a1)
      || (x.side === 'bottom' && b.y - b.h > R.h * TILE && txMid >= x.a0 - 1 && txMid <= x.a1 + 1);
    if (hit) { startFade(w, { room: x.to, x: x.x, y: x.y, keepV: x.side === 'bottom' }); return; }
  }
  // fell out of a room with no exit there: back to firm ground
  if (b.y - b.h > R.h * TILE + 40 || b.x < -40 || b.x > R.w * TILE + 40) { b.x = hero.safe.x; b.y = hero.safe.y; b.vx = b.vy = 0; }

  // ---- death: back to the shrine, nothing lost ----
  if (hero.state === 'dead' && hero.deadT > 1.1) {
    w.deaths++;
    const s = P.shrine;
    startFade(w, { room: s.room, x: s.x, y: s.y, respawn: true });
  }
}

/** Rest at the shrine: heal, keep your place, the room's ordinary enemies return. @param {any} w @param {any} p */
function rest(w, p) {
  const P = w.progress, h = w.hero;
  h.hp = tune.hero_hp;
  P.shrine = { room: w.roomId, x: p.x, y: p.y, rested: true };
  emit(w, 'rest', { x: p.x, y: p.y - 30 });
  toast(w, 'You rest. The shrine will keep your place.', 'Health restored.');
  const keep = { x: h.body.x, y: h.body.y };
  loadRoom(w, w.roomId); h.body.x = keep.x; h.body.y = keep.y;
}

/** Lift the shortcut door's bar. @param {any} w @param {any} p */
function openDoor(w, p) {
  w.progress.doors.add(p.id);
  emit(w, 'door', { x: p.x, y: p.y - 20 });
  toast(w, 'The bar falls. A way back to the gate.', 'Up at the door to go through.');
}

/** Go through an open shortcut door to its other end. @param {any} w @param {any} p */
function throughDoor(w, p) {
  for (const id of Object.keys(ROOMS)) {
    if (id === w.roomId) continue;
    const d = ROOMS[id].ents.find((e) => e.type === 'door' && e.id === p.id);
    if (d) { startFade(w, { room: id, x: d.x, y: d.y }); return; }
  }
}

/** Fade to black, change room, fade back in. @param {any} w @param {any} then */
function startFade(w, then) { w.fade = { t: 0, phase: 'out', then }; }

function stepFade(w, dt) {
  const f = w.fade;
  f.t += dt;
  if (f.phase === 'out' && f.t >= (f.then.respawn ? 0.6 : 0.18)) {
    const h = w.hero, keepVy = f.then.keepV ? h.body.vy : 0;
    loadRoom(w, f.then.room);
    if (f.then.respawn) {
      const face = h.face;
      w.hero = createHero(f.then.x, f.then.y); w.hero.face = face; w.hero.iframes = 1;
      toast(w, w.progress.shrine.rested ? 'You wake at the shrine.' : 'You wake at the gate.', 'Nothing was lost.');
      emit(w, 'respawn', {});
    } else {
      h.body.x = f.then.x; h.body.y = f.then.y; h.body.vx = 0; h.body.vy = keepVy; h.safe = { x: f.then.x, y: f.then.y };
      if (f.then.keepV) h.safe = { x: f.then.x, y: 19 * TILE };
    }
    emit(w, 'room', { id: f.then.room });
    f.phase = 'in'; f.t = 0;
  } else if (f.phase === 'in' && f.t >= 0.22) { f.phase = 'none'; f.t = 0; }
}

/** How dark the fade is now, 0..1. @param {any} w */
export function fadeAmount(w) {
  const f = w.fade;
  if (f.phase === 'out') return Math.min(1, f.t / (f.then.respawn ? 0.6 : 0.18));
  if (f.phase === 'in') return Math.max(0, 1 - f.t / 0.22);
  return 0;
}
