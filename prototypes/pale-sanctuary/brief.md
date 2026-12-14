# Game Brief: Pale Sanctuary

## In your words
idea is presented at @GDD_v0.1.md

1. Region: Pale Sanctuary (Fear). Use lantern-based visibility as the main regional mechanic. Enemies should create tension at the edge of the visible area.
2. First Ability: Dash. It should support both combat and exploration, including opening access to previously unreachable areas.
3. Combat: Quick and fluid, but with heavy and satisfying impacts. Prioritize responsive controls, hit-stop, knockback, clear attack animations, and restrained screen shake.
4. Weapon: Blade only for the first slice. Focus on making melee combat feel excellent before introducing ranged attacks.
5. Death: Return to the last shrine without losing resources. Keep the initial prototype focused on gameplay rather than punishment.
6. Boss: A Blessed Host with two distinct phases. The second phase must introduce new attack patterns or combat behavior.
7. Scope: Build a complete short Vertical Slice with one small region, a shortcut, a Dash ability gate, a shrine, a lore collectible, regular enemies, and the Blessed Host boss.
Use the browser prototype to validate gameplay and combat feel first. Keep the architecture and mechanics transferable to Godot 4, which remains the intended game engine. Treat new mechanics and lore introduced for this slice as proposals until reviewed. Do not silently make them permanent canon.
Note: using pixelcore skills, and assets as refer to design world

**Pitch:** A lone wanderer carries a lantern into a pale walled town ruled by Fear, where everything outside your small circle of light is hunting you.

**Genre:** Metroidvania (2D dark fantasy)

**Controls:** A/D or arrows to move · Z/Space jump (hold for higher) · X/J blade strike (Up/Down to aim) · C/K dash (once found) · W/Up at a shrine to rest or read lore · M map *(inferred (strong))*

**Question:** Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?

**Hooks:** Your lantern is the only safe ground: striking a cold brazier lights it for good, widening the safe area and driving back the things that lurk in the dark; the boss turns that same light against you.

**Intent:** —

## Look and references
- Look: **pixel art on the pixelcore engine** (you said), drawn at 640×360, shown at a whole-number scale, light computed not painted. A cold, pale stone sanctuary: bone-white walls, watchtowers and barred windows in blue-grey and slate; warm amber only where there is light (your lantern, braziers, the shrine); a sickly violet-white for eyes and the Fear-touched (threat); near-black darkness beyond the lantern that still holds form. Signature: pairs of pale eyes that blink in the dark and retreat when light reaches them. Every figure drawn, no emoji, no plain circles; each enemy kind its own silhouette. *(inferred (strong): the GDD's "hand-drawn/ink-like" direction becomes pixel art for this slice, as your note asks)*
- References: pixelcore gallery engine renders: `dark-cave-single-warm-light` (darkness with a single pool, black-on-black form kept: the lantern view), `arena-creature-emitter` (one large lit actor whose glow lights the floor: the Blessed Host's arena), `cave-haze-hanging-lantern` (one warm emitter in a cool scene: the shrine). Taken for their light and value, not their root-cave subject. GDD §8.2 Fear: hard-to-read space, vague silhouettes, limited sight.
- View: 2D side view · Camera: follow2d, leading in your direction of travel, stopping at room edges.

## First minute
You wake at the sanctuary's outer gate, a small circle of lantern light around you. Walk right: pale eyes blink at the edge of the light and pull back. A cold brazier stands on a ledge; one strike lights it, the room widens and the eyes are gone. A Hushed Acolyte steps into the light; three blade hits send it reeling with hit-stop. Then a chasm too wide to jump, with a wind-carved ledge across it out of reach: the lock you remember. The shrine sits just past the chasm's lip.

## Challenge
The first real trouble at minute 2: a Shadow-crawler lunges from the dark while an Acolyte holds the lit side, which teaches lighting braziers mid-fight. The elite Bell-Warden around minute 4–5, the Blessed Host around minute 8–10. Death returns you to the last shrine with nothing lost; ordinary enemies come back. Never trivially easy, never a wall in the first minute.

## Core loop
- Push your lantern into the dark → light braziers to claim safe ground → fight what comes into the light.
- Find the dash → return to the chasm and cross it → open the shortcut back to the shrine.
- Rest at the shrine (heal, save) → face the Blessed Host → on a death, start again from the shrine.

## Goal & fail state
- Win: defeat the Blessed Host (both phases); the slice ends when the sanctuary bell falls silent.
- Fail: health reaches zero → back to the last shrine, nothing lost.

## Features
- [ ] The slice: one small region of about 8–10 rooms, from the gate to the Blessed Host, with a win screen
- [x] Lantern visibility: a light radius around the hero; braziers lit by a strike stay lit and widen the safe area; lurkers keep to the dark
- [x] Blade combat: instant slash with up/down aim, hit-stop, knockback both ways, hit flash, restrained screen shake
- [x] Forgiving movement: coyote time, jump buffer, hold to jump higher, fast fall
- [x] 3 enemy kinds, each attacking differently: Hushed Acolyte (cultist, telegraphed slash), Shadow-crawler (lunges from the dark, flees light), Bell-Warden (elite, heavy, shield bash, guards the dash) *(guessed)*
- [x] The dash: a new-move moment with a pose and its name; works in fights (through attacks, brief invulnerability) and crosses the chasm gate
- [x] Shrine (heal, save, respawn), a shortcut door that opens only from the far side, one lore collectible (a Vigil Note), a map that fills room by room (thin stand-in)
- [x] Blessed Host, the Warden of the Pale Bell *(guessed)*: phase 1 lantern-staff sweeps and slams in a lit arena; phase 2 snuffs the arena lights and strikes from the dark with eye-glint telegraphs while Shadow-crawlers come; relight the braziers to expose him

## Your systems
- Lantern visibility (Fear region mechanic) · in the slice
- Dash ability gate · in the slice
- Blade combat · in the slice
- Shrine death and respawn · in the slice
- Blessed Host boss, two phases · in the slice
- Shortcut · in the slice
- Lore collectible · in the slice
- Regular enemies · in the slice
- Map · thin stand-in *(guessed)*

## Keep
-

## Avoid
- Ranged attacks in this slice (blade only)
- Death penalties: no lost resources
- VFX or screen shake that hides hitboxes, telegraphs or the hero (GDD §2.3)
- Making slice lore canon: every new name, lore line and mechanic is PROPOSED until reviewed (on screen and in DECISIONS.md)
- Sprite sheets or pre-drawn bitmaps (pixelcore's laws)

## Out of scope
- A big map of many areas and many moves: grow it
- A boss guarding each new move: change it after play
- Secret rooms behind odd-looking walls: change it after play
- Fast travel between benches: change it after play
- Badges or charms that change your moves: add it as a feature
- Godot 4 build: `/setup-engine` after you've played it; this slice keeps the logic Godot-shaped (a state machine per actor, tuning in config.js, logic apart from drawing) so it ports

## Build order
1. The slice: movement, blade, lantern and braziers, 3 enemy kinds, the dash gate, shrine, shortcut, Vigil Note and the two-phase Blessed Host, from the gate to the win; lose by dying, back to the shrine.
2. Tune feel (hit-stop, knockback, dash timing) from play.

---
**Kill condition:** if the lantern feels like a nuisance rather than tension after two tuning rounds.

**Who it's for / what they feel:** Metroidvania players who want dread at the edge of the light and power when the blade connects.

**Games you love / don't:** —
