// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// Tile collision for side-view bodies. Pure logic: no drawing, no input.
// Godot port: CharacterBody2D.move_and_slide() against a TileMap with one-way tiles and a hazard layer.

import { TILE, T, tileAt } from '../data/rooms.js';

/**
 * A body is placed by its feet: x = centre, y = bottom edge. hw = half width, h = height.
 * @typedef {{ x: number, y: number, hw: number, h: number, vx: number, vy: number, ground: boolean }} Body
 */

/** @param {number} x @param {number} y @param {number} hw @param {number} h @returns {Body} */
export function makeBody(x, y, hw, h) { return { x, y, hw, h, vx: 0, vy: 0, ground: false }; }

/** True when tile (tx, ty) blocks from every side. @param {any} room */
export function solidAt(room, tx, ty) { return tileAt(room, tx, ty) === T.SOLID; }

/**
 * Move a body by its velocity for dt seconds, X then Y, against the room's tiles.
 * @param {any} room @param {Body} b @param {number} dt
 * @param {{ drop?: boolean, walls?: Array<{x:number,y:number,w:number,h:number}>, keepIn?: boolean }} [o]
 *   drop: fall through one-way ledges · walls: extra solid boxes (doors, gates) · keepIn: never leave the room's sides
 * @returns {{ wall: number, landed: boolean, ceiling: boolean, thorns: boolean }}  wall: -1 left, 1 right, 0 none
 */
export function moveBody(room, b, dt, o = {}) {
  const res = { wall: 0, landed: false, ceiling: false, thorns: false };
  const walls = o.walls || [];
  // ---- X ----
  let nx = b.x + b.vx * dt;
  if (o.keepIn) nx = Math.max(b.hw, Math.min(room.w * TILE - b.hw, nx));
  const top = b.y - b.h + 1, bot = b.y - 1;
  if (b.vx > 0) {
    const edge = nx + b.hw;
    const tx = Math.floor(edge / TILE);
    for (let ty = Math.floor(top / TILE); ty <= Math.floor(bot / TILE); ty++) {
      if (solidAt(room, tx, ty)) { nx = tx * TILE - b.hw; res.wall = 1; break; }
    }
    for (const w of walls) if (top < w.y + w.h && bot >= w.y && nx + b.hw > w.x && b.x + b.hw <= w.x + 0.01) { nx = w.x - b.hw; res.wall = 1; }
  } else if (b.vx < 0) {
    const edge = nx - b.hw;
    const tx = Math.floor(edge / TILE);
    for (let ty = Math.floor(top / TILE); ty <= Math.floor(bot / TILE); ty++) {
      if (solidAt(room, tx, ty)) { nx = (tx + 1) * TILE + b.hw; res.wall = -1; break; }
    }
    for (const w of walls) if (top < w.y + w.h && bot >= w.y && nx - b.hw < w.x + w.w && b.x - b.hw >= w.x + w.w - 0.01) { nx = w.x + w.w + b.hw; res.wall = -1; }
  }
  if (res.wall) b.vx = 0;
  b.x = nx;
  // ---- Y ----
  const prevY = b.y;
  let ny = b.y + b.vy * dt;
  const l = b.x - b.hw + 0.5, r = b.x + b.hw - 0.5;
  b.ground = false;
  if (b.vy >= 0) {
    const ty = Math.floor((ny) / TILE);
    for (let tx = Math.floor(l / TILE); tx <= Math.floor(r / TILE); tx++) {
      const k = tileAt(room, tx, ty);
      const tileTop = ty * TILE;
      if (k === T.SOLID || (k === T.ONEWAY && !o.drop && prevY <= tileTop + 0.01)) {
        if (ny >= tileTop && prevY <= tileTop + 0.01 || k === T.SOLID) { ny = tileTop; b.vy = 0; b.ground = true; res.landed = true; break; }
      }
    }
    for (const w of walls) if (l < w.x + w.w && r > w.x && prevY <= w.y + 0.01 && ny >= w.y) { ny = w.y; b.vy = 0; b.ground = true; res.landed = true; }
  } else {
    const ty = Math.floor((ny - b.h) / TILE);
    for (let tx = Math.floor(l / TILE); tx <= Math.floor(r / TILE); tx++) {
      if (solidAt(room, tx, ty)) { ny = (ty + 1) * TILE + b.h; b.vy = 0; res.ceiling = true; break; }
    }
  }
  b.y = ny;
  // ---- thorns: any thorn tile under the body's lower half ----
  const ty0 = Math.floor((b.y - b.h * 0.4) / TILE), ty1 = Math.floor((b.y - 1) / TILE);
  for (let ty = ty0; ty <= ty1 && !res.thorns; ty++)
    for (let tx = Math.floor(l / TILE); tx <= Math.floor(r / TILE); tx++) if (tileAt(room, tx, ty) === T.THORNS) { res.thorns = true; break; }
  return res;
}

/** True when the body stands on firm ground (a solid tile right under its feet, both edges). @param {any} room @param {Body} b */
export function firmGround(room, b) {
  const ty = Math.floor((b.y + 1) / TILE);
  return solidAt(room, Math.floor((b.x - b.hw) / TILE), ty) && solidAt(room, Math.floor((b.x + b.hw) / TILE), ty);
}

/** True when there is ground under (x, y+1). @param {any} room */
export function groundAt(room, x, y) {
  const k = tileAt(room, Math.floor(x / TILE), Math.floor((y + 1) / TILE));
  return k === T.SOLID || k === T.ONEWAY;
}

/** Axis-aligned box overlap. */
export function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

/** The body's box. @param {Body} b */
export function boxOf(b) { return { x: b.x - b.hw, y: b.y - b.h, w: b.hw * 2, h: b.h }; }
