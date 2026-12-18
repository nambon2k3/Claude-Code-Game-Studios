// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// The hero: movement (forgiving jump), blade, dash, hurt. A state machine over plain data.
// Godot port: Player.gd (CharacterBody2D) with the same states; `ctl` is Input.get_action_*.

import { tune } from '../tune.js';
import { makeBody, moveBody, firmGround } from './physics.js';

export const HERO_HW = 6, HERO_H = 28;

/**
 * The per-tick controls, already read from the keys (or a script).
 * @typedef {{ left: boolean, right: boolean, up: boolean, upP: boolean, down: boolean, jump: boolean, jumpHeld: boolean,
 *   attack: boolean, dash: boolean, interact: boolean }} Controls
 */

/** A new hero standing at (x, y). @param {number} x @param {number} y */
export function createHero(x, y) {
  return {
    body: makeBody(x, y, HERO_HW, HERO_H),
    face: 1, hp: tune.hero_hp, state: 'idle', stateT: 0,
    coyote: 0, buffer: 0, jumping: false,
    attackT: 0, attackCd: 0, aim: 0, swing: 0, hitSet: new Set(),
    dashT: 0, dashCd: 0, airDash: true,
    iframes: 0, hurtT: 0, deadT: 0,
    safe: { x, y }, runPhase: 0, landT: 0, frozen: 0,
  };
}

/** Is the blade's hit window open? @param {any} h */
/** The blade can hit: after the windup (level strikes only; up and down strikes cut at once) for attack_active s. */
export function attackActive(h) {
  if (h.attackT <= 0) return false;
  const e = tune.attack_time - h.attackT, w = h.aim === 0 ? tune.attack_windup : 0;
  return e >= w && e < w + tune.attack_active;
}

/** The blade's hit box (world px), for the current aim. @param {any} h */
export function attackBox(h) {
  const b = h.body, reach = tune.attack_reach, ah = tune.attack_height;
  if (h.aim < 0) return { x: b.x - 18, y: b.y - b.h - reach + 6, w: 36, h: reach };
  if (h.aim > 0) return { x: b.x - 18, y: b.y - 6, w: 36, h: reach };
  return h.face > 0 ? { x: b.x, y: b.y - b.h / 2 - ah / 2, w: reach, h: ah } : { x: b.x - reach, y: b.y - b.h / 2 - ah / 2, w: reach, h: ah };
}

/**
 * Hurt the hero. Returns true when the hit landed.
 * @param {any} h @param {number} dmg @param {number} fromX  where the hit came from
 */
export function hurtHero(h, dmg, fromX) {
  if (h.iframes > 0 || h.state === 'dead') return false;
  h.hp -= dmg;
  const dir = h.body.x >= fromX ? 1 : -1;
  h.body.vx = dir * tune.hurt_knockback; h.body.vy = -220;
  h.iframes = tune.hurt_iframes; h.hurtT = 0.22; h.dashT = 0; h.attackT = 0;
  h.state = h.hp <= 0 ? 'dead' : 'hurt'; h.stateT = 0;
  return true;
}

/**
 * One fixed tick of the hero.
 * @param {any} h @param {Controls} c @param {number} dt
 * @param {{ room: any, walls: any[], canDash: boolean, emit: (type: string, e?: any) => void }} ctx
 */
export function updateHero(h, c, dt, ctx) {
  const b = h.body;
  h.stateT += dt;
  for (const k of ['attackT', 'attackCd', 'dashCd', 'iframes', 'hurtT', 'landT']) h[k] = Math.max(0, h[k] - dt);
  if (h.state === 'dead') {
    h.deadT += dt; b.vx *= 0.9; b.vy = Math.min(b.vy + tune.fall_gravity * dt, tune.max_fall);
    moveBody(ctx.room, b, dt, { walls: ctx.walls }); return;
  }
  const wasGround = b.ground;
  h.coyote = b.ground ? tune.coyote_time : Math.max(0, h.coyote - dt);
  h.buffer = c.jump ? tune.jump_buffer : Math.max(0, h.buffer - dt);
  if (b.ground) h.airDash = true;

  const control = h.hurtT <= 0;
  const dir = (c.right ? 1 : 0) - (c.left ? 1 : 0);

  // ---- dash ----
  if (control && c.dash && ctx.canDash && h.dashCd <= 0 && h.dashT <= 0 && (b.ground || h.airDash)) {
    if (dir) h.face = dir;
    h.dashT = tune.dash_time; h.dashCd = tune.dash_cooldown; h.iframes = Math.max(h.iframes, tune.dash_iframes);
    if (!b.ground) h.airDash = false;
    h.attackT = 0; h.jumping = false;
    ctx.emit('dash', { x: b.x, y: b.y, face: h.face });
  }
  if (h.dashT > 0) {
    b.vx = h.face * tune.dash_speed; b.vy = 0;
  } else {
    // ---- run ----
    if (control) {
      const target = dir * tune.run_speed, acc = (b.ground ? tune.run_accel : tune.air_accel) * dt;
      b.vx = b.vx < target ? Math.min(target, b.vx + acc) : Math.max(target, b.vx - acc);
      if (dir && (h.attackT <= 0 || h.aim !== 0)) h.face = dir;
    } else b.vx *= 0.92;
    // ---- jump (coyote + buffer, hold to go higher) ----
    if (control && h.buffer > 0 && h.coyote > 0 && !(c.down && onOneWay(ctx.room, b))) {
      b.vy = -tune.jump_speed; h.jumping = true; h.buffer = 0; h.coyote = 0; b.ground = false;
      ctx.emit('jump', { x: b.x, y: b.y });
    }
    if (h.jumping && !c.jumpHeld && b.vy < 0) { b.vy *= tune.jump_cut; h.jumping = false; }
    if (b.vy >= 0) h.jumping = false;
    const g = b.vy < 0 ? tune.gravity : tune.fall_gravity;
    b.vy = Math.min(b.vy + g * dt, tune.max_fall);
  }

  // ---- blade ----
  if (control && c.attack && h.attackCd <= 0 && h.dashT <= 0) {
    h.aim = c.up ? -1 : c.down && !b.ground ? 1 : 0;
    h.attackT = tune.attack_time; h.attackCd = tune.attack_cooldown; h.hitSet.clear(); h.swing = (h.swing + 1) % 2;
    ctx.emit('slash', { x: b.x, y: b.y, face: h.face, aim: h.aim });
  }

  const drop = c.down && c.jump && onOneWay(ctx.room, b);
  const r = moveBody(ctx.room, b, dt, { walls: ctx.walls, drop });
  if (r.landed && !wasGround && h.stateT > 0.05) { h.landT = 0.12; ctx.emit('land', { x: b.x, y: b.y }); }
  if (b.ground && firmGround(ctx.room, b) && !r.thorns) h.safe = { x: b.x, y: b.y };
  if (r.thorns) ctx.emit('thorns', { x: b.x, y: b.y });

  // ---- state for the drawing ----
  const st = h.hurtT > 0 ? 'hurt' : h.dashT > 0 ? 'dash' : h.attackT > 0 ? 'attack' : !b.ground ? (b.vy < 0 ? 'jump' : 'fall') : Math.abs(b.vx) > 8 ? 'run' : 'idle';
  if (st !== h.state) { h.state = st; h.stateT = 0; }
  if (st === 'run') h.runPhase += Math.abs(b.vx) * dt / 22;
}

/** True when the hero stands on a one-way ledge (down + jump drops through). @param {any} room @param {any} b */
function onOneWay(room, b) {
  if (!b.ground) return false;
  const ty = Math.floor((b.y + 1) / 16), t1 = room.tiles[ty * room.w + Math.floor(b.x / 16)];
  return t1 === 2;
}
