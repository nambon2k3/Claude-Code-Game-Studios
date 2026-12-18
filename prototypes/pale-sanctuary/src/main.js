// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// Pale Sanctuary: the app. Scenes (title, play, pause, map, results, figures, the beast and boss QA), the camera, the
// lights, particles, the HUD, and the hooks a check drives (window.game). The rules live in sim/,
// the art in view/, the level in data/.

import { createApp, Z, font, hexToLinear } from '../vendor/pixelcore/pixelcore.js';
import { tune } from './tune.js';
import { ROOMS, TILE, LORE } from './data/rooms.js';
import { createWorld, stepWorld, fadeAmount, loadRoom } from './sim/world.js';
import { attackActive } from './sim/player.js';
import { bakeRoom } from './view/bake.js';
import { PALETTE, LAMP_LIGHT, MOON_LIGHT, BOSS_LIGHT, WARM, THREAT, STONE, CLOAK, LINEN, IRON } from './view/palette.js';
import { drawHero, drawAcolyte, drawCrawler, drawWarden, drawBrazier, drawRelic, drawGate, drawNote, drawDoorBar, drawGreatBell } from './view/figures.js';
import { startAudio, setMuted, isMuted, sfx, syncVolume } from './view/sound.js';
import { drawBeast, measureBeast, REF as BEAST_REF, BEAST_H, BEAST_CYCLE_PX } from './view/beast.js';
import { BEAST_HIT, beastClawBox, bossSweepBox, bossLandBox, bossStrikeBox, BOSS_LIVE } from './sim/enemies.js';
import { drawVfx } from './view/vfxsprite.js';
import { drawHollow, measureHollow, REF as HOLLOW_REF, HOLLOW_H, HOLLOW_CYCLE_PX } from './view/hollow.js';

const W = 640, H = 360;
const params = new URLSearchParams(location.search);
// a designer's override from the address: ?tune=boss_hp:6,lantern_radius:140
for (const kv of (params.get('tune') || '').split(',')) {
  const [k, v] = kv.split(':'); const C = /** @type {any} */ (globalThis).CONFIG;
  if (k && C[k] && typeof C[k] === 'object' && !Number.isNaN(Number(v))) C[k].value = Number(v);
}
const SEED = Number(params.get('seed')) || /** @type {any} */ (globalThis).CONFIG.seed;
const FONT = font.FONT_UI, BOLD = font.FONT_BOLD, BIG = font.scaleFont(font.FONT_BOLD, 3), MID = font.scaleFont(font.FONT_BOLD, 2);
const TITLE = 'PALE SANCTUARY';
const CONTROLS = [
  'Arrows / A D: move', 'Z or Space: jump (hold for higher)', 'X or J: strike (hold Up or Down to aim)',
  'C or Shift: dash (once found)', 'Up: rest, read, open', 'M: map   P / Esc: pause   N: mute',
];

// ---- what a check reads ------------------------------------------------------------------------
/** @type {any[]} */ const gameEvents = [];
let mode = 'title';                              // title | play | pause | map | results  (or 'figures')
let world = createWorld(SEED);
let startT = 0;

// ---- view state --------------------------------------------------------------------------------
const cam = { x: 0, y: 0, shakeX: 0, shakeY: 0 };
let trauma = 0, bakedId = '', roomTitleT = 0;
/** @type {Map<string, any>} */ const bakes = new Map();
/** @type {any[]} */ let parts = [];
/** @type {any[]} */ let ghosts = [];
let vseed = 99;
/** cosmetic randomness (particles, shake): its own seeded stream, never Math.random */
function vrand() { vseed = (vseed * 16807) % 2147483647; return vseed / 2147483647; }
let heroFlash = 0, lanternPos = { lx: 0, ly: 0 }, screenFlash = 0;

function bakeFor(id) {
  if (!bakes.has(id)) bakes.set(id, bakeRoom(ROOMS[id], SEED + id.length * 31));
  return bakes.get(id);
}

/** The light env for a room. @param {any} room */
function envFor(room) {
  const a = tune.ambient_light;
  return {
    palette: PALETTE,
    sky: { top: [0.004, 0.005, 0.012], bottom: [0.018, 0.022, 0.045] },
    ambient: { near: [a, a * 1.06, a * 1.45], far: [a * 1.8, a * 2.0, a * 3.0], form: 0.5 },
    sun: room.outdoor ? { enabled: true, dir: [-0.35, 0.94], color: MOON_LIGHT, intensity: tune.moon_light } : { enabled: false },
    lights: { dither: 0.02 },
    litClamp: 0.7,
  };
}

/** Bake and show the room the world is in, when it changed. @param {any} app */
function ensureRoom(app) {
  if (bakedId === world.roomId) return;
  bakedId = world.roomId;
  app.setLayers(bakeFor(world.roomId));
  app.renderer.setEnvironment(envFor(world.room));
  roomTitleT = 2.6;
  snapCamera();
}

function camTarget() {
  const h = world.hero.body, RW = world.room.w * TILE, RH = world.room.h * TILE;
  const tx = Math.max(0, Math.min(RW - W, h.x + world.hero.face * 34 - W / 2));
  const ty = Math.max(0, Math.min(RH - H, (h.ground ? h.y : Math.max(h.y, cam.y + 200)) - 250));
  return [tx, ty];
}
function snapCamera() { const [x, y] = camTarget(); cam.x = x; cam.y = y; }

// ---- events → feel, particles, sound -------------------------------------------------------------
function burst(x, y, n, color, speed, life, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = (o.dir !== undefined ? o.dir + (vrand() - 0.5) * (o.spread ?? 1.2) : vrand() * Math.PI * 2), s = speed * (0.4 + vrand() * 0.8);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up ?? 0), life, max: life, color, g: o.g ?? 300, size: o.size ?? 1, lit: !!o.lit });
  }
}
/** @param {any} app @param {any} e */
function onEvent(app, e) {
  gameEvents.push(e);
  sfx(e);
  const hit = (n, sh) => { app.loop.hitstop(n); trauma = Math.max(trauma, sh); };
  switch (e.type) {
    case 'hit': hit(tune.hitstop_hit, tune.shake_hit); burst(e.x, e.y, 8, STONE[9], 140, 0.25, { dir: world.hero.face > 0 ? 0 : Math.PI, spread: 1.4 }); burst(e.x, e.y, 4, THREAT[5], 90, 0.35); break;
    case 'kill': hit(tune.hitstop_kill, tune.shake_heavy); burst(e.x, e.y, 18, THREAT[5], 160, 0.6, { g: -40 }); burst(e.x, e.y, 10, STONE[9], 200, 0.3); break;
    case 'blocked': case 'clang': hit(3, tune.shake_hit); burst(e.x, e.y, 10, WARM[6], 170, 0.25, { g: 500 }); break;
    case 'hurt': hit(tune.hitstop_hurt, tune.shake_heavy); heroFlash = 0.12; screenFlash = 0.12; burst(e.x, e.y - 14, 10, CLOAK[3], 120, 0.4); break;
    case 'dash': ghosts.push({ t: 0 }); burst(e.x, e.y - 6, 6, STONE[7], 60, 0.25, { dir: e.face > 0 ? Math.PI : 0, spread: 0.6 }); break;
    case 'land': burst(e.x, e.y, 4, STONE[5], 50, 0.25, { dir: -Math.PI / 2, spread: 2.6, g: 200, lit: true }); break;
    case 'brazier': burst(e.x, e.y, 16, WARM[5], 90, 0.9, { dir: -Math.PI / 2, spread: 1.4, g: -60 }); trauma = Math.max(trauma, 1); break;
    case 'snuff': burst(e.x, e.y - 18, 12, STONE[4], 40, 1.2, { dir: -Math.PI / 2, spread: 0.8, g: -30, lit: true }); break;
    case 'slam': trauma = Math.max(trauma, tune.shake_heavy); burst(e.x, e.y, 14, STONE[6], 120, 0.5, { dir: -Math.PI / 2, spread: 2.2, g: 400, lit: true }); break;
    case 'roar': trauma = Math.max(trauma, tune.shake_heavy * 1.3); break;
    case 'dissolve': case 'flee': burst(e.x, e.y - 6, 10, THREAT[3], 60, 0.7, { g: -50 }); break;
    case 'door': burst(e.x, e.y, 10, STONE[6], 80, 0.5, { lit: true }); trauma = Math.max(trauma, 1.5); break;
    case 'rest': burst(e.x, e.y, 14, WARM[6], 40, 1.4, { dir: -Math.PI / 2, spread: 1.6, g: -40 }); break;
    case 'newMove': burst(world.hero.body.x, world.hero.body.y - 14, 30, WARM[7], 120, 1.2, { g: -20 }); screenFlash = 0.25; break;
    case 'reveal': burst(e.x, e.y + 20, 16, WARM[6], 120, 0.5); hit(5, tune.shake_hit); break;
    case 'bossFall': trauma = 5; screenFlash = 0.4; break;
  }
}

// ---- reading the keys ------------------------------------------------------------------------------
/** @param {any} I */
function controls(I) {
  return {
    left: I.down('left'), right: I.down('right'), up: I.down('up'), upP: I.pressed('up'), down: I.down('down'),
    jump: I.pressed('jump'), jumpHeld: I.down('jump'), attack: I.pressed('attack'), dash: I.pressed('dash'), interact: I.pressed('interact'),
  };
}
const NONE = { left: false, right: false, up: false, upP: false, down: false, jump: false, jumpHeld: false, attack: false, dash: false, interact: false };

function newRun() { world = createWorld(SEED); bakedId = ''; parts = []; ghosts = []; startT = 0; gameEvents.length = 0; }

// ---- the game scene --------------------------------------------------------------------------------
/** @param {any} app */
let gameInst = /** @type {any} */ (null);
function gameScene(app) {
  return gameInst = {
    camera: cam,
    enter() { app.renderer.preloadPalette(PALETTE); ensureRoom(app); },
    update(dt) {
      const I = app.input;
      syncVolume();
      if (I.pressed('mute')) setMuted(!isMuted());
      if (mode === 'title') {
        tickView(dt, true);
        if (I.pressed('confirm') || I.pressed('attack')) { mode = 'play'; startAudio(); }
        return;
      }
      if (mode === 'pause') {
        if (I.pressed('pause') || I.pressed('confirm')) mode = 'play';
        else if (I.pressed('restart')) { newRun(); ensureRoom(app); mode = 'play'; }
        return;
      }
      if (mode === 'map') { if (I.pressed('map') || I.pressed('pause') || I.pressed('cancel')) mode = 'play'; return; }
      if (mode === 'results') {
        tickView(dt, true);
        if (world.wonT > 4 && (I.pressed('confirm') || I.pressed('attack'))) { newRun(); ensureRoom(app); mode = 'play'; }
        stepWorld(world, NONE, dt);
        return;
      }
      // play
      if (I.pressed('pause')) { mode = 'pause'; return; }
      if (I.pressed('map') && !world.lore && !world.moment) { mode = 'map'; return; }
      startT += dt;
      stepWorld(world, controls(I), dt);
      for (const e of world.events) onEvent(app, e);
      ensureRoom(app);
      if (world.won && world.wonT > 2.8) mode = 'results';
      tickView(dt, false);
    },
    frozenUpdate(dt) { tickView(dt, false); },
    render(r) { drawWorld(r); },
    drawUi(ui) { drawHud(ui); },
    inspect() {
      const h = world.hero;
      return { mode, room: world.roomId, x: Math.round(h.body.x), y: Math.round(h.body.y), hp: h.hp, state: h.state, dash: world.progress.dash, deaths: world.deaths, won: world.won, enemies: world.enemies.length };
    },
    boxes() {
      const out = [{ name: 'hero', role: 'hero', state: world.hero.state, x: world.hero.body.x - 8, y: world.hero.body.y - 32, w: 16, h: 32 }];
      for (const [i, e] of world.enemies.entries()) out.push({ name: `${e.kind}${i}`, state: e.state, x: e.body.x - e.body.hw - 4, y: e.body.y - e.body.h - 6, w: e.body.hw * 2 + 8, h: e.body.h + 6 });
      return out;
    },
  };
}

/** Camera, shake and particles: runs during hitstop too, so the frame never freezes dead. */
function tickView(dt, idle) {
  const [tx, ty] = camTarget();
  cam.x += (tx - cam.x) * (idle ? 0.04 : 0.14);
  cam.y += (ty - cam.y) * 0.1;
  trauma = Math.max(0, trauma - dt * 14);
  const s = Math.min(trauma, 6);
  cam.shakeX = s > 0.3 ? Math.round((vrand() - 0.5) * s) : 0;
  cam.shakeY = s > 0.3 ? Math.round((vrand() - 0.5) * s * 0.7) : 0;
  heroFlash = Math.max(0, heroFlash - dt); screenFlash = Math.max(0, screenFlash - dt); roomTitleT = Math.max(0, roomTitleT - dt);
  for (const p of parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  parts = parts.filter((p) => p.life > 0);
  for (const g of ghosts) g.t += dt;
  ghosts = ghosts.filter((g) => g.t < 0.25);
}

/** Draw the world: props, braziers, figures, particles, and every light. @param {any} r */
function drawWorld(r) {
  const w = world, t = r.time, P = w.progress;
  // lights first (they do not depend on draw order)
  for (const z of w.braziers) {
    if (!z.lit) continue;
    const fl = z.flicker > 0 ? (Math.sin(t * 40) > 0 ? 0.35 : 0.9) : 1;
    const grow = Math.min(1, z.litT / 0.35);
    r.addLight({ x: z.x, y: z.y - 22, color: LAMP_LIGHT, intensity: tune.brazier_intensity * fl * (0.95 + Math.sin(t * 9 + z.x) * 0.05), radius: tune.brazier_radius * (0.4 + 0.6 * grow), kind: 'point', name: z.id });
  }
  for (const p of w.props) {
    if (p.type === 'shrine') r.addLight({ x: p.x, y: p.y - 30, color: LAMP_LIGHT, intensity: 0.9, radius: 70, kind: 'point', name: 'shrine' });
    if (p.type === 'relic' && !P.dash) r.addLight({ x: p.x, y: p.y - 18, color: [1, 0.85, 0.55], intensity: 0.6, radius: 50, kind: 'point', name: 'relic' });
  }
  // props
  for (const z of w.braziers) drawBrazier(r, z, t);
  for (const p of w.props) {
    if (p.type === 'relic') drawRelic(r, p, t, P.dead.has('bell-warden'), P.dash);
    else if (p.type === 'note') drawNote(r, p, t, P.note);
    else if (p.type === 'door') drawDoorBar(r, p, P.doors.has(p.id));
    else if (p.type === 'gate') drawGate(r, p.closed, t);
  }
  if (w.roomId === 'belfry') { const boss = w.enemies.find((e) => e.kind === 'boss'); drawGreatBell(r, 20 * TILE, 4 * TILE + 10, t, boss && !w.won ? (boss.state === 'toll' || boss.state === 'roar' ? 1 : 0.15) : 0, w.won); }
  // enemies
  for (const e of w.enemies) {
    if (e.gone) continue;
    if (e.kind === 'acolyte') drawAcolyte(r, e, t);
    else if (e.kind === 'crawler' || e.kind === 'eyes') drawCrawler(r, e, t);
    else if (e.kind === 'warden') drawWarden(r, e, t);
    else if (e.kind === 'beast') drawBeast(r, e, t);
    else if (e.kind === 'boss') { const l = drawHollow(r, e, t); if (l) r.addLight({ x: l.lx, y: l.ly, color: BOSS_LIGHT, intensity: 1.1, radius: 90, kind: 'point', name: 'boss-halo' }); }
  }
  // shocks: the slam's ground wave, the sheet's Impact Effect (its solid pale shards read on the dark floor, where the
  // Ground Shock's dark rock does not) running along the floor: shards burst up at its head and
  // break away behind it (each eruption keeps the spot it rose on); each ~36 x 27 px,
  // held whole for 0.16 s before it crumbles (the wave that hurts is the low 12 px at its head)
  for (const s of w.shocks) drawShock(r.fx, s);
  // the hero
  const h = w.hero, hb = h.body;
  const blink = h.iframes > 0 && h.state !== 'dash' && h.state !== 'dead' && Math.floor(h.iframes * 14) % 2 === 0;
  for (const g of ghosts) { r.fx.style({ lit: false, blend: 'add' }); r.fx.rect(hb.x - 6 - h.face * g.t * 260, hb.y - 26, 12, 24, CLOAK[3], 0.25 * (1 - g.t / 0.25)); }
  if (!blink && !(h.state === 'dead' && h.deadT > 0.6)) {
    const prog = h.attackT > 0 ? 1 - h.attackT / tune.attack_time : 0;
    lanternPos = drawHero(r, hb.x, hb.y, h.face, { state: h.landT > 0 && h.state === 'idle' ? 'land' : h.state, t, run: h.runPhase, vx: hb.vx, vy: hb.vy, aim: h.aim, swing: h.swing, prog, flash: heroFlash, land: h.landT });
  } else lanternPos = { lx: hb.x - 8 * h.face, ly: hb.y - 12 };
  if (h.state !== 'dead' || h.deadT < 0.9) {
    r.addLight({ x: lanternPos.lx, y: lanternPos.ly, color: LAMP_LIGHT, intensity: tune.lantern_intensity * (0.96 + Math.sin(t * 7) * 0.04), radius: tune.lantern_radius * (h.state === 'dead' ? Math.max(0, 1 - h.deadT) : 1), kind: 'point', important: true, name: 'lantern' });
  }
  // the blade's arc: a pale crescent, unlit so it always reads, gone within a tenth of a second
  if (attackActive(h)) {
    const prog = 1 - h.attackT / tune.attack_time, a = Math.max(0, 1 - prog * 2.2);
    r.fx.style({ lit: false, blend: 'add' });
    const cx = hb.x, cy = hb.y - 15;
    if (h.aim === 0) for (let k = 0; k < 7; k++) { const an = -0.9 + k * 0.3, rr = 22 + (k % 2); r.fx.line(cx + Math.cos(an) * (rr - 8) * h.face, cy + Math.sin(an) * (rr - 8), cx + Math.cos(an) * rr * h.face, cy + Math.sin(an) * rr, 2, 0xe8ecf4, 0.75 * a); }
    else { const dy = h.aim; for (let k = 0; k < 7; k++) { const an = -0.9 + k * 0.3, rr = 24; r.fx.line(cx + Math.sin(an) * (rr - 8), cy + dy * 6 + Math.cos(an) * (rr - 8) * dy, cx + Math.sin(an) * rr, cy + dy * 6 + Math.cos(an) * rr * dy, 2, 0xe8ecf4, 0.75 * a); } }
  }
  // particles
  for (const p of parts) {
    r.fx.style({ lit: p.lit, blend: p.lit ? 'alpha' : 'add' });
    r.fx.rect(Math.round(p.x), Math.round(p.y), p.size + (p.life > p.max * 0.6 ? 1 : 0), p.size, p.color, Math.min(1, p.life / p.max + 0.2));
  }
}

// ---- the HUD and the screens -------------------------------------------------------------------
const C = { text: 0xd8d9d2, dim: 0x8d949c, warm: 0xffc870, threat: 0xb4a4e0, ink: 0x07080b, mask: 0xd8d9d2, maskOff: 0x3a404d, red: 0xb45444 };
function txt(ui, s, x, y, color = C.text, align = 'left', f = FONT) { font.draw(ui, s, x, y, { font: f, color, align, shadow: C.ink }); }
function panel(ui, x, y, w, h, a = 0.85) { ui.rect(x, y, w, h, C.ink, a); ui.rect(x, y, w, 1, 0x4c535d, 1); ui.rect(x, y + h - 1, w, 1, 0x4c535d, 1); ui.rect(x, y, 1, h, 0x4c535d, 1); ui.rect(x + w - 1, y, 1, h, 0x4c535d, 1); }

/** A health mask: a small pale face-shield, drawn in px. */
function mask(ui, x, y, on) {
  const c = on ? C.mask : C.maskOff;
  ui.rect(x + 1, y, 6, 1, c, 1); ui.rect(x, y + 1, 8, 5, c, 1); ui.rect(x + 1, y + 6, 6, 2, c, 1); ui.rect(x + 2, y + 8, 4, 1, c, 1);
  ui.rect(x + 2, y + 3, 1, 2, C.ink, 1); ui.rect(x + 5, y + 3, 1, 2, C.ink, 1);
}

function drawHud(ui) {
  const w = world;
  if (mode === 'title') return drawTitle(ui);
  const h = w.hero;
  // health and the dash
  for (let i = 0; i < tune.hero_hp; i++) mask(ui, 10 + i * 11, 10, i < h.hp);
  if (w.progress.dash) { const ready = h.dashCd <= 0; ui.rect(12, 24, 14, 3, ready ? C.warm : C.maskOff, 1); ui.rect(22, 22, 2, 7, ready ? C.warm : C.maskOff, 1); ui.rect(24, 23, 2, 5, ready ? C.warm : C.maskOff, 1); txt(ui, 'DASH', 30, 22, ready ? C.text : C.dim, 'left', font.FONT_TINY); }
  // the room's name as you enter
  if (roomTitleT > 0 && mode === 'play' && !w.bossFight) { const a = Math.min(1, roomTitleT); if (a > 0.2) txt(ui, w.room.name.toUpperCase(), W / 2, 22, C.text, 'center', BOLD); }
  // boss bar
  const boss = w.enemies.find((e) => e.kind === 'boss' && e.state !== 'wait');
  if (boss && !w.won) {
    const bw = 300, bx = (W - bw) / 2, by = 46;
    txt(ui, 'THE HOLLOW WARDEN', W / 2, by - 11, C.threat, 'center');
    ui.rect(bx - 1, by - 1, bw + 2, 6, C.ink, 1); ui.rect(bx, by, Math.round(bw * Math.max(0, boss.hp) / boss.maxHp), 4, boss.phase === 2 ? C.threat : 0xd8d9d2, 1);
    ui.rect(bx + Math.round(bw * tune.boss_phase2_at), by - 1, 1, 6, C.ink, 1);
  }
  // a prompt near the bottom, and the toast above it
  if (w.prompt && mode === 'play' && !w.lore && !w.moment) txt(ui, w.prompt, W / 2, H - 16, C.warm, 'center');
  if (w.toast.t > 0 && mode === 'play' && !w.lore && !w.moment) {
    txt(ui, w.toast.text, W / 2, H - 66, C.text, 'center', BOLD);
    if (w.toast.sub) txt(ui, w.toast.sub, W / 2, H - 54, C.dim, 'center');
  }
  if (screenFlash > 0) ui.rect(0, 0, W, H, h.state === 'dead' || w.events.some((e) => e.type === 'hurt') ? 0x401014 : 0xfff4d8, screenFlash * 0.6);
  const f = fadeAmount(w);
  if (f > 0) ui.rect(0, 0, W, H, C.ink, f);
  if (w.lore) drawLore(ui);
  if (w.moment) drawMoment(ui);
  if (mode === 'pause') drawPause(ui);
  if (mode === 'map') drawMap(ui);
  if (mode === 'results') drawResults(ui);
}

function drawTitle(ui) {
  ui.rect(0, 0, W, H, C.ink, 0.45);
  txt(ui, TITLE, W / 2, 70, C.text, 'center', BIG);
  txt(ui, 'A VERTICAL SLICE  -  THE REGION OF FEAR', W / 2, 104, C.dim, 'center');
  CONTROLS.forEach((c, i) => txt(ui, c, W / 2, 140 + i * 14, C.text, 'center'));
  if (Math.floor(performance.now() / 600) % 2 === 0) txt(ui, 'Enter, Z or X to start', W / 2, 252, C.warm, 'center', BOLD);
  txt(ui, 'Names, lore and mechanics here are PROPOSED, not canon.', W / 2, H - 22, C.dim, 'center');
}
function drawPause(ui) {
  panel(ui, W / 2 - 150, 70, 300, 200);
  txt(ui, 'PAUSED', W / 2, 84, C.text, 'center', MID);
  CONTROLS.forEach((c, i) => txt(ui, c, W / 2, 120 + i * 14, C.text, 'center'));
  txt(ui, 'P or Esc: resume    R: restart the slice', W / 2, 220, C.warm, 'center');
  txt(ui, `Deaths ${world.deaths}   Braziers lit ${world.progress.lit.size}`, W / 2, 244, C.dim, 'center');
}
function drawLore(ui) {
  const L = LORE[world.lore.id];
  panel(ui, W / 2 - 170, 70, 340, 180, 0.92);
  txt(ui, L.title.toUpperCase(), W / 2, 84, C.warm, 'center', BOLD);
  L.lines.forEach((s, i) => txt(ui, s, W / 2, 112 + i * 14, C.text, 'center'));
  txt(ui, 'PROPOSED LORE - not canon until reviewed', W / 2, 212, C.threat, 'center', font.FONT_TINY);
  txt(ui, 'X, Z or Up to close', W / 2, 232, C.dim, 'center');
}
function drawMoment(ui) {
  const m = world.moment, a = Math.min(1, m.t * 3);
  ui.rect(0, 0, W, H, C.ink, 0.35 * a);
  txt(ui, m.name, W / 2, 120, C.warm, 'center', BIG);
  txt(ui, m.how, W / 2, 158, C.text, 'center', BOLD);
  txt(ui, m.what, W / 2, 176, C.dim, 'center');
  txt(ui, 'The chasm at the shrine can be crossed now.', W / 2, 196, C.text, 'center');
}
function drawMap(ui) {
  panel(ui, 30, 40, W - 60, H - 80, 0.94);
  txt(ui, 'THE PALE SANCTUARY', W / 2, 52, C.text, 'center', BOLD);
  const s = 2.4, ox = 56, oy = 110, P = world.progress;
  for (const r of Object.values(ROOMS)) {
    const [wx, wy] = r.world, x = ox + wx * s, y = oy + wy * s, ww = r.w * s, hh = r.h * s;
    if (!P.visited.has(r.id)) continue;
    const here = r.id === world.roomId;
    ui.rect(x, y, ww, hh, here ? 0x4c535d : 0x272b33, 1);
    ui.rect(x, y, ww, 1, 0x868d96, 1); ui.rect(x, y + hh - 1, ww, 1, 0x868d96, 1); ui.rect(x, y, 1, hh, 0x868d96, 1); ui.rect(x + ww - 1, y, 1, hh, 0x868d96, 1);
    for (const d of r.ents) {
      const ex = x + (d.x / TILE) * s, ey = y + (d.y / TILE) * s;
      if (d.type === 'shrine') ui.rect(ex - 2, ey - 4, 4, 4, C.warm, 1);
      if (d.type === 'door') ui.rect(ex - 1, ey - 5, 3, 5, P.doors.has(d.id) ? C.text : C.red, 1);
      if (d.type === 'brazier' && P.lit.has(d.id)) ui.rect(ex - 1, ey - 3, 2, 2, C.warm, 1);
    }
    if (r.id === 'chasm' && !P.dash) ui.rect(x + 28 * s, y + 20 * s, 8 * s, 2, C.red, 1);
    if (r.id === 'walk' && !P.dash) ui.rect(x + 44 * s, y + 20 * s, 7 * s, 2, C.red, 1);
    if (here) { const hx = x + (world.hero.body.x / TILE) * s, hy = y + (world.hero.body.y / TILE) * s; ui.rect(hx - 2, hy - 5, 4, 5, C.red, 1); }
  }
  txt(ui, 'Shrine', 60, H - 70, C.warm); txt(ui, 'You', 120, H - 70, C.red); txt(ui, 'Red bar: a locked way', 160, H - 70, C.dim);
  txt(ui, 'M to close', W / 2, H - 54, C.dim, 'center');
}
function drawResults(ui) {
  const a = Math.min(1, (world.wonT - 2.8) * 1.5);
  ui.rect(0, 0, W, H, C.ink, 0.6 * a);
  txt(ui, 'THE PALE BELL FALLS SILENT', W / 2, 90, C.text, 'center', MID);
  const m = Math.floor(startT / 60), s = Math.floor(startT % 60);
  const lines = [
    `Time  ${m}:${String(s).padStart(2, '0')}`, `Deaths  ${world.deaths}`, `Braziers lit  ${world.progress.lit.size}`,
    `Vigil Note  ${world.progress.note ? 'found' : 'not found'}`,
  ];
  lines.forEach((l, i) => txt(ui, l, W / 2, 140 + i * 16, C.text, 'center', BOLD));
  txt(ui, 'This slice is a proposal: its names and lore are not canon.', W / 2, 230, C.dim, 'center');
  if (world.wonT > 4) txt(ui, 'Enter to play again', W / 2, 260, C.warm, 'center', BOLD);
}

// ---- the figures scene: every kind side by side, named ---------------------------------------
const FIG_ROOM = { id: 'figures', name: 'figures', w: 40, h: 23, outdoor: false, tiles: new Uint8Array(40 * 23), ents: [], exits: [], world: [0, 0] };
for (let y = 19; y < 23; y++) for (let x = 0; x < 40; x++) FIG_ROOM.tiles[y * 40 + x] = 1;
const FIGS = [
  { name: 'THE WANDERER', x: 50 }, { name: 'HUSHED ACOLYTE', x: 140 }, { name: 'SHADOW-CRAWLER', x: 232 },
  { name: 'FORSAKEN BEAST', x: 322 }, { name: 'BELL-WARDEN', x: 415 }, { name: 'THE HOLLOW WARDEN', x: 548 },
];
/** @param {any} app */
function figuresScene(app) {
  const mk = (kind, x, extra = {}) => ({ kind, body: { x, y: 304, hw: 8, h: 30, vx: 0, vy: 0 }, face: -1, state: 'idle', t: 0, flash: 0, blink: 1, seen: 1, phase: 1, ...extra });
  const ac = mk('acolyte', 140, { state: 'windup' }), cr = mk('crawler', 232, { state: 'windup' }), wa = mk('warden', 415), bo = mk('boss', 548, { body: { x: 548, y: 304, hw: 13, h: 54, vx: 0, vy: 0, ground: true } });
  const be = mk('beast', 322, { body: { x: 322, y: 304, hw: 9, h: 26, vx: 0, vy: 0 } });
  return {
    camera: { x: 0, y: 0 },
    enter() {
      app.setLayers(bakeRoom(FIG_ROOM, 3));
      app.renderer.setEnvironment({ ...envFor(FIG_ROOM), ambient: { near: [0.12, 0.12, 0.15], far: [0.2, 0.2, 0.24] } });
    },
    render(r) {
      const t = r.time;
      for (const f of FIGS) r.addLight({ x: f.x - 10, y: 230, color: LAMP_LIGHT, intensity: 1.3, radius: 120, kind: 'point', name: f.name });
      drawHero(r, 50, 304, 1, { state: 'idle', t, run: 0, vx: 0, vy: 0, aim: 0, swing: 0, prog: 0, flash: 0 });
      drawAcolyte(r, ac, t); drawCrawler(r, cr, t); drawBeast(r, be, t); drawWarden(r, wa, t);
      const l = drawHollow(r, bo, t); if (l) r.addLight({ x: l.lx, y: l.ly, color: BOSS_LIGHT, intensity: 1.1, radius: 90, kind: 'point', name: 'boss-halo' });
    },
    drawUi(ui) { for (const f of FIGS) txt(ui, f.name, f.x, 316, C.text, 'center'); txt(ui, 'FIGURES', W / 2, 20, C.text, 'center', BOLD); },
  };
}

// ---- the Beast's QA scene: ?scene=beast[&strip=states|idle|walk|attack|react][&joints=1][&boxes=1][&dark=1] ------
// states: every state live, each on its own loop. The strips lay frames side by side as the sheet's rows do (facing
// right, exact poses with no easing): idle 8 frames, walk 8, attack F1–F7, react = hurt and the collapse.
const BEAST_STRIPS = {
  states: ['REST (REF)', 'IDLE', 'WALK', 'ATTACK', 'HURT', 'DYING'],
  idle: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `IDLE ${i + 1}`),
  walk: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `WALK ${i + 1}`),
  attack: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'],
  react: ['HURT', 'DIE .18', 'DIE .45', 'DIE .7', 'DIE 1'],
};
/** the beast stand-in of strip cell i at scene time t: its state and clocks */
function beastCell(kind, i, t, e) {
  e.state = 'idle'; e.t = 0; e.walkD = 0; e.flash = 0; e.body.vx = 0;
  const W = tune.beast_windup, S = tune.beast_swipe, Rc = tune.beast_recover;
  if (kind === 'states') {
    if (i === 0) e.state = 'ref';
    else if (i === 2) { e.state = 'walk'; e.t = t; e.walkD = t * tune.beast_speed; e.body.vx = tune.beast_speed; }
    else if (i === 3) {                                        // wind-up, swipe, recover, a breath of idle
      const c = t % (W + S + Rc + 0.8);
      if (c < W) { e.state = 'windup'; e.t = c; } else if (c < W + S) { e.state = 'swipe'; e.t = c - W; }
      else if (c < W + S + Rc) { e.state = 'recover'; e.t = c - W - S; }
    } else if (i === 4) { const c = t % (tune.beast_hurt + 0.9); if (c < tune.beast_hurt) { e.state = 'hurt'; e.t = c; e.flash = c < tune.flash_time ? 1 : 0; } }
    else if (i === 5) { const c = t % (tune.beast_death + 1.2); e.state = 'dying'; e.t = Math.min(c, tune.beast_death); }
  } else if (kind === 'idle') { e.state = 'idle'; e.t = i * 0.2; }
  else if (kind === 'walk') { e.state = 'walk'; e.walkD = (i / 8) * BEAST_CYCLE_PX; }
  else if (kind === 'attack') {
    const at = [['windup', 0], ['windup', 0.4 * W], ['windup', 0.9 * W], ['swipe', 0.2 * S], ['swipe', 0.55 * S], ['swipe', 0.85 * S], ['recover', 0.3 * Rc]][i];
    e.state = at[0]; e.t = at[1];
  } else if (kind === 'react') {
    if (i === 0) { e.state = 'hurt'; e.t = 0.3 * tune.beast_hurt; } else { e.state = 'dying'; e.t = [0, 0.18, 0.45, 0.7, 1][i] * tune.beast_death; }
  }
  return e;
}
/** @param {any} app */
function beastScene(app) {
  const kind = BEAST_STRIPS[params.get('strip') || 'states'] ? params.get('strip') || 'states' : 'states';
  const names = BEAST_STRIPS[kind], n = names.length, gap = W / n;
  const cells = names.map((_, i) => ({ kind: 'beast', body: { x: Math.round(gap * (i + 0.5)) - 4, y: 304, hw: 9, h: 26, vx: 0, vy: 0 }, face: 1, state: 'idle', t: 0, flash: 0, walkD: 0 }));
  const o = { snap: kind !== 'states', joints: params.get('joints') === '1', boxes: params.get('boxes') === '1' };
  const dark = params.get('dark') === '1';   // the Cloister's light level (a lantern in the dark): to judge the fx
  return {
    camera: { x: 0, y: 0 },
    enter() {
      app.setLayers(bakeRoom(FIG_ROOM, 3));
      app.renderer.setEnvironment({ ...envFor(FIG_ROOM), ambient: dark ? { near: [0.03, 0.03, 0.04], far: [0.05, 0.05, 0.06] } : { near: [0.12, 0.12, 0.15], far: [0.2, 0.2, 0.24] } });
    },
    render(r) {
      const t = r.time;
      cells.forEach((e, i) => {
        r.addLight({ x: e.body.x - 12, y: 236, color: LAMP_LIGHT, intensity: dark ? 0.45 : 1.3, radius: dark ? 80 : 110, kind: 'point', name: 'qa' + i });
        drawBeast(r, beastCell(kind, i, t, e), t, o);
      });
    },
    drawUi(ui) {
      names.forEach((nm, i) => txt(ui, nm, Math.round(gap * (i + 0.5)), 316, C.text, 'center'));
      txt(ui, `THE FORSAKEN BEAST: ${kind.toUpperCase()}`, W / 2, 20, C.text, 'center', BOLD);
    },
  };
}

/**
 * The Beast's numbers: the rest joints against the sheet (REF), the claw against the live claw box on every tick
 * of the swipe, and how far a planted toe drifts in the walk.
 */
function beastQA() {
  const e = { kind: 'beast', body: { x: 100, y: 100, hw: 9, h: 26 }, face: 1, state: 'ref', t: 0, flash: 0, walkD: 0 };
  const rest = measureBeast(e, 0).joints;
  const joints = Object.keys(BEAST_REF).map((k) => {
    const [ru, rv, note] = BEAST_REF[k], [u, v] = rest[k];
    return { joint: k, ref: [ru, rv], drawn: [+u.toFixed(3), +v.toFixed(3)], errPx: +(Math.hypot(u - ru, v - rv) * BEAST_H).toFixed(2), note };
  });
  const swipe = [];
  e.state = 'swipe';
  for (let i = 0; i <= Math.round(tune.beast_swipe * 60); i++) {
    e.t = i / 60;
    const m = measureBeast(e, 0), s = e.t / tune.beast_swipe, b = beastClawBox(e);
    const live = s >= BEAST_HIT[0] && s <= BEAST_HIT[1];
    const inBox = m.clawX >= b.x && m.clawX <= b.x + b.w && m.clawY >= b.y && m.clawY <= b.y + b.h;
    swipe.push({ tick: i, s: +s.toFixed(2), live, clawInBox: inBox, claw: [+(m.clawX - 100).toFixed(1), +(m.clawY - 100).toFixed(1)] });
  }
  // the walk: the body moves beast_speed px/s; a toe on the ground must keep its world x
  e.state = 'walk';
  const ticks = Math.round((BEAST_CYCLE_PX / tune.beast_speed) * 60), slide = { N: 0, F: 0 }, down = { N: null, F: null };
  for (let i = 0; i <= ticks; i++) {
    e.walkD = (i / 60) * tune.beast_speed; e.body.x = 100 + e.walkD;
    const j = measureBeast(e, 0).joints;
    for (const sd of ['N', 'F']) {
      const [u, v] = j['toe' + sd], wx = e.body.x + u * BEAST_H;
      if (v * BEAST_H < 0.01) { if (down[sd] === null) down[sd] = wx; slide[sd] = Math.max(slide[sd], Math.abs(wx - down[sd])); }
      else down[sd] = null;
    }
  }
  return { joints, maxJointErrPx: Math.max(...joints.map((j) => j.errPx)), swipe, walkSlidePx: slide };
}

// ---- the Hollow Warden's QA scene: ?scene=boss[&strip=states|states2|idle|walk|swing|jump|slam|burst|rush|react]
// [&joints=1][&boxes=1]. states / states2: every state live on its own loop; the strips lay the sheet's rows side by
// side, facing right, exact poses with no easing.
const BOSS_STRIPS = {
  states: ['REST (REF)', 'IDLE', 'WALK', 'HEAVY SWING', 'JUMP / DIVE', 'GROUND SLAM'],
  states2: ['WAIT', 'INTRO', 'BURST + SUMMON', 'CHARGE & RUSH', 'REVEALED', 'DYING'],
  idle: [0, 1, 2, 3, 4, 5].map((i) => `IDLE ${i + 1}`),
  walk: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `WALK ${i + 1}`),
  swing: ['F1 STANCE', 'F2 RAISED', 'F3 OVER', 'F4 LOW', 'F5 THROUGH'],
  jump: ['CROUCH', 'RISE', 'APEX', 'DIVE', 'LAND', 'RISE UP'],
  slam: ['GATHER', 'RAISED', 'DRIVEN', 'SPIRES', 'SECOND', 'SETTLE'],
  burst: ['BOWED', 'FLUNG UP', 'FLAME', 'SUMMON', 'CIRCLE', 'HELD'],
  rush: ['GLINT', 'SET', 'LUNGE', 'RUSH'],
  react: ['REVEALED', 'RECOVER', 'DIE .15', 'DIE .4', 'DIE .8', 'DIE 1'],
};
const LEAP_AIR = 0.533;  // s in the air: vy -560 under fall_gravity 2100 (enemies.js)
/** the boss stand-in of strip cell i at scene time t: its state, clocks and body */
function bossCell(kind, i, t, e) {
  const b = e.body;
  e.state = 'idle'; e.t = 0; e.walkD = 0; e.flash = 0; e.phase = 1; e.seen = 1; b.vx = 0; b.vy = 0; b.y = 304; b.ground = true;
  const air = (tt) => { b.vy = -560 + 2100 * tt; b.y = 304 - Math.round(560 * tt - 1050 * tt * tt); b.ground = false; };
  const seq = (c, list) => { for (const [st, d] of list) { if (c < d) { e.state = st; e.t = c; return true; } c -= d; } return false; };
  if (kind === 'states') {
    if (i === 0) e.state = 'ref';
    else if (i === 2) { b.vx = tune.boss_speed; e.walkD = t * tune.boss_speed; }
    else if (i === 3) seq(t % (tune.boss_windup + 0.3 + 0.8), [['sweepWind', tune.boss_windup], ['sweep', 0.3]]);
    else if (i === 4) { seq(t % (0.5 + LEAP_AIR + 0.6 + 0.6), [['leapWind', 0.5], ['leap', LEAP_AIR], ['land', 0.6]]); if (e.state === 'leap') air(e.t); }
    else if (i === 5) seq(t % (0.65 + 0.75 + 0.8), [['tollWind', 0.65], ['toll', 0.75]]);
  } else if (kind === 'states2') {
    if (i === 0) e.state = 'wait';
    else if (i === 1) { e.state = 'intro'; e.t = Math.min(1.6, t % 2.6); }
    else if (i === 2) { seq(t % 2.6, [['roar', 2.0]]); e.phase = e.state === 'roar' && e.t < 0.8 ? 1 : 2; }
    else if (i === 3) { e.phase = 2; seq(t % (tune.boss_dark_glint + 0.3 + 0.7 + 0.6), [['glint', tune.boss_dark_glint], ['strike', 0.3], ['fadeOut', 0.7]]); }
    else if (i === 4) { e.phase = 2; seq(t % (tune.boss_reveal_stun + 0.6), [['revealed', tune.boss_reveal_stun]]); }
    else if (i === 5) { e.phase = 2; e.state = 'dying'; e.t = Math.min(2.6, t % 3.6); }
  } else if (kind === 'idle') e.t = 0, e.clockOverride = (i / 6) * 2;
  else if (kind === 'walk') { b.vx = tune.boss_speed; e.walkD = (i / 8) * HOLLOW_CYCLE_PX; }
  else if (kind === 'swing') { const at = [['idle', 0], ['sweepWind', 0.5 * tune.boss_windup], ['sweep', 0.02], ['sweep', 0.05], ['sweep', 0.15]][i]; e.state = at[0]; e.t = at[1]; }
  else if (kind === 'jump') {
    const at = [['leapWind', 0.35], ['leap', 0.06], ['leap', 0.267], ['leap', 0.47], ['land', 0.02], ['land', 0.45]][i];
    e.state = at[0]; e.t = at[1]; if (e.state === 'leap') air(e.t);
  } else if (kind === 'slam') { const at = [['tollWind', 0.05], ['tollWind', 0.55], ['toll', 0.06], ['toll', 0.2], ['toll', 0.45], ['toll', 0.72]][i]; e.state = at[0]; e.t = at[1]; }
  else if (kind === 'burst') { const at = [0.4, 0.82, 0.95, 1.3, 1.55, 1.85][i]; e.state = 'roar'; e.t = at; e.phase = at < 0.8 ? 1 : 2; }
  else if (kind === 'rush') { e.phase = 2; const at = [['glint', 0.2], ['glint', 0.55], ['strike', 0.03], ['strike', 0.15]][i]; e.state = at[0]; e.t = at[1]; }
  else if (kind === 'react') {
    e.phase = 2;
    if (i < 2) { e.state = 'revealed'; e.t = [0.1, 0.85][i] * tune.boss_reveal_stun; } else { e.state = 'dying'; e.t = [0.15, 0.4, 0.8, 1][i - 2] * 2.6; }
  }
  e.clock = kind === 'idle' ? e.clockOverride : t;
  return e;
}
/** the boss's live box for a state, for the boxes overlay */
const bossBoxFor = (e) => (e.state === 'sweep' && e.t < BOSS_LIVE.sweep ? bossSweepBox(e) : e.state === 'land' && e.t < BOSS_LIVE.land ? bossLandBox(e) : e.state === 'strike' && e.t < BOSS_LIVE.strike ? bossStrikeBox(e) : null);
/** @param {any} app */
function bossScene(app) {
  const kind = BOSS_STRIPS[params.get('strip') || 'states'] ? params.get('strip') || 'states' : 'states';
  const names = BOSS_STRIPS[kind], n = names.length, gap = W / n;
  const cells = names.map((_, i) => ({ kind: 'boss', body: { x: Math.round(gap * (i + 0.5)) - 10, y: 304, hw: 13, h: 54, vx: 0, vy: 0, ground: true }, face: 1, state: 'idle', t: 0, flash: 0, walkD: 0, phase: 1, seen: 1 }));
  const o = { snap: !kind.startsWith('states'), joints: params.get('joints') === '1', boxes: params.get('boxes') === '1', boxFor: bossBoxFor };
  const dark = params.get('dark') === '1';   // the Belfry's light level (lit by the boss and a weak lamp): to judge the fx
  return {
    camera: { x: 0, y: 0 },
    enter() {
      app.setLayers(bakeRoom(FIG_ROOM, 3));
      app.renderer.setEnvironment({ ...envFor(FIG_ROOM), ambient: dark ? { near: [0.03, 0.03, 0.04], far: [0.05, 0.05, 0.06] } : { near: [0.12, 0.12, 0.15], far: [0.2, 0.2, 0.24] } });
    },
    render(r) {
      const t = r.time;
      cells.forEach((e, i) => {
        r.addLight({ x: e.body.x - 14, y: 226, color: LAMP_LIGHT, intensity: dark ? 0.45 : 1.3, radius: dark ? 80 : 120, kind: 'point', name: 'qa' + i });
        const l = drawHollow(r, bossCell(kind, i, t, e), t, o);
        if (l) r.addLight({ x: l.lx, y: l.ly, color: BOSS_LIGHT, intensity: 0.8, radius: 60, kind: 'point', name: 'halo' + i });
      });
    },
    drawUi(ui) {
      names.forEach((nm, i) => txt(ui, nm, Math.round(gap * (i + 0.5)), 316, C.text, 'center'));
      txt(ui, `THE HOLLOW WARDEN: ${kind.toUpperCase()}`, W / 2, 20, C.text, 'center', BOLD);
    },
  };
}

/** one ground wave (world.js shocks: x, y, dir, speed, t): eruptions every SHOCK_GAP px of the ground it crossed */
const SHOCK_GAP = 26;
function drawShock(fx, s) {
  const run = s.t * s.speed, head = Math.floor(run / SHOCK_GAP), x0 = s.x - s.dir * run, life = 0.42, fade = Math.max(0, 1 - s.t / 1.1);
  for (let k = head; k >= 0 && k > head - 6; k--) {
    const age = (run - k * SHOCK_GAP) / s.speed;
    if (age > life) break;
    drawVfx(fx, 'impact', x0 + s.dir * k * SHOCK_GAP, s.y, { flip: (k & 1) === 1, scale: 0.5, sy: 0.7, alpha: fade, rise: Math.min(1, age / 0.05),
      dissolve: age > 0.16 ? (age - 0.16) / (life - 0.16) : 0, seed: k * 7 + (s.dir > 0 ? 1 : 2) });
  }
}

/** does the segment (x0, y0)-(x1, y1) touch box b (sampled every half px) */
function segInBox(x0, y0, x1, y1, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return true; }
  return false;
}
/**
 * The Hollow Warden's numbers: the rest joints against the sheet (REF); on every tick of each live attack window the
 * spear (its blade, and the reach from the hand to the tip) against the live box; how far a planted toe drifts.
 */
function bossQA() {
  const e = { kind: 'boss', body: { x: 100, y: 100, hw: 13, h: 54, vx: 0, vy: 0, ground: true }, face: 1, state: 'ref', t: 0, flash: 0, walkD: 0, phase: 1, seen: 1 };
  const rest = measureHollow(e, 0).joints;
  const joints = Object.keys(HOLLOW_REF).map((k) => {
    const [ru, rv, note] = HOLLOW_REF[k], [u, v] = rest[k];
    return { joint: k, ref: [ru, rv], drawn: [+u.toFixed(3), +v.toFixed(3)], errPx: +(Math.hypot(u - ru, v - rv) * HOLLOW_H).toFixed(2), note };
  });
  const attacks = {};
  for (const [st, dur, live, box] of [['sweep', 0.3, BOSS_LIVE.sweep, bossSweepBox], ['land', 0.6, BOSS_LIVE.land, bossLandBox], ['strike', 0.3, BOSS_LIVE.strike, bossStrikeBox]]) {
    e.state = st; const ticks = [];
    for (let i = 0; i * (1 / 60) < dur; i++) {
      e.t = i / 60;
      const m = measureHollow(e, 0), b = box(e), bl = 0.13 / 0.315;   // the blade: the last 0.13 H of the 0.315 H in front of the hand
      const bx = m.tipX + (m.handX - m.tipX) * bl, by = m.tipY + (m.handY - m.tipY) * bl;
      ticks.push({ tick: i, live: e.t < live, tipInBox: segInBox(m.tipX, m.tipY, m.tipX, m.tipY, b), bladeInBox: segInBox(bx, by, m.tipX, m.tipY, b), reachInBox: segInBox(m.handX, m.handY, m.tipX, m.tipY, b), tip: [+(m.tipX - 100).toFixed(1), +(m.tipY - 100).toFixed(1)] });
    }
    const L = ticks.filter((k) => k.live);
    attacks[st] = { liveTicks: L.length, bladeMiss: L.filter((k) => !k.bladeInBox).map((k) => k.tick), reachMiss: L.filter((k) => !k.reachInBox).map((k) => k.tick), ticks };
  }
  e.state = 'idle'; e.body.vx = tune.boss_speed;
  const ticks = Math.round((HOLLOW_CYCLE_PX / tune.boss_speed) * 60), slide = { N: 0, F: 0 }, down = { N: null, F: null };
  for (let i = 0; i <= ticks; i++) {
    e.walkD = (i / 60) * tune.boss_speed; e.body.x = 100 + e.walkD;
    const j = measureHollow(e, 0).joints;
    for (const sd of ['N', 'F']) {
      const [u, v] = j['toe' + sd], wx = e.body.x + u * HOLLOW_H;
      if (v * HOLLOW_H < 0.01) { if (down[sd] === null) down[sd] = wx; slide[sd] = Math.max(slide[sd], Math.abs(wx - down[sd])); }
      else down[sd] = null;
    }
  }
  return { joints, maxJointErrPx: Math.max(...joints.map((j) => j.errPx)), attacks, walkSlidePx: slide, cyclePx: +HOLLOW_CYCLE_PX.toFixed(1) };
}

// ---- start ---------------------------------------------------------------------------------------
async function main() {
  const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
  const initial = ['figures', 'beast', 'boss'].includes(params.get('scene')) ? params.get('scene') : 'game';
  if (initial !== 'game') mode = initial;
  if (params.get('scene') === 'play') mode = 'play';
  const app = await createApp({
    canvas, width: W, height: H, seed: SEED, scenes: { game: gameScene, figures: figuresScene, beast: beastScene, boss: bossScene }, initial,
    input: { preset: 'platformer', extraActions: ['map', 'mute', 'restart'], extraKeys: { KeyM: ['map'], Tab: ['map'], KeyN: ['mute'], KeyR: ['restart'] } },
  });
  addEventListener('keydown', () => startAudio());
  addEventListener('pointerdown', () => startAudio());
  // ---- what a check can read and drive ----
  /** @type {any} */ (window).game = {
    get scene() { return mode; },
    get state() { const h = world.hero; return { t: world.t, room: world.roomId, hp: h.hp, x: h.body.x, y: h.body.y, dash: world.progress.dash, deaths: world.deaths, won: world.won, score: world.progress.lit.size, gained: world.won ? 'The Pale Bell falls silent' : '' }; },
    press(code) { app.input.handleKey(code, true); app.input.handleKey(code, false); },
    hold(code, on) { app.input.handleKey(code, !!on); },
    get events() { return gameEvents; },
    beastQA,
    beastMeasure: measureBeast,
    bossQA,
    bossMeasure: measureHollow,
    /** QA: the live world (read it; do not keep it across a restart) */
    get world() { return world; },
    /** QA: move the hero to a room at a tile (its feet on row ty) */
    warp(id, tx, ty) { loadRoom(world, id); const h = world.hero.body; h.x = tx * TILE; h.y = ty * TILE; h.vx = h.vy = 0; },
    // the game's own ticks with no drawing (a check times the logic), then one drawing when asked
    step(n = 1, draw = true) {
      const scene = mode === 'figures' || mode === 'beast' || mode === 'boss' ? null : gameInst;
      for (let i = 0; i < n; i++) {
        app.input.update(); app.tick++;
        if (!scene) continue;
        if (app.loop.hitstopLeft > 0) { app.loop.hitstopLeft--; scene.frozenUpdate(1 / 60); }
        else scene.update(1 / 60, app);
      }
      if (draw) /** @type {any} */ (window).__px.step(0);
    },
  };
  // a check that brings its own clock steps the game itself; players get the real-time loop
  if (!(/** @type {any} */ (window).GAME_CLOCK) && params.get('manual') !== '1') app.start();
  canvas.focus();
}
main().catch((e) => { const el = document.getElementById('err'); if (el) el.textContent = String(e && e.stack || e); throw e; });
