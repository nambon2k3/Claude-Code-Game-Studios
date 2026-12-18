// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// Enemy state machines: Hushed Acolyte, Shadow-crawler (and the watching eyes), Bell-Warden (elite), the Forsaken
// Beast, and the Blessed Host, the Hollow Warden (boss, two phases). Plain data + update functions.
// Godot port: one script per enemy with a `match state:` block; `ctx` is the room's API.
//
// PROPOSED: names, behaviours and the boss's phases are slice proposals, not canon.

import { tune, rng } from '../tune.js';
import { makeBody, moveBody, groundAt } from './physics.js';
import { TILE } from '../data/rooms.js';

/**
 * What an enemy may ask of its room each tick.
 * @typedef {{ room: any, hero: any, emit: (type: string, e?: any) => void, litAt: (x: number, y: number) => any,
 *   lanternR: number, addShock: (x: number, y: number, dir: number, speed: number) => void,
 *   addEnemy: (e: any) => void, braziers: any[], walls: any[] }} EnemyCtx
 */

const base = (kind, x, y, hw, h, hp, extra = {}) => ({
  kind, body: makeBody(x, y, hw, h), hp, maxHp: hp, face: -1, state: 'idle', t: 0, flash: 0, kbT: 0,
  dead: false, gone: false, home: x, attack: /** @type {any} */ (null), contact: 0, tangible: true, seen: 1, ...extra,
});

/** A Hushed Acolyte at (x, y). */
export function createAcolyte(x, y) { return base('acolyte', x, y, 6, 27, tune.acolyte_hp, { state: 'patrol', face: -1 }); }
/** A Shadow-crawler at (x, y); passive: it only watches (the eyes of the first minute). */
export function createCrawler(x, y, passive = false) {
  return base(passive ? 'eyes' : 'crawler', x, y, 8, 12, passive ? 99 : tune.crawler_hp, { state: 'lurk', restT: 0.8, burnT: 0, side: 1, passive, blink: rng() * 3 });
}
/** The Bell-Warden (elite) at (x, y). */
export function createWarden(x, y, id) { return base('warden', x, y, 12, 40, tune.warden_hp, { id, state: 'idle', bashCd: 0 }); }
/** The Forsaken Beast at (x, y): a hunched clawed prowler (refer/enemy/The Forsaken Beast). PROPOSED. */
export function createBeast(x, y) { return base('beast', x, y, 9, 26, tune.beast_hp, { state: 'idle', walkD: 0 }); }

/** The share of the swipe (0..1 of beast_swipe) in which the claw box is live: the claw passes in front from the
 * sheet's F4 (the low lunge) to F6 (the crescent). The drawn keys (view/beast.js) sit at 0.2, 0.55 and 0.85. */
export const BEAST_HIT = [0.15, 0.85];
/** The box the Beast's claw sweeps in its swipe, world px: in front of it, from the ground to above its head.
 * @param {any} e */
export function beastClawBox(e) {
  const b = e.body, w = tune.beast_claw_w;
  return { x: e.face > 0 ? b.x + 2 : b.x - 2 - w, y: b.y - tune.beast_claw_h, w, h: tune.beast_claw_h, dmg: 1 };
}

/** The boss's attack boxes, world px (the numbers of the slice's first boss, kept as they were tested). The view's
 * QA checks the spear tip against these same functions. @param {any} e */
export const bossSweepBox = (e) => { const b = e.body; return { x: e.face > 0 ? b.x - 6 : b.x - 82, y: b.y - 46, w: 88, h: 44, dmg: 1 }; };
/** @param {any} e */
export const bossLandBox = (e) => { const b = e.body; return { x: b.x - 30, y: b.y - 20, w: 60, h: 20, dmg: 1 }; };
/** @param {any} e */
export const bossStrikeBox = (e) => { const b = e.body; return { x: e.face > 0 ? b.x - 4 : b.x - 76, y: b.y - 48, w: 80, h: 46, dmg: 1 }; };
/** while each box is live, s from the start of its state */
export const BOSS_LIVE = { sweep: 0.16, land: 0.1, strike: 0.2 };

/** The Blessed Host, the Hollow Warden (refer/enemy/boss_The Hollow Warden), at (x, y). */
export function createBoss(x, y, id) {
  return base('boss', x, y, 13, 54, tune.boss_hp, { id, state: 'wait', phase: 1, snuffT: 0, snuffing: /** @type {any} */ (null), spot: x, rest: 0.6, vyAir: 0 });
}

/** The box the blade must touch to hit this enemy. @param {any} e */
export function hurtBox(e) { const b = e.body; return { x: b.x - b.hw, y: b.y - b.h, w: b.hw * 2, h: b.h }; }

const sign = (v) => (v < 0 ? -1 : 1);
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));

/**
 * The blade (or a strike) lands on an enemy.
 * @param {any} e @param {number} dmg @param {number} fromX the hero's x @param {number} aim -1 up, 0 side, 1 down
 * @returns {'blocked' | 'hit' | 'kill' | 'none'}
 */
export function damageEnemy(e, dmg, fromX, aim) {
  if (e.dead || !e.tangible || e.kind === 'eyes') return 'none';
  const fromFront = sign(fromX - e.body.x) === e.face;
  if (e.kind === 'warden' && fromFront && aim <= 0 && ['idle', 'walk', 'turn', 'bashWind', 'bash', 'slamWind'].includes(e.state)) {
    e.flash = 0.04; return 'blocked';
  }
  if (e.kind === 'boss' && (e.state === 'roar' || e.state === 'wait' || e.state === 'intro')) return 'blocked';
  e.hp -= dmg; e.flash = tune.flash_time;
  // the Beast does not flinch in its wind-up or swipe (it is pushed less, and keeps coming)
  const armour = e.kind === 'beast' && (e.state === 'windup' || e.state === 'swipe');
  const kb = e.kind === 'boss' ? 0.25 : e.kind === 'warden' ? 0.4 : e.kind === 'beast' ? (armour ? 0.25 : 0.6) : 1;
  e.body.vx = -sign(fromX - e.body.x) * tune.enemy_knockback * kb; e.kbT = e.kind === 'boss' ? 0.06 : 0.14;
  if (e.kind === 'acolyte' && e.state === 'patrol') { e.state = 'chase'; e.t = 0; }
  if (e.hp <= 0) {
    if (e.kind === 'boss' || e.kind === 'beast') { e.state = 'dying'; e.t = 0; e.attack = null; e.tangible = false; e.hp = 0; e.contact = 0; return 'kill'; }
    e.dead = true; return 'kill';
  }
  if (e.kind === 'beast' && !armour) { e.state = 'hurt'; e.t = 0; }
  return 'hit';
}

/** One tick of any enemy. @param {any} e @param {EnemyCtx} ctx @param {number} dt */
export function updateEnemy(e, ctx, dt) {
  if (e.dead || e.gone) return;
  e.t += dt; e.flash = Math.max(0, e.flash - dt); e.attack = null;
  if (e.kind === 'acolyte') acolyte(e, ctx, dt);
  else if (e.kind === 'crawler' || e.kind === 'eyes') crawler(e, ctx, dt);
  else if (e.kind === 'warden') warden(e, ctx, dt);
  else if (e.kind === 'beast') beast(e, ctx, dt);
  else if (e.kind === 'boss') boss(e, ctx, dt);
}

/** Move with gravity; knockback wins over the AI's own speed while it lasts. */
function physics(e, ctx, dt, aiVx, o = {}) {
  const b = e.body;
  if (e.kbT > 0) { e.kbT -= dt; b.vx *= 0.88; } else b.vx = aiVx;
  if (!o.float) b.vy = Math.min(b.vy + tune.fall_gravity * dt, tune.max_fall);
  return moveBody(ctx.room, b, dt, { keepIn: true, walls: ctx.walls });
}

/** Would walking one step this way leave the ground or hit a wall? */
function blocked(e, ctx, dir) {
  const b = e.body, ax = b.x + dir * (b.hw + 4);
  if (!groundAt(ctx.room, ax, b.y)) return true;
  const k = ctx.room.tiles[Math.floor((b.y - 4) / TILE) * ctx.room.w + Math.floor(ax / TILE)];
  return k === 1 || ax < b.hw || ax > ctx.room.w * TILE - b.hw;
}

// ---- Hushed Acolyte: patrols; sees your lantern; a telegraphed slash, then an opening -----------
function acolyte(e, ctx, dt) {
  const h = ctx.hero.body, b = e.body, dx = h.x - b.x, adx = Math.abs(dx), ady = Math.abs(h.y - b.y);
  const alive = ctx.hero.state !== 'dead';
  let vx = 0;
  switch (e.state) {
    case 'patrol':
      if (blocked(e, ctx, e.face) || Math.abs(b.x + e.face * 2 - e.home) > 56) e.face = -e.face;
      vx = e.face * tune.acolyte_speed * 0.6;
      if (alive && adx < tune.acolyte_sight && ady < 56) { e.state = 'chase'; e.t = 0; ctx.emit('notice', { x: b.x, y: b.y - b.h }); }
      break;
    case 'chase':
      e.face = sign(dx);
      vx = blocked(e, ctx, e.face) ? 0 : e.face * tune.acolyte_speed * 1.35;
      if (adx < 44 && ady < 40 && alive) { e.state = 'windup'; e.t = 0; ctx.emit('windup', { x: b.x, y: b.y - b.h }); }
      else if (adx > tune.acolyte_sight * 1.7 || !alive) { e.state = 'patrol'; e.t = 0; e.home = b.x; }
      break;
    case 'windup':
      if (e.t >= tune.acolyte_windup) { e.state = 'slash'; e.t = 0; ctx.emit('enemySlash', { x: b.x, y: b.y }); }
      break;
    case 'slash':
      vx = blocked(e, ctx, e.face) ? 0 : e.face * tune.acolyte_lunge * Math.max(0, 1 - e.t / 0.2);
      if (e.t < 0.15) e.attack = { x: e.face > 0 ? b.x : b.x - 40, y: b.y - 26, w: 40, h: 24, dmg: 1 };
      if (e.t >= 0.22) { e.state = 'recover'; e.t = 0; }
      break;
    case 'recover':
      if (e.t >= tune.acolyte_recover) { e.state = 'chase'; e.t = 0; }
      break;
  }
  physics(e, ctx, dt, vx);
}

// ---- Shadow-crawler: keeps to the edge of your light; flares its eyes; lunges; flees braziers ------
function crawler(e, ctx, dt) {
  const h = ctx.hero.body, b = e.body, dx = h.x - b.x, adx = Math.abs(dx), ady = Math.abs(h.y - b.y);
  e.restT = Math.max(0, e.restT - dt); e.blink += dt;
  let vx = 0;
  const lit = ctx.litAt(b.x, b.y - 6);
  if (lit && e.state !== 'flee' && e.state !== 'lunge') { e.state = 'flee'; e.t = 0; e.from = lit.x; ctx.emit('flee', { x: b.x, y: b.y }); }
  const near = adx < 300 && ady < 90;
  const edge = ctx.lanternR + (e.passive ? 44 : 16);
  switch (e.state) {
    case 'lurk': {
      if (!near) { vx = 0; break; }
      e.face = sign(dx);
      const want = h.x - e.face * edge;                       // stand just outside the lantern's reach
      const d = want - b.x;
      if (Math.abs(d) > 4) { const dir = sign(d); vx = blocked(e, ctx, dir) ? 0 : dir * tune.crawler_speed; }
      if (!e.passive && e.restT <= 0 && adx < edge + 40 && ady < 36 && ctx.hero.state !== 'dead') { e.state = 'windup'; e.t = 0; ctx.emit('crawlerWind', { x: b.x, y: b.y }); }
      break;
    }
    case 'windup':
      e.face = sign(dx);
      if (e.t >= tune.crawler_windup) { e.state = 'lunge'; e.t = 0; b.vy = -120; ctx.emit('lunge', { x: b.x, y: b.y }); }
      break;
    case 'lunge': {
      vx = e.face * tune.crawler_lunge;
      e.contact = 1;
      if (e.t >= 0.36 || blocked(e, ctx, e.face)) { e.state = 'retreat'; e.t = 0; e.restT = tune.crawler_rest; e.contact = 0; }
      break;
    }
    case 'retreat': {
      const dir = -sign(dx);
      vx = blocked(e, ctx, dir) ? 0 : dir * tune.crawler_speed * 1.6;
      if (e.t > 0.7) { e.state = 'lurk'; e.t = 0; }
      break;
    }
    case 'flee': {
      e.contact = 0;
      if (lit) {
        e.burnT += dt;
        const dir = sign(b.x - lit.x);
        vx = blocked(e, ctx, dir) ? 0 : dir * tune.crawler_speed * 2.2;
        if (e.burnT >= (e.passive ? 0.5 : tune.crawler_burn) || (blocked(e, ctx, dir) && e.burnT > 0.3)) { e.gone = true; ctx.emit('dissolve', { x: b.x, y: b.y }); }
      } else { e.state = 'lurk'; e.t = 0; e.restT = Math.max(e.restT, 0.6); }
      break;
    }
  }
  if (e.state !== 'lunge') e.contact = 0;
  physics(e, ctx, dt, vx);
}

// ---- Bell-Warden: shield in front; a bash charge and a hammer slam that leaves him open -----------
function warden(e, ctx, dt) {
  const h = ctx.hero.body, b = e.body, dx = h.x - b.x, adx = Math.abs(dx), ady = Math.abs(h.y - b.y);
  e.bashCd = Math.max(0, e.bashCd - dt);
  let vx = 0; e.contact = e.state === 'stun' ? 0 : 1;   // walking into the Warden hurts: go over him, or wait for the slam
  const alive = ctx.hero.state !== 'dead';
  switch (e.state) {
    case 'idle':
      if (adx < 260 && ady < 80 && alive && e.t > 0.4) { e.state = 'walk'; e.t = 0; }
      break;
    case 'walk':
      if (!alive) { e.state = 'idle'; e.t = 0; break; }
      if (sign(dx) !== e.face && adx > 6) { e.state = 'turn'; e.t = 0; break; }
      vx = blocked(e, ctx, e.face) ? 0 : e.face * tune.warden_speed;
      if (adx < 64 && ady < 50) { e.state = 'slamWind'; e.t = 0; ctx.emit('windup', { x: b.x, y: b.y - b.h, heavy: true }); }
      else if (adx < 210 && adx > 90 && e.bashCd <= 0 && ady < 40) { e.state = 'bashWind'; e.t = 0; ctx.emit('windup', { x: b.x, y: b.y - b.h, heavy: true }); }
      break;
    case 'turn':
      if (e.t >= 0.38) { e.face = -e.face; e.state = 'walk'; e.t = 0; }
      break;
    case 'bashWind':
      vx = -e.face * 20;
      if (e.t >= tune.warden_windup) { e.state = 'bash'; e.t = 0; ctx.emit('bash', { x: b.x, y: b.y }); }
      break;
    case 'bash': {
      vx = e.face * tune.warden_charge;
      e.attack = { x: e.face > 0 ? b.x + 4 : b.x - 22, y: b.y - 34, w: 18, h: 32, dmg: 1 };
      if (e.t > 0.85 || blocked(e, ctx, e.face)) { e.state = 'bashRec'; e.t = 0; e.bashCd = 1.6; if (blocked(e, ctx, e.face)) ctx.emit('clang', { x: b.x + e.face * 14, y: b.y - 20 }); }
      break;
    }
    case 'bashRec':
      if (e.t >= 0.6) { e.state = 'walk'; e.t = 0; }
      break;
    case 'slamWind':
      if (e.t >= tune.warden_windup + 0.1) {
        e.state = 'slam'; e.t = 0;
        ctx.emit('slam', { x: b.x + e.face * 26, y: b.y, heavy: true });
        ctx.addShock(b.x + e.face * 26, b.y, 1, 190); ctx.addShock(b.x + e.face * 26, b.y, -1, 190);
      }
      break;
    case 'slam':
      if (e.t < 0.12) e.attack = { x: e.face > 0 ? b.x : b.x - 54, y: b.y - 30, w: 54, h: 30, dmg: 1 };
      if (e.t >= 0.15) { e.state = 'stun'; e.t = 0; }
      break;
    case 'stun':
      if (e.t >= tune.warden_slam_stun) { e.state = 'walk'; e.t = 0; }
      break;
  }
  physics(e, ctx, dt, vx);
}

// ---- The Forsaken Beast: prowls toward you; rears up (the socket kindles), a rising claw swipe with a short
// lunge, then a long crouch open to a punish. Flinches when hit, except in the wind-up and the swipe.
function beast(e, ctx, dt) {
  const h = ctx.hero.body, b = e.body, dx = h.x - b.x, adx = Math.abs(dx), ady = Math.abs(h.y - b.y);
  const alive = ctx.hero.state !== 'dead';
  const go = (s) => { e.state = s; e.t = 0; };
  e.clock = (e.clock ?? 0) + dt;                         // the view animates and eases on this sim clock
  let vx = 0;
  switch (e.state) {
    case 'idle':
      if (alive && e.t > 0.3 && adx < tune.beast_sight && ady < 60) { go('walk'); ctx.emit('notice', { x: b.x, y: b.y - b.h }); }
      break;
    case 'walk':
      if (!alive || adx > tune.beast_sight * 1.6) { go('idle'); break; }
      e.face = sign(dx);
      if (adx < tune.beast_reach && ady < 40) { go('windup'); ctx.emit('windup', { x: b.x, y: b.y - b.h, heavy: true }); break; }
      vx = blocked(e, ctx, e.face) ? 0 : e.face * tune.beast_speed;
      break;
    case 'windup':
      if (e.t >= tune.beast_windup) { go('swipe'); ctx.emit('enemySlash', { x: b.x, y: b.y }); }
      break;
    case 'swipe': {
      const s = e.t / tune.beast_swipe;
      if (s < 0.5 && !blocked(e, ctx, e.face)) vx = e.face * tune.beast_lunge * (1 - 2 * s);
      if (s >= BEAST_HIT[0] && s <= BEAST_HIT[1]) e.attack = beastClawBox(e);
      if (s >= 1) go('recover');
      break;
    }
    case 'recover':
      if (e.t >= tune.beast_recover) go(alive ? 'walk' : 'idle');
      break;
    case 'hurt':
      if (e.t >= tune.beast_hurt) go(alive ? 'walk' : 'idle');
      break;
    case 'dying':
      e.tangible = false;
      if (e.t >= tune.beast_death + tune.beast_corpse && !e.dead) { e.dead = true; ctx.emit('dissolve', { x: b.x, y: b.y }); }
      break;
  }
  e.contact = 0;
  const x0 = b.x;
  physics(e, ctx, dt, vx);
  // the walk cycle runs on the ground actually covered, so a planted foot never slides (and a blocked walk stands)
  if (e.state === 'walk') e.walkD += Math.abs(b.x - x0) * (e.kbT > 0 ? 0 : 1);
}

// ---- The Blessed Host: phase 1 in a lit belfry; phase 2 snuffs the light and strikes from the dark --
function boss(e, ctx, dt) {
  e.clock = (e.clock ?? 0) + dt;                         // the view animates and eases on this sim clock
  const h = ctx.hero.body, b = e.body, dx = h.x - b.x, adx = Math.abs(dx);
  const alive = ctx.hero.state !== 'dead';
  let vx = 0, float = false; e.contact = 0;
  const go = (s) => { e.state = s; e.t = 0; };
  switch (e.state) {
    case 'wait':
      e.tangible = false; e.seen = 1;
      if (h.x > 9 * TILE) { go('intro'); ctx.emit('bossIntro', { x: b.x, y: b.y }); }
      break;
    case 'intro':
      e.face = sign(dx);
      if (e.t >= 1.6) { e.tangible = true; go('idle'); e.rest = 0.4; }
      break;
    // ---- phase 1 ----
    case 'idle':
      e.face = sign(dx);
      if (e.t >= e.rest && alive) {
        if (adx < 96) go('sweepWind');
        else if (adx > 180 || rng() < 0.5) go('leapWind');
        else go('tollWind');
        ctx.emit('windup', { x: b.x, y: b.y - b.h, heavy: true });
      } else if (adx > 96 && alive) vx = sign(dx) * tune.boss_speed;
      break;
    case 'sweepWind':
      if (e.t >= tune.boss_windup) { go('sweep'); ctx.emit('bossSweep', { x: b.x, y: b.y, face: e.face }); }
      break;
    case 'sweep':
      vx = e.face * 110 * Math.max(0, 1 - e.t / 0.25);
      if (e.t < BOSS_LIVE.sweep) e.attack = bossSweepBox(e);
      if (e.t >= 0.3) { go('idle'); e.rest = tune.boss_rest; }
      break;
    case 'leapWind':
      if (e.t >= 0.5) {
        go('leap'); e.target = Math.max(40, Math.min(ctx.room.w * TILE - 40, h.x));
        b.vy = -560; e.leapVx = (e.target - b.x) / 0.72; ctx.emit('jump', { x: b.x, y: b.y });
      }
      break;
    case 'leap':
      vx = e.leapVx; e.contact = 1;
      if (e.t > 0.15 && b.ground) {
        go('land'); ctx.emit('slam', { x: b.x, y: b.y, heavy: true });
        ctx.addShock(b.x, b.y, 1, tune.boss_shock_speed); ctx.addShock(b.x, b.y, -1, tune.boss_shock_speed);
      }
      break;
    case 'land':
      if (e.t < BOSS_LIVE.land) e.attack = bossLandBox(e);
      if (e.t >= 0.6) { go('idle'); e.rest = tune.boss_rest * 0.7; }
      break;
    case 'tollWind':
      if (e.t >= 0.65) {
        go('toll'); ctx.emit('toll', { x: b.x, y: b.y - b.h });
        ctx.addShock(b.x, b.y, 1, tune.boss_shock_speed * 1.25); ctx.addShock(b.x, b.y, -1, tune.boss_shock_speed * 1.25);
      }
      break;
    case 'toll':
      if (e.t >= 0.35 && !e.toll2) { e.toll2 = true; ctx.addShock(b.x, b.y, 1, tune.boss_shock_speed * 0.8); ctx.addShock(b.x, b.y, -1, tune.boss_shock_speed * 0.8); ctx.emit('toll', { x: b.x, y: b.y - b.h, soft: true }); }
      if (e.t >= 0.75) { e.toll2 = false; go('idle'); e.rest = tune.boss_rest; }
      break;
    case 'roar':
      e.tangible = false; e.face = sign(dx);
      if (e.t >= 0.8 && !e.snuffedAll) {
        e.snuffedAll = true;
        for (const z of ctx.braziers) if (z.lit) { z.lit = false; ctx.emit('snuff', { x: z.x, y: z.y }); }
        for (let i = 0; i < tune.boss_summons; i++) {
          const x = i % 2 ? ctx.room.w * TILE - 60 : 60;
          ctx.addEnemy(createCrawler(x, 19 * TILE));
        }
        ctx.emit('darkness', {});
      }
      if (e.t >= 2.0) { e.phase = 2; go('stalk'); e.snuffT = 0; }
      break;
    // ---- phase 2: the dark ----
    case 'stalk': {
      e.tangible = false; e.seen = 0;
      if (e.t < dt * 1.5) {
        // pick the darker side of the hero to strike from
        const l = h.x - 76, r = h.x + 76, lOk = l > 30 && !ctx.litAt(l, b.y - 20), rOk = r < ctx.room.w * TILE - 30 && !ctx.litAt(r, b.y - 20);
        e.spot = lOk && rOk ? (rng() < 0.5 ? l : r) : lOk ? l : rOk ? r : (l > 30 ? l : r);
      }
      const d = e.spot - b.x;
      vx = Math.abs(d) > 4 ? sign(d) * 190 : 0;
      if ((Math.abs(d) <= 6 && e.t > 0.9) || e.t > 2.6) { e.face = sign(dx); go('glint'); e.tangible = true; e.seen = 0.5; ctx.emit('glint', { x: b.x, y: b.y - 46 }); }
      break;
    }
    case 'glint':
      e.face = sign(dx); e.seen = 0.5;
      if (e.t >= tune.boss_dark_glint) { go('strike'); e.seen = 1; ctx.emit('bossSweep', { x: b.x, y: b.y, face: e.face }); }
      break;
    case 'strike':
      vx = e.face * 300 * Math.max(0, 1 - e.t / 0.26); e.contact = 1;
      if (e.t < BOSS_LIVE.strike) e.attack = bossStrikeBox(e);
      if (e.t >= 0.3) go('fadeOut');
      break;
    case 'fadeOut':
      e.seen = Math.max(0, 1 - e.t / 0.7);
      if (e.t >= 0.7) go('stalk');
      break;
    case 'revealed':
      e.seen = 1; e.tangible = true;
      if (e.t >= tune.boss_reveal_stun) go('fadeOut');
      break;
    case 'dying':
      e.tangible = false; e.seen = 1;
      if (e.t >= 2.6 && !e.dead) { e.dead = true; ctx.emit('bossDead', { x: b.x, y: b.y }); }
      break;
  }
  // phase 1 → 2
  if (e.phase === 1 && e.hp <= tune.boss_hp * tune.boss_phase2_at && !['roar', 'dying', 'leap'].includes(e.state)) { go('roar'); ctx.emit('roar', { x: b.x, y: b.y - b.h }); }
  // phase 2: caught in brazier light while showing himself → staggered
  if (e.phase === 2 && (e.state === 'glint' || e.state === 'strike' || e.state === 'fadeOut') && ctx.litAt(b.x, b.y - 30)) {
    go('revealed'); e.attack = null; ctx.emit('reveal', { x: b.x, y: b.y - b.h });
  }
  // phase 2: he snuffs the lit brazier nearest you, with a flicker first
  if (e.phase === 2 && e.state !== 'dying') {
    const lit = ctx.braziers.filter((z) => z.lit);
    e.snuffT += dt * (lit.length >= 3 ? 2 : 1);
    if (!e.snuffing && lit.length && e.snuffT >= tune.boss_snuff_every) {
      lit.sort((p, q) => Math.abs(p.x - h.x) - Math.abs(q.x - h.x));
      e.snuffing = lit[0]; e.snuffing.flicker = 1.1; e.snuffT = 0; ctx.emit('snuffWarn', { x: lit[0].x, y: lit[0].y });
    }
    if (e.snuffing) {
      e.snuffing.flicker -= dt;
      if (!e.snuffing.lit) e.snuffing = null;
      else if (e.snuffing.flicker <= 0) { e.snuffing.lit = false; e.snuffing.flicker = 0; ctx.emit('snuff', { x: e.snuffing.x, y: e.snuffing.y }); e.snuffing = null; }
    }
  }
  if (e.state === 'leap') {
    if (e.kbT > 0) e.kbT = 0;
  }
  const x0 = e.body.x;
  physics(e, ctx, dt, vx, { float });
  // the walk cycle runs on ground actually covered (a planted foot never slides)
  if (e.state === 'idle' && e.body.ground) e.walkD = (e.walkD ?? 0) + Math.abs(e.body.x - x0) * (e.kbT > 0 ? 0 : 1);
}
