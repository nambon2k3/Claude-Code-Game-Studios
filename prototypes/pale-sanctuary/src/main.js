// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// Pale Sanctuary: the app. Scenes (title, play, pause, map, results, figures), the camera, the
// lights, particles, the HUD, and the hooks a check drives (window.game). The rules live in sim/,
// the art in view/, the level in data/.

import { createApp, Z, font, hexToLinear } from '../vendor/pixelcore/pixelcore.js';
import { tune } from './tune.js';
import { ROOMS, TILE, LORE } from './data/rooms.js';
import { createWorld, stepWorld, fadeAmount } from './sim/world.js';
import { attackActive } from './sim/player.js';
import { bakeRoom } from './view/bake.js';
import { PALETTE, LAMP_LIGHT, MOON_LIGHT, BOSS_LIGHT, WARM, THREAT, STONE, CLOAK, LINEN, IRON } from './view/palette.js';
import { strikeAngle, strikeKeyTime } from './view/knight.js';
import { solidAt } from './sim/physics.js';
import { drawHero, drawAcolyte, drawCrawler, drawWarden, drawBoss, drawBrazier, drawRelic, drawGate, drawNote, drawDoorBar, drawGreatBell } from './view/figures.js';
import { startAudio, setMuted, isMuted, sfx, syncVolume } from './view/sound.js';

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
/** impact sparks where the blade connects (attack.png, bottom row): { x, y, t, dir } */
/** @type {any[]} */ let impacts = [];
/** ground bursts where a level cut meets the floor (attack.png, bottom row): { x, y, t, dir } */
/** @type {any[]} */ let grounds = [];
/** the strike's key time last tick (a ground burst starts as it crosses CUT_LANDS) */
let lastKt = 1;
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
  if (e.type === 'hit' || e.type === 'kill' || e.type === 'blocked' || e.type === 'clang') impacts.push({ x: e.x, y: e.y, t: 0, dir: world.hero.face, big: e.type === 'kill' });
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

function newRun() { world = createWorld(SEED); bakedId = ''; parts = []; ghosts = []; impacts = []; grounds = []; lastKt = 1; startT = 0; gameEvents.length = 0; }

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
  for (const m of impacts) m.t += dt;
  impacts = impacts.filter((m) => m.t < IMPACT_T);
  for (const g of grounds) g.t += dt;
  grounds = grounds.filter((g) => g.t < GROUND_T);
  if (!idle) groundBurst();
}

/** As a level cut comes down in front of a hero on the ground, it strikes the floor there: spray, dust, a flare. */
function groundBurst() {
  const h = world.hero, b = h.body;
  const kt = h.state === 'attack' && h.aim === 0 ? strikeKeyTime(1 - h.attackT / tune.attack_time) : 1;
  const cross = lastKt < CUT_LANDS && kt >= CUT_LANDS;
  lastKt = kt;
  if (!cross || !b.ground) return;
  const x = b.x + h.face * GROUND_AHEAD, y = Math.round(b.y);
  if (!solidAt(world.room, Math.floor(x / TILE), Math.floor((y + 1) / TILE))) return;   // over a pit: nothing to hit
  grounds.push({ x, y, t: 0, dir: h.face });
  burst(x, y - 1, 7, STONE[3], 120, 0.55, { dir: -Math.PI / 2 + 0.55 * h.face, spread: 1.1, g: 520, up: 30, lit: true, size: 2 });
  burst(x, y - 1, 6, STONE[6], 70, 0.35, { dir: -Math.PI / 2 + 0.9 * h.face, spread: 0.9, g: 300, lit: true });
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
    else if (e.kind === 'boss') { const l = drawBoss(r, e, t); if (l) r.addLight({ x: l.lx, y: l.ly, color: BOSS_LIGHT, intensity: 1.1, radius: 90, kind: 'point', name: 'boss-lantern' }); }
  }
  // shocks: low waves of pale force along the floor
  r.fx.style({ lit: false, blend: 'add' });
  for (const s of w.shocks) {
    const a = Math.max(0, 1 - s.t / 1.1);
    r.fx.tri(s.x - 7 * s.dir, s.y, s.x + 6 * s.dir, s.y, s.x - 2 * s.dir, s.y - 12, THREAT[5], 0.8 * a);
    r.fx.tri(s.x - 14 * s.dir, s.y, s.x - 4 * s.dir, s.y, s.x - 9 * s.dir, s.y - 7, THREAT[3], 0.6 * a);
  }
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
  // the blade's trail. The level cut (attack.png): one great crescent from over the head down to the front, a pale
  // leading edge on a torn dark wake, that thins and drifts after the cut. Up and down strikes keep the short arc.
  if (h.state === 'attack' && h.aim === 0) drawCrescent(r, hb.x, hb.y, h.face, h.attackT > 0 ? 1 - h.attackT / tune.attack_time : 1);
  else if (attackActive(h)) {
    const prog = 1 - h.attackT / tune.attack_time, a = Math.max(0, 1 - prog * 2.2);
    r.fx.style({ lit: false, blend: 'add' });
    const cx = hb.x, cy = hb.y - 15, dy = h.aim;
    for (let k = 0; k < 7; k++) { const an = -0.9 + k * 0.3, rr = 24; r.fx.line(cx + Math.sin(an) * (rr - 8), cy + dy * 6 + Math.cos(an) * (rr - 8) * dy, cx + Math.sin(an) * rr, cy + dy * 6 + Math.cos(an) * rr * dy, 2, 0xe8ecf4, 0.75 * a); }
  }
  // impact sparks: a star of pale spikes thrown along the cut, out and gone in a few frames
  for (const g of grounds) drawGround(r, g);
  for (const m of impacts) drawImpact(r, m);
  // particles
  for (const p of parts) {
    r.fx.style({ lit: p.lit, blend: p.lit ? 'alpha' : 'add' });
    r.fx.rect(Math.round(p.x), Math.round(p.y), p.size + (p.life > p.max * 0.6 ? 1 : 0), p.size, p.color, Math.min(1, p.life / p.max + 0.2));
  }
}

// ---- the strike's trail, its ground burst, and the sparks (attack.png, bottom row) ------------------------
// Timed by the strike's own key clock (knight.js strikeKeyTime: s of the default strike, the cut from 0.05 to 0.085).
/** s an impact spark lasts */
const IMPACT_T = 0.16;
/** s a ground burst lasts: spray, dust with stones, a flare, then a streak left on the floor */
const GROUND_T = 0.45;
/** key time the cut reaches the floor; px ahead of the hero it lands */
const CUT_LANDS = 0.085, GROUND_AHEAD = 27;
const CRES_R = 23, CRES_W = 15, CRES_N = 20;
/** rad the crescent starts at (0 = ahead, π/2 = overhead): just behind the crown */
const CRES_FROM = 2.05;
/** key times: the crescent follows the blade until CRES_FULL, smears until CRES_GONE */
const CRES_FULL = 0.09, CRES_GONE = 0.19;
const jag = (n) => { const v = Math.sin(n * 91.7 + 17.3) * 43758.5453; return v - Math.floor(v); };
const ease = (k) => k * k * (3 - 2 * k);
/**
 * The crescent of the overhand cut (bottom row, frames 1 and 2). While the blade comes down its head rides the blade
 * from behind the crown to low in front: a moon of pale light, brightest on its outer rim, its inner edge a torn dark
 * brushstroke, thickest just behind the blade and sharp at both tips. After the cut it smears: it swells outward,
 * thins and breaks into streaks along the arc that fade.
 * @param {any} r @param {number} x @param {number} y feet @param {number} f face @param {number} prog 0..1
 */
function drawCrescent(r, x, y, f, prog) {
  const kt = strikeKeyTime(prog);
  if (kt < 0.052 || kt > CRES_GONE) return;
  const head = Math.max(-0.8, Math.min(CRES_FROM, strikeAngle(prog))), tail = CRES_FROM;
  if (tail - head < 0.12) return;
  const sm = ease(Math.max(0, Math.min(1, (kt - CRES_FULL) / (CRES_GONE - CRES_FULL))));   // 0 sharp → 1 gone
  const cx = x + 7 * f, cy = y - 13, R = CRES_R + 5 * sm, wMax = CRES_W * (1 - 0.6 * sm);
  const P = (a, rr) => [cx + Math.cos(a) * rr * f, cy - Math.sin(a) * rr];
  const width = (s) => wMax * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.92 + 0.04)), 0.75) * (0.35 + 0.65 * s);
  const seedT = Math.floor(kt * 400);
  /** a band from radius rIn(s) to rOut(s) along the arc, in one colour */
  const band = (rIn, rOut, col, al, blend, s0 = 0, s1 = 1) => {
    r.fx.style({ lit: false, blend });
    let prev = null;
    for (let i = 0; i <= CRES_N; i++) {
      const s = s0 + (s1 - s0) * (i / CRES_N), a = tail + (head - tail) * s;
      const cur = [P(a, rOut(s, i)), P(a, rIn(s, i))];
      if (prev && al > 0.01) {
        r.fx.tri(prev[0][0], prev[0][1], cur[0][0], cur[0][1], cur[1][0], cur[1][1], col, al);
        r.fx.tri(prev[0][0], prev[0][1], cur[1][0], cur[1][1], prev[1][0], prev[1][1], col, al);
      }
      prev = cur;
    }
  };
  const fade = 1 - sm;
  if (sm < 0.35) {
    // the sharp crescent: dark torn wake, grey body, white rim
    band((s, i) => R - width(s) * (1.0 + 0.35 * jag(i + seedT)), (s) => R + 0.6, 0x16181e, 0.8 * fade, 'alpha');
    band((s, i) => R - width(s) * (0.72 + 0.2 * jag(i * 3 + seedT)), (s) => R, 0x8d939e, 0.75 * fade, 'alpha');
    band((s) => R - width(s) * 0.42, (s) => R, 0xf6f7fb, 0.95 * fade, 'add', 0.08, 1);
    // brushstrokes: dark dashes along the arc inside the band
    r.fx.style({ lit: false, blend: 'alpha' });
    for (let j = 0; j < 9; j++) {
      const s = 0.15 + 0.8 * jag(j + 5), len = 0.06 + 0.08 * jag(j + 9), d = 0.55 + 0.35 * jag(j + 13);
      const a0 = tail + (head - tail) * s, a1 = tail + (head - tail) * Math.min(1, s + len);
      const [x0, y0] = P(a0, R - width(s) * d), [x1, y1] = P(a1, R - width(s) * d);
      r.fx.line(x0, y0, x1, y1, 1, 0x24272e, 0.7 * fade);
    }
  } else {
    // the smear: the crescent breaks into thin streaks that drift outward and fade
    for (let j = 0; j < 5; j++) {
      const d = (j / 4) * 0.9, s0 = 0.1 + 0.25 * jag(j + 21) * sm, s1 = 1 - 0.2 * jag(j + 27) * sm;
      const rr = (s) => R - width(s) * d + 2 * sm * j;
      band((s) => rr(s) - 1.2, (s) => rr(s) + (j === 0 ? 1.2 : 0.4), j === 0 ? 0xf6f7fb : 0x9aa0aa, (j === 0 ? 0.85 : 0.55) * fade, j === 0 ? 'add' : 'alpha', s0, s1);
    }
  }
}
/**
 * Where the cut meets the floor (bottom row, frames 3 to 6): a spray of spikes thrown up and forward, a dust cloud
 * with stones (the stones are particles, groundBurst), a flare of spikes fanned upward, and a pale streak left on
 * the floor that fades last.
 * @param {any} r @param {any} g
 */
function drawGround(r, g) {
  const t = g.t, d = g.dir, X = (u) => g.x + u * d;
  const spike = (u0, v0, an, len, w, col, al) => {
    const ex = X(u0 + Math.cos(an) * len), ey = g.y - v0 - Math.sin(an) * len;
    const nx = -Math.sin(an) * w * d, ny = -Math.cos(an) * w;
    r.fx.tri(X(u0) + nx, g.y - v0 + ny, X(u0) - nx, g.y - v0 - ny, ex, ey, col, al);
  };
  // 1. the spray: up and forward, dark edged, white cored (0 → 0.14 s)
  if (t < 0.14) {
    const k = t / 0.14, grow = Math.min(1, k * 3), al = 1 - ease(Math.max(0, (k - 0.4) / 0.6));
    for (let i = 0; i < 6; i++) {
      const an = 0.45 + i * 0.16 + (jag(i) - 0.5) * 0.12, len = (9 + 9 * jag(i + 2)) * grow;
      r.fx.style({ lit: false, blend: 'alpha' }); spike(-2 + i, 0, an, len + 2, 2.2, 0x1a1c22, 0.75 * al);
      r.fx.style({ lit: false, blend: 'add' }); spike(-2 + i, 0, an, len, 1.1, 0xf2f4f8, 0.9 * al);
    }
  }
  // 2. the dust: grey puffs that swell and thin (0.04 → 0.45 s)
  if (t > 0.04) {
    const k = (t - 0.04) / (GROUND_T - 0.04), al = (1 - k) * 0.6;
    r.fx.style({ lit: true, blend: 'alpha' });
    for (let i = 0; i < 6; i++) {
      const u = -4 + i * 3.2 + k * 6 * (jag(i + 30) - 0.3), v = 2 + jag(i + 33) * 4 + k * (3 + 4 * jag(i + 36));
      r.fx.circle(X(u), g.y - v, (2 + 2.5 * jag(i + 39)) * (0.6 + 1.1 * ease(Math.min(1, k * 2))), i & 1 ? STONE[4] : STONE[5], al);
    }
  }
  // 3. the flare: a fan of spikes straight up from the strike, a white core (0.07 → 0.22 s)
  if (t > 0.07 && t < 0.22) {
    const k = (t - 0.07) / 0.15, grow = Math.min(1, k * 2.5), al = 1 - ease(Math.max(0, (k - 0.35) / 0.65));
    r.fx.style({ lit: false, blend: 'add' });
    for (let i = 0; i < 7; i++) {
      const an = Math.PI / 2 + (i - 3) * 0.26 + (jag(i + 50) - 0.5) * 0.1, len = (6 + 8 * jag(i + 53) * (i === 3 ? 1.6 : 1)) * grow;
      spike(4, 0, an, len, 1.2, 0xf6f7fb, 0.95 * al);
    }
    r.fx.rect(Math.round(X(4)) - 2, g.y - 3, 4, 3, 0xffffff, al);
  }
  // 4. the streak: a long thin smear along the floor, ahead of the strike (0.12 → 0.45 s)
  if (t > 0.12) {
    const k = (t - 0.12) / (GROUND_T - 0.12), al = (1 - ease(k)) * 0.7, L = 16 + 8 * ease(Math.min(1, k * 3));
    r.fx.style({ lit: false, blend: 'add' });
    r.fx.tri(X(0), g.y - 1, X(L), g.y - 3 - 4 * k, X(L * 0.6), g.y, 0xc8ccd4, al);
    r.fx.tri(X(-4), g.y, X(L * 0.8), g.y - 1, X(L * 0.4), g.y + 0.5, 0xeef0f6, al * 0.8);
  }
}
/** A spark where the blade connects: pale spikes, the longest thrown along the cut. @param {any} r @param {any} m */
function drawImpact(r, m) {
  const k = m.t / IMPACT_T, grow = k < 0.3 ? k / 0.3 : 1, a = 1 - Math.max(0, (k - 0.3) / 0.7);
  r.fx.style({ lit: false, blend: 'add' });
  const n = m.big ? 9 : 7, base = m.big ? 16 : 12;
  for (let i = 0; i < n; i++) {
    const an = (i / n) * Math.PI * 2 + 0.4, along = Math.max(0, Math.cos(an)) * 0.8;
    const len = base * (0.5 + 0.5 * jag(i + 3) + along) * grow, w = 1.6;
    const ex = m.x + Math.cos(an) * len * m.dir, ey = m.y - Math.sin(an) * len;
    const nx = -Math.sin(an) * w * m.dir, ny = -Math.cos(an) * w;
    r.fx.tri(m.x + nx, m.y + ny, m.x - nx, m.y - ny, ex, ey, 0xeef0f6, 0.9 * a);
  }
  r.fx.rect(Math.round(m.x) - 2, Math.round(m.y) - 2, 4, 4, 0xffffff, a);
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
    txt(ui, 'THE WARDEN OF THE PALE BELL', W / 2, by - 11, C.threat, 'center');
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
  { name: 'THE WANDERER', x: 70 }, { name: 'HUSHED ACOLYTE', x: 175 }, { name: 'SHADOW-CRAWLER', x: 285 },
  { name: 'BELL-WARDEN', x: 400 }, { name: 'WARDEN OF THE PALE BELL', x: 540 },
];
/** @param {any} app */
function figuresScene(app) {
  const mk = (kind, x, extra = {}) => ({ kind, body: { x, y: 304, hw: 8, h: 30, vx: 0, vy: 0 }, face: -1, state: 'idle', t: 0, flash: 0, blink: 1, seen: 1, phase: 1, ...extra });
  const ac = mk('acolyte', 175, { state: 'windup' }), cr = mk('crawler', 285, { state: 'windup' }), wa = mk('warden', 400), bo = mk('boss', 540);
  return {
    camera: { x: 0, y: 0 },
    enter() {
      app.setLayers(bakeRoom(FIG_ROOM, 3));
      app.renderer.setEnvironment({ ...envFor(FIG_ROOM), ambient: { near: [0.12, 0.12, 0.15], far: [0.2, 0.2, 0.24] } });
    },
    render(r) {
      const t = r.time;
      for (const f of FIGS) r.addLight({ x: f.x - 10, y: 230, color: LAMP_LIGHT, intensity: 1.3, radius: 120, kind: 'point', name: f.name });
      drawHero(r, 70, 304, 1, { state: 'idle', t, run: 0, vx: 0, vy: 0, aim: 0, swing: 0, prog: 0, flash: 0 });
      drawAcolyte(r, ac, t); drawCrawler(r, cr, t); drawWarden(r, wa, t); drawBoss(r, bo, t);
    },
    drawUi(ui) { for (const f of FIGS) txt(ui, f.name, f.x, 316, C.text, 'center'); txt(ui, 'FIGURES', W / 2, 20, C.text, 'center', BOLD); },
  };
}

// ---- start ---------------------------------------------------------------------------------------
async function main() {
  const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
  const initial = params.get('scene') === 'figures' ? 'figures' : 'game';
  if (initial === 'figures') mode = 'figures';
  if (params.get('scene') === 'play') mode = 'play';
  const app = await createApp({
    canvas, width: W, height: H, seed: SEED, scenes: { game: gameScene, figures: figuresScene }, initial,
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
    // the game's own ticks with no drawing (a check times the logic), then one drawing when asked
    step(n = 1, draw = true) {
      const scene = mode === 'figures' ? null : gameInst;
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
