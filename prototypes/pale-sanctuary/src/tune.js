// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// Live tuning values and the seeded random stream. Every gameplay number is read through `tune`,
// every gameplay random call through `rng()`.

/** tune.run_speed is CONFIG.run_speed.value, read live each time. */
export const tune = /** @type {Record<string, number>} */ (new Proxy({}, {
  get: (_, k) => /** @type {any} */ (globalThis).CONFIG[k].value,
}));

let seed = 1;
/** Reset the random stream. @param {number} s */
export function seedRng(s) { seed = s | 0; }
/** mulberry32: [0, 1). Every gameplay random call reads this, never Math.random. */
export function rng() {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
