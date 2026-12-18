<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# Pale Sanctuary slice: proposals awaiting review

Nothing here is canon. Each item was made for this slice. Each stays PROPOSED until you accept,
change or drop it against `GDD_v0.1.md`.

## Lore and names
| Item | Where | Status |
|---|---|---|
| The Warden of the Pale Bell, a Blessed Host of Fear | `src/sim/enemies.js` | PROPOSED |
| Hushed Acolyte (a Fear cultist), Shadow-crawler, Bell-Warden | `src/sim/enemies.js` | PROPOSED |
| Room names: The Outer Gate, The Chasm Lip, The Lower Cloister, The Bell Hall, The Watch Walk, The Belfry of the Pale Bell | `src/data/rooms.js` | PROPOSED |
| The Vigil Note's text: a cult keeps lamps lit and blames the dark's victims on doubt | `src/data/rooms.js` (LORE) | PROPOSED |
| The dash as a relic guarded by the Bell-Warden | `src/sim/world.js` | PROPOSED |

## Mechanics
| Item | Where | Status |
|---|---|---|
| Sight limited to the hero's lantern; braziers lit by a strike stay lit for good and widen the safe area | `src/sim/world.js`, `src/main.js` | PROPOSED |
| Crawlers keep to the dark and flee brazier light; passive eyes watch at the light's edge | `src/sim/enemies.js` | PROPOSED |
| The Bell-Warden blocks frontal hits; a down-strike or a hit from behind gets through | `src/sim/enemies.js` | PROPOSED |
| Boss phase 2 snuffs every brazier and summons crawlers. The boss stalks unseen, shows an eye-glint before he strikes, and is staggered when caught in light you relight. Every 9 s he snuffs the brazier nearest you | `src/sim/enemies.js` | PROPOSED |
| Death returns you to the last rested shrine with full health and nothing lost; ordinary enemies return, elites stay dead | `src/sim/world.js` | PROPOSED (you asked for no loss) |
| A shortcut door barred from one side, opened with a blade strike | `src/sim/world.js` | PROPOSED |

## Hero art (2026-12-15)
| Item | Where | Status |
|---|---|---|
| The hero is now the spiked-helm knight from `temp/knight-sheet` (plate helm with crown of spikes and visor holes, pauldrons, torn tabard, rope belt with bells, ragged cape, wavy blade), a `createBiped` rig at 33 px replacing the hooded wanderer; the lantern hangs from the far hand. Evidence: `evidence/knight-hero.png`, `evidence/knight-play.png` | `src/view/knight.js`, `src/view/palette.js` | PROPOSED |
| Run cycle after `temp/animations/run_v2.png`: near upright with a slight lean, the blade slung across the back (hilt over the back shoulder, curved tip low behind the hips), both fists pumping, long strides with a back-kick and a flight phase, rags streaming back. While running the lantern hangs from the back hip. The dash shares the pose. Evidence: `evidence/knight-run.png` | `src/view/knight.js` | PROPOSED |
| Jump, fall and landing after `temp/animations/jump&fall.png`, keyed on vertical speed: rise with the near knee up, apex tuck, early fall with the feet under, fast fall with the legs reaching down and the rags flaring up, then a landing crouch. No take-off crouch (it would delay the jump). In the air the lantern arm is thrown back, not forward as on the sheet, so the lantern does not cover the tucked legs. Evidence: `evidence/knight-jump.png` | `src/view/knight.js`, `src/main.js` (passes `landT`) | PROPOSED |
| The blade is about two-thirds of the knight's height. It rides slung across his back with the hilt over the back shoulder in every state but the strike (idle, run, dash, jump, fall, landing); the near hand is empty. It is in his hand only for the strike. Evidence: `evidence/knight-hero.png` | `src/view/knight.js` | PROPOSED |

| The level strike after `refer/animations/attack.png`: the hand reaches the hilt over the back shoulder and draws the blade up overhead, coils with the blade level behind the head, cuts over the top and down in front, holds a deep lunge with the blade thrust level, sinks to a low guard and slings the blade on his back again. The arm swings on an arc about the shoulder and every pose channel is a spline through the keys (`STRIKE_KEYS`), so it does not stop on each pose. Overhead and while being slung the blade passes behind him. Swung in the air, the legs keep the air pose; up and down strikes are unchanged. Evidence: `evidence/knight-attack.png` | `src/view/knight.js` | PROPOSED |
| A 0.05 s windup before a level strike can hit (`attack_windup`, new; 0 restores the instant hit), and the strike now lasts 0.30 s (`attack_time`, was 0.24), so the sheet's raise and the recovery have frames to play in. `attack_active` now counts from the end of the windup | `config.js`, `src/sim/player.js` | PROPOSED (changes the feel of the fight) |
| The bottom row of the sheet: the cut leaves a crescent (white outer rim, grey body, torn dark inner edge with brushstrokes) that rides the blade from behind the crown to low in front, then smears into streaks and fades. Where it reaches the floor ahead of a grounded hero: a spray of spikes up and forward, a dust cloud with stones, a flare of spikes fanned upward, then a streak left on the floor (none over a pit). A hit still flares a star of spikes. Evidence: `evidence/knight-attack.png`, `evidence/knight-attack-impact.png` | `src/main.js` | PROPOSED |
