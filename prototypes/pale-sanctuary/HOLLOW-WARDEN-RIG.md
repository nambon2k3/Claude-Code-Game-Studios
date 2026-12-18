<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# The Hollow Warden: rig, joints and animation

Source: `refer/enemy/boss_The Hollow Warden/style-sheet.png` (canonical). Code: `src/view/hollow.js` (rig, poses, VFX),
`src/sim/enemies.js` (the boss's state machine, unchanged in behaviour; its attack boxes are now the exported
`bossSweepBox`, `bossLandBox`, `bossStrikeBox` and `BOSS_LIVE`). Status: **PROPOSED**. He replaces the Warden of the
Pale Bell as the Blessed Host of the Belfry, the final boss. The name and look are slice proposals, not canon.

## 1. Audit (before any change, 2026-12-18)

| Asked for | Found |
|---|---|
| Godot 4 scene, Skeleton2D / Bone2D, AnimationPlayer | **None.** There is no `project.godot`. The game is this browser prototype (pixelcore, WebGL2), whose figures are code rigs drawn each frame. §6 maps the rig to Godot 4. |
| The boss to replace | `drawBoss` in `src/view/figures.js`: the "Warden of the Pale Bell", about 40 lines of fixed polygons (pale vestments, a mitre-hood, a staff with a caged violet lantern). It had no rig and no joints. Every state was a staff position plus a lean. The fight logic (`boss()` in `enemies.js`) was tested and is kept. |
| Joint markers on the sheet | **None.** |
| The sheet | 1536×1024, **RGB, no alpha**, one flattened painting. It holds a main pose (three-quarter view, about 538 px tall) and these rows (Idle is labelled 8 frames but only **6** are drawn): Idle, Move/Walk 8, Run 8, Dash 6, Jump 6, Fall 6, Land 4, Attack: Heavy Swing 8, Attack: Thrust 6, Skill: Ground Slam 8, Skill: Area Burst 8, Skill: Charge & Rush 8, Skill: Aerial Dive 8, Skill: Summon 8 (**front view**). It also has VFX swatches (slash, impact, ground shock, dark flame, summon circle, shadow trail, dust, blood mist), Details (mask and crown, cloak, chains, flail, polearm, rune circle) and a 5-swatch palette. Frames are about 98–110 px tall. There are no part layers. |
| Hurt, stagger, death | Not on the sheet. |

As with the Beast, this rules out a Skeleton2D cut-out from the sheet. The sheet is **measured, not pasted**. Proportions,
joints, silhouette, palette, and each move's phase order and amplitude come from it. The body is drawn in code
(`createFigure`).

## 2. Rig hierarchy

Rest space: u forward, v up, × H (H = **66 px**, ground to the tip of the crown's tallest spire, about 1.8 × the hero),
(0, 0) between the feet.

```
root  (the boss body's feet: physics owns x, y; the rig never moves it)
└── pelvis                          drop (whole px) lowers it; the legs absorb it by IK
    ├── upper body                  turns about the pelvis by `bow`; `lean` shifts it forward
    │   ├── cloak                   polygon from hood to a ragged hem that streams back with FLOW and up with LIFT
    │   ├── thorned branches ×6     3 crooked segments each, with barbs (THORNS table); chains of links hang from two
    │   ├── torso, scale-mail chest, belt, oxblood sash end
    │   ├── neck ─ head             its own angle (HEAD − bow/2): hood, long pale mask, eye holes, crown of 5 spires
    │   │   └── halo                rigid ring behind the head; emissive violet in phase 1 (the boss's light)
    │   ├── near shoulder ─ elbow ─ wrist ─ gauntlet     two-bone IK, elbow back
    │   │   └── SPEAR               rigid, own angle (SPEAR channel), held at 55 % from the butt; the point stops on the floor
    │   ├── near pauldron           three layered plates and three spikes, over the arm's root
    │   └── far shoulder ─ elbow ─ wrist ─ gauntlet      two-bone IK, elbow back
    │       └── FLAIL               rigid chain and spiked weight on a pendulum; or, with TWO = 1, the hand on the shaft
    ├── near hip ─ knee ─ ankle ─ sabaton            two-bone IK, knee forward; greave and spiked knee guard
    ├── far hip ─ knee ─ ankle ─ sabaton
    └── tabard rags                 stay with the pelvis; part follows FLOW
```

Draw order, back to front: halo (z +0.004), flail (−0.002), body (−0.005: far leg, far arm, torso, near leg, rags,
head, near arm, pauldron), spear (−0.009), then the fx layer.

## 3. Joints and pivots

Heights (v) come from the main pose: ground at sheet y 580, spire tip at y 42, so H = 538. Forward offsets (u) come
from Idle frame 1 (root x 409, ground y 160, H = 98), because the main pose is three-quarter. One sheet px is about
0.01 H there, which is the measurement's resolution. Joints under cloth or plate are marked *est*.

| Joint | REF (u, v) × H | drawn (u, v) | error px | basis |
|---|---|---|---|---|
| pelvis | 0.00, 0.46 | 0.000, 0.460 | 0.00 | est: under the cloak and belt |
| hipN / hipF | 0.03, 0.45 / −0.04, 0.45 | exact | 0.00 | est: under the tabard / cloak |
| kneeN | 0.08, 0.24 | 0.080, 0.240 | 0.00 | knee guard |
| kneeF | −0.10, 0.24 | −0.091, 0.238 | 0.65 | est: under the cloak |
| ankleN / ankleF | 0.10, 0.06 / −0.15, 0.06 | exact | ≤ 0.03 | drawn |
| toeN / toeF | 0.18, 0 / −0.07, 0 | exact | ≤ 0.03 | drawn |
| chest | 0.03, 0.60 | exact | 0.00 | est: mass centre |
| neck | 0.07, 0.70 | exact | 0.00 | est: under the hood |
| head (mask pivot) | 0.10, 0.75 | exact | 0.00 | drawn |
| chin (mask tip) | 0.16, 0.68 | exact | 0.00 | drawn |
| crown (tallest spire) | 0.05, 1.00 | exact | 0.00 | drawn |
| shN / shF | 0.04, 0.65 / −0.03, 0.66 | exact | 0.00 | est: under pauldron / cloak |
| elN / elF | 0.07, 0.53 / −0.07, 0.53 | exact | 0.00 | drawn / est |
| wrN (spear hand) / wrF (flail hand) | 0.14, 0.45 / −0.05, 0.42 | exact | 0.00 | drawn |
| spear tip | 0.33, 0.20 | 0.338, 0.184 | 1.18 | drawn |

Bone lengths are the distances between REF joints, per side, because the three-quarter view foreshortens the near arm.

| Bone | near | far |
|---|---|---|
| thigh | 0.216 | 0.218 |
| shin | 0.181 | 0.187 |
| upper arm | 0.124 | 0.136 |
| forearm | 0.106 | 0.112 |

The foot is 0.10, and the spear 0.70 H, held at 0.55.

**What the error column proves, and what it does not.** The bones are derived from the REF joints, so a near-zero error
shows that the IK reproduces the measured pose exactly. It does not prove the measurement itself. That is good to
about 1 sheet px (0.01 H) for drawn joints, and is a judgement for the *est* ones. The first build used bone lengths
taken by proportion: elbows were then off by 4.8 px and knees by 2.7 px. `evidence/boss-joints-vs-sheet.png` puts the
REF joints over Idle frame 1, beside the main pose and the drawn rest pose.

## 4. Animation: every boss state mapped to the sheet

The fight is unchanged (states, timings, boxes, shocks, summons, the dark). The rig is a pose vector of channels:
DROP, BOW, LEAN, HEAD, near and far wrist (from the shoulder), near and far ankle (offsets), foot pitches, FLOW, LIFT,
SPEAR angle and TWO (two-handed grip). Each state writes a target. Keyed states interpolate with smoothstep on the
state's own clock. The drawn pose eases toward the target on the **sim clock** (`e.clock`): rate 45/s in strikes, 40
on landing, 10 in death, 20 otherwise.

| Boss state (sim) | Sheet row | Keys |
|---|---|---|
| wait | — | bowed, spear grounded, head down (designed) |
| intro (1.6 s) | — | rises from the bow; the halo kindles (designed) |
| idle, standing | Idle (6 drawn) | 6 held frames over a 2 s breath: hunch, spear and cloak rise and sink |
| idle, moving (70 px/s) | Move / Walk | toe-driven stride, the same method as the Beast: a planted toe keeps its world x, heel peel in the last 40 % of stance, phase from `e.walkD` (ground actually covered), cycle 40.8 px, the spear low and forward, the far arm swinging |
| sweepWind (0.55 s) | Heavy Swing F1–F2 | stance → the spear raised overhead and back, both hands |
| sweep (0.3 s) | Heavy Swing F3–F5 | brought over in front → low → a deep crouch, the crescent along the floor; a pale slash trail |
| leapWind (0.5 s) | Jump F1 | deep crouch, spear low |
| leap | Jump F3–F6, Aerial Dive | blended on vy: rising with legs tucked and the spear forward → the dive, point down, cloak flaring up |
| land (0.6 s) | Land F1–F4 | the impact crouch, the spear driven to the floor (the point stops on it); stone spires burst (Impact Effect) |
| tollWind (0.65 s) | Ground Slam F1–F3 | gather, then the spear raised high in both hands |
| toll (0.75 s) | Ground Slam F4–F8 | driven point-down; spires burst on the first toll and smaller on the second at 0.35 s, both on the sim's shock beats |
| roar (2.0 s) | Area Burst, then Summon | bowed low, flung upright at 0.4–0.55 (dark-flame spires and a red glow at 0.75–1.3, when the braziers die at 0.8), then arms and spear raised over the summon circle and light shafts |
| stalk | — | eyes only, drifting in the dark (kept from the old boss) |
| glint | Charge & Rush F1–F2 | low set, the spear drawn back level; the eye glint and star (kept) |
| strike (0.3 s) | Charge & Rush F3–F8 | the rush, both hands thrusting; a shadow and pale streak trail |
| fadeOut | — | the idle pose, as the old boss did |
| revealed | — | reeling, the far arm up against the light; the warm ring (kept from the old boss: it tells the player he can be struck) |
| dying (2.6 s) | — | reel → to one knee on the planted spear → topple; the halo breaks apart; dark flame and blood mist rise (designed) |

Phase 2 shows in the figure: the halo goes dark and broken, and a violet ember burns in the eye holes.

### Move VFX: dust, wind, ground shock

These are the sheet's VFX row (Dust Cloud, Ground Shock, Impact, Shadow Trail, Slash) plus the air each move pushes.
They sit in `MOVE_FX` in `hollow.js`: each state lists beats as `[s into the state, emission]`.

- **Deterministic.** An emission's look is a pure function of its age, its seed and where it was raised. So a frozen
  strip frame shows it, the game shows it on the sim clock, and nothing calls `Math.random`.
- **World-fixed.** The dust stays where it was kicked up. Each emission's position is cached when first seen.
- **Lingering.** What a move raised keeps settling after the state ends, on a short linger list.
- **Draw layer.** The dust and the shadow edge of the crescent use normal blend; cracks, rings, streaks and the bright
  crescent use add. All are unlit, so they read in the dark phase.

| Move | Dust | Wind | Ground shock |
|---|---|---|---|
| walk | a soft puff at each foot plant, from the distance walked | — | — |
| intro | a ring of dust as he straightens | a ring of air at chest height | — |
| sweepWind / sweep | the planted foot; then a forward cloud where the crescent meets the floor | the **crescent of wind** from overhead-behind to the floor ahead, led by the spear (a bright band with a shadow edge); gust streaks forward | chips in front |
| leapWind / leap / land | crouch puffs; a take-off cloud; on landing a big cloud both ways and a settling puff | a take-off air ring; streaks trailing the body, down while rising and up while diving; an impact ring | crack both ways (52 px); 12 chips |
| tollWind / toll | dust drawn **inward** to his feet as he raises the spear; big cloud on the first toll, smaller on the second | an air ring on each toll | crack 64 px, then 36 px; chips, on the sim's shock beats |
| roar | the burst cloud (both ways) at 0.8 s; slow dust rising in the summon circle | **radial gust** streaks and a ring when he is flung upright (0.4 s) | crack 72 px; 14 chips |
| glint / strike | dust at the back foot; a big cloud kicked back on the rush; a skid puff as he stops | **wind streaks** left behind him along the rush | — |
| revealed, dying | a stagger puff; dust where the knee lands (0.78 s) and where he falls (2.2 s) | — | chips as he falls |

The game's own event bursts (the grey chips on `slam`, screen shake on `roar`) still fire as before. To judge the
effects under belfry-like light, use `?scene=boss&strip=…&dark=1` (evidence: `evidence/boss-vfx-strips.png`, and
`evidence/boss-vfx-fight.png` cropped around the boss in the real Belfry fight).

## 5. QA

Run with `?scene=boss` (`&strip=states|states2|idle|walk|swing|jump|slam|burst|rush|react`, `&joints=1`,
`&boxes=1`) and `window.game.bossQA()`. Evidence is in `evidence/`.

| Check | Result |
|---|---|
| Rest joints vs REF (`bossQA().joints`) | max **1.18 px** (spear tip); far knee 0.65; all others ≤ 0.03 |
| Spear vs the live box on every live tick (exact target poses) | sweep 10/10, land 6/6, strike 12/12: the blade inside `bossSweepBox` / `bossLandBox` / `bossStrikeBox`. The first build missed sweep ticks 0–1 (spear still overhead, 60 px up) and every land tick (the tip 15 px under the floor). Fixed by starting the sweep with the spear over in front (the wind still ends raised; the easing carries it across) and by stopping the point on the floor. |
| Walk slide, toe planted | N 0.00 px, F 0.00 px over a full cycle |
| `--strict` captures | 0 console errors, 0 exceptions, 0 failed requests, 0 GL errors: title, play (`--step 300`), figures, and all ten boss strips |
| Scripted Belfry fight (`evidence/boss-fight.png`) | Every state reached and filmed in the real room: wait → intro → leapWind → leap → land → sweepWind → sweep (×3) → roar at hp 13 (by the hero's own strikes) → stalk → glint → strike → fadeOut → stalk → glint → revealed → dying → WON at t 17.5 s. A second pass with the hero kiting filmed the walk, tollWind and toll. QA nudges, all logged: the hero's hp is topped up below 3; one `revealed` was forced (it needs a relit brazier at the boss); the boss was set to 1 hp in `revealed` for the kill. |
| Sheet comparison | `evidence/boss-moves-vs-sheet.png`: each sheet row above the rig's strip for it |
| Move VFX | `--strict` clean on every strip with `&dark=1`, and on title, play, figures; rerun of both fight passes with the effects on (`evidence/boss-vfx-fight.png`); `bossQA()` unchanged (joints 1.18 px, 0 slide, 0 misses) |

### Known issues and limits

- **Idle** is labelled 8 frames but 6 are drawn. The rig uses 6 held frames.
- **Summon** is drawn front-view on the sheet. The rig keeps the profile and takes only the gesture (arms and spear
  raised) and the circle.
- **Attack: Thrust, Run, Dash, Fall** have no state in this fight, so they are documented but not built. Fall is used
  only as the second half of the leap blend.
- **Hurt, revealed and death** are designed: the sheet has none. The boss has no flinch, because it never had one.
- **The flail** hangs from the far hand behind the cloak in profile and is mostly hidden at 1×. It shows only when the
  hand swings clear.
- **fadeOut** draws the full figure until it pops to eyes-only in `stalk`, as the old boss did. It does not fade with
  `seen`.
- The QA scene's lamps are much brighter than the Belfry. There the armour reads pale grey, but its albedo is dark
  steel as on the sheet (`--view albedo`).
- The swing's first live tick is measured on the exact target (spear over in front). On screen the easing still
  carries the spear from overhead for 1–2 ticks while the box is already live. This is the same as the old boss and
  is well inside the 0.55 s telegraph.
- Halo, spires, flame and summon effects are fx (unlit, additive) drawn from measured VFX swatches. They are not
  painted bitmaps.

## 6. Godot 4 port

| Here | Godot 4 |
|---|---|
| REF joints × H | Bone2D rest positions × 66 px under a Skeleton2D |
| two-bone `fig.limb` IK, bend ±1 | SkeletonModification2DTwoBoneIK (flip_bend_direction for the arms) |
| pose channels and keyed states | AnimationPlayer tracks per state; an AnimationTree state machine named after the sim states |
| walk phase from `walkD` | a BlendSpace1D on ground speed, or a script that seeks the walk by distance |
| spear, flail, halo, mask, crown | rigid Sprite2D children of the wrist and head bones; the halo a PointLight2D in phase 1 |
| fx (spires, flame, summon circle, trails) | GPUParticles2D / Line2D trails, timed by AnimationPlayer method tracks on the same beats |
| `bossSweepBox` / `bossLandBox` / `bossStrikeBox`, `BOSS_LIVE` | Area2D hitboxes toggled by the animation on the same frames |
