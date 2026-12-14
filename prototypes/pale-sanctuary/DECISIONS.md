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
