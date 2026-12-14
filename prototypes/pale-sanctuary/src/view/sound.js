// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// Every sound is synthesised with Web Audio (no files): blade, impacts, the dash, braziers, the bell.
// A low wind drone under it all. Started on the first key; N mutes.
// Godot port: AudioStreamPlayer per event name (the names stay the same).

import { tune } from '../tune.js';

let ac = /** @type {AudioContext | null} */ (null), out = /** @type {GainNode | null} */ (null), noiseBuf = /** @type {AudioBuffer | null} */ (null);
let noisePos = 0, muted = false, drone = /** @type {any} */ (null);

/** Start audio (call from a key or pointer event). */
export function startAudio() {
  if (!ac) {
    const AC = /** @type {any} */ (globalThis).GAME_AUDIO || new (window.AudioContext || /** @type {any} */ (window).webkitAudioContext)();
    ac = AC; out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume; out.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); let s = 7;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
    startDrone();
  }
  if (ac.state === 'suspended') ac.resume();
}
/** Mute or unmute. @param {boolean} m */
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : tune.volume; }
export function isMuted() { return muted; }
/** Follow the volume slider. */
export function syncVolume() { if (out && !muted) out.gain.value = tune.volume; }

function tone(freq, dur, type = 'square', vol = 0.2, slide = 0, delay = 0) {
  if (!ac || !out || muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = /** @type {OscillatorType} */ (type); o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.2, freq = 1200, q = 0.8, type = 'bandpass', slideTo = 0, delay = 0) {
  if (!ac || !out || muted || !noiseBuf) return;
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = /** @type {BiquadFilterType} */ (type); f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, (noisePos = (noisePos + 0.137) % 0.5)); s.stop(t + dur + 0.02);
}
function bell(base, vol = 0.18, dur = 2.4) {
  for (const [m, v] of [[1, 1], [2.0, 0.5], [2.76, 0.35], [5.4, 0.15], [0.5, 0.4]]) tone(base * m, dur * (m < 1 ? 1.3 : 1 / Math.sqrt(m)), 'sine', vol * v);
}

function startDrone() {
  if (!ac || !out) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = 2;
  g.gain.value = 0.05; lfo.frequency.value = 0.07; lg.gain.value = 120; lfo.connect(lg).connect(f.frequency);
  s.connect(f).connect(g).connect(out); s.start(); lfo.start();
  const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = 55; og.gain.value = 0.025; o.connect(og).connect(out); o.start();
  drone = { g, og };
}

/** Play the sound for a game event. @param {{ type: string, heavy?: boolean, soft?: boolean, kind?: string }} e */
export function sfx(e) {
  switch (e.type) {
    case 'slash': noise(0.09, 0.16, 3200, 1.2, 'bandpass', 900); tone(520, 0.06, 'triangle', 0.05, 0.6); break;
    case 'hit': tone(e.heavy ? 90 : 140, 0.12, 'square', 0.16, 0.5); noise(0.06, 0.22, 1800, 1); break;
    case 'kill': tone(110, 0.25, 'square', 0.18, 0.4); noise(0.18, 0.2, 900, 0.7, 'lowpass', 200); tone(880, 0.25, 'sine', 0.06, 1.5, 0.05); break;
    case 'blocked': case 'clang': tone(1240, 0.18, 'square', 0.08, 0.9); tone(1870, 0.14, 'triangle', 0.06); noise(0.05, 0.15, 5000, 2); break;
    case 'hurt': tone(220, 0.28, 'sawtooth', 0.14, 0.35); noise(0.12, 0.18, 600, 0.8); break;
    case 'dash': noise(0.16, 0.18, 800, 0.6, 'bandpass', 3000); break;
    case 'jump': tone(300, 0.07, 'triangle', 0.05, 1.6); break;
    case 'land': noise(0.05, 0.08, 400, 0.7, 'lowpass'); break;
    case 'brazier': noise(0.5, 0.14, 500, 0.5, 'bandpass', 2400); tone(196, 0.6, 'sine', 0.08, 1.5); tone(294, 0.7, 'sine', 0.06, 1, 0.1); break;
    case 'snuffWarn': noise(0.4, 0.05, 2400, 3, 'bandpass', 600); break;
    case 'snuff': noise(0.5, 0.16, 3000, 0.8, 'bandpass', 200); break;
    case 'windup': if (e.heavy) noise(0.3, 0.06, 300, 1.5, 'bandpass', 900); else tone(660, 0.12, 'sine', 0.04, 1.3); break;
    case 'crawlerWind': noise(0.35, 0.07, 1400, 6, 'bandpass', 4000); break;
    case 'lunge': noise(0.14, 0.12, 900, 1, 'bandpass', 300); break;
    case 'enemySlash': case 'bossSweep': noise(0.12, 0.15, 1800, 1, 'bandpass', 500); break;
    case 'slam': tone(55, 0.5, 'sine', 0.3, 0.6); noise(0.35, 0.25, 300, 0.7, 'lowpass', 80); break;
    case 'toll': bell(e.soft ? 196 : 147, e.soft ? 0.08 : 0.16, 2.2); break;
    case 'roar': bell(98, 0.2, 3.5); noise(1.2, 0.12, 200, 0.6, 'lowpass', 60); break;
    case 'glint': tone(1760, 0.25, 'sine', 0.06, 1.2); break;
    case 'reveal': bell(392, 0.1, 1); break;
    case 'notice': tone(440, 0.15, 'sine', 0.035, 0.7); break;
    case 'flee': case 'dissolve': noise(0.4, 0.06, 2400, 2, 'bandpass', 6000); break;
    case 'door': tone(80, 0.3, 'square', 0.12, 0.7); noise(0.2, 0.15, 500, 0.7); break;
    case 'rest': for (const [f, d] of [[262, 0], [330, 0.12], [392, 0.24]]) tone(f, 1.2, 'sine', 0.06, 1, d); break;
    case 'newMove': for (const [f, d] of [[392, 0], [523, 0.12], [659, 0.24], [784, 0.36]]) tone(f, 0.9, 'triangle', 0.08, 1, d); bell(523, 0.06, 2); break;
    case 'lore': tone(587, 0.5, 'sine', 0.05, 1); break;
    case 'bossIntro': bell(110, 0.2, 3); break;
    case 'bossFall': bell(82, 0.25, 4); break;
    case 'respawn': tone(196, 0.8, 'sine', 0.06, 1); break;
  }
}
