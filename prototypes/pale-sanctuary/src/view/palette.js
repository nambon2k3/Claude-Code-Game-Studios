// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// The Pale Sanctuary's colours, as ramps dark → light, and the palette the lit frame snaps to.
// Roles: bone-white and slate stone (the place) · warm amber (only where there is light) ·
// sickly violet-white (eyes and the Fear-touched: the threat) · oxblood cloak (the hero, a hue the place never holds).

import { rampFrom, buildPalette, registerPalette, mixRamps } from '../../vendor/pixelcore/pixelcore.js';

export const STONE = rampFrom([0x15171e, 0x3a404d, 0x6a7280, 0xa7adb6, 0xd8d9d2], 10);  // the sanctuary's pale stone
export const SLATE = rampFrom([0x0b0e16, 0x232a3a, 0x414c60, 0x6b7790], 7);               // far towers, cold
export const WARM = rampFrom([0x3a1606, 0x8a3e10, 0xe08a30, 0xffc870, 0xfff4d8], 8);     // flame, lantern glass
export const THREAT = rampFrom([0x1a1024, 0x4a3266, 0x9a84c4, 0xece4ff], 7);              // eyes, the Fear-touched
export const CLOAK = rampFrom([0x1a0b0d, 0x4a181c, 0x84302c, 0xb45444], 6);               // the hero's cloak
export const SKIN = rampFrom([0x2a1810, 0x6a4636, 0xb08468, 0xdcb898], 5);
export const IRON = rampFrom([0x0c0d10, 0x272b33, 0x4c535d, 0x868d96], 6);
export const LINEN = rampFrom([0x24211e, 0x5e5850, 0xa39a8a, 0xdcd3c2], 6);              // the cult's pale robes
export const THORN = rampFrom([0x0e110e, 0x283024, 0x4a5440, 0x8a8f78], 5);               // pale bramble
export const BELL = rampFrom([0x1c140a, 0x5a4220, 0x9a7a40, 0xd4b878], 6);                // old bronze

/** linear light colours: the lantern and braziers, the moon */
export const LAMP_LIGHT = [1.0, 0.68, 0.36];
export const MOON_LIGHT = [0.46, 0.56, 0.86];
export const BOSS_LIGHT = [0.62, 0.52, 1.0];

const lit = mixRamps([STONE, LINEN, CLOAK, IRON, SKIN], [LAMP_LIGHT], { steps: 6, levels: 8 });
const moon = mixRamps([STONE, SLATE], [MOON_LIGHT], { steps: 4, levels: 6 });
const violet = mixRamps([STONE, LINEN], [BOSS_LIGHT], { steps: 4, levels: 6 });

/** The palette name the light env uses. */
export const PALETTE = 'sanctuary';
registerPalette(PALETTE, buildPalette({
  ramps: [STONE, SLATE, WARM, THREAT, CLOAK, SKIN, IRON, LINEN, THORN, BELL, ...lit, ...moon, ...violet],
}));
