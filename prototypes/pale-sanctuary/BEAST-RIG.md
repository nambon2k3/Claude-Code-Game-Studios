<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# The Forsaken Beast: rig, joints and animation

Source: `refer/enemy/The Forsaken Beast/style_sheet.png` (canonical). Code: `src/view/beast.js` (rig and poses),
`src/sim/enemies.js` (`createBeast`, `beast()`, `BEAST_HIT`, `beastClawBox`). Status: **PROPOSED**. The enemy, its
behaviour and its place in the Lower Cloister are slice proposals, not canon.

## 1. Audit (before any change, 2026-12-18)

| Asked for | Found |
|---|---|
| Godot 4 scene, CharacterBody2D, Skeleton2D / Bone2D, AnimationPlayer / AnimationTree | **None.** The repo has no `project.godot`; `src/` is empty. The only game is this browser prototype (pixelcore, WebGL2). Its figures are code rigs drawn each frame. The prototype's brief keeps Godot 4 as the target, so §6 maps the rig to Godot. |
| A Forsaken Beast in the game | None. Five enemy kinds existed (acolyte, crawler, eyes, warden, boss). |
| Joint Structure / Rig Reference | **None for this enemy.** The sheet has no joint markers. |
| Sprite sheets, PNG frames | One sheet: 1536×1024, **RGB, no alpha**, a grey gradient ground with a soft drop shadow under each figure. It has a main pose, a 6-swatch palette, a scale reference (~1.8 m, about 0.86 of the hero's silhouette), Idle (8 frames), Move/Walk (8) and Attack (labelled 8, **7 drawn**). Frames are ~110 px tall. No part layers. |
| Hurt, death | Not on the sheet. |
| Jump, fall, land, dash | Not on the sheet, and not part of this enemy (it is a ground prowler). They are the hero's states and are out of scope here. |

What that rules out: a Skeleton2D cut-out from the sheet. It would mean slicing a flattened, painted, inconsistent
image into parts that were never drawn separately, which gives gaps at every joint and light painted in the wrong
place. So the sheet is **measured, not pasted**: proportions, joints, silhouette, palette and the order and amplitude of
each animation's phases are taken from it, and the body is drawn in code (`createFigure`) with computed form shading.

## 2. Rig hierarchy

Rest space: u forward, v up, × H (H = 32 px, ground to horn tips), (0, 0) between the feet.

```
root  (the enemy body's feet: physics owns x, y; the rig never moves it)
└── pelvis                          drop (whole px) lowers it; the legs absorb it by IK
    ├── upper body                  rotates about the pelvis by `bow`, shifts by `lean`
    │   ├── belly, chest, back hump (torso)
    │   ├── stake + sword            rigid, stuck in the back
    │   ├── mantle                   cloth: hem streams back with speed, flutters (secondary motion)
    │   ├── strap                    oxblood accent
    │   ├── yoke                     rigid bone plate + 4 spikes, drawn OVER the near shoulder
    │   ├── neck ── head             its own angle (`head − bow/2`: it stays near level as the body pitches)
    │   │           ├── skull mask   rigid, beaked; horns ×2; 1 px socket
    │   ├── near shoulder ── elbow ── wrist ── hand ── 3 claws     IK to a wrist target; elbow guard + spike
    │   └── far shoulder ── elbow ── wrist ── hand ── 3 claws      IK; one step darker; 0.9 length (see §5)
    ├── near hip ── knee ── ankle ── foot ── 2 talons             IK to an ankle target, knee forward
    ├── far hip ── knee ── ankle ── foot ── 2 talons              one step darker
    └── waist: loin rags (cloth) + bone plates and 2 shards (rigid)
```

Draw order, back to front: mantle → far leg → far arm → stake, sword → torso → neck → strap → near leg → waist rags and
bones → near arm → yoke → skull. The far limbs are behind the torso, and the near limbs and the yoke are in front.
The figure kit draws a dark seam where a part touches one in front of it. Rigid parts (skull, yoke, plates, claws,
stake, sword) are placed, never stretched. Limbs are capsules that overlap at every joint, so a bend opens no gap.

## 3. Joints and pivots

Measured on the sheet's main pose. Sheet frame: ground row y 530, root x 210 (midway between the feet), H = 380 px
(ground to horn tips), with a 0.1 H grid laid over it. `drawn` is the rig's rest pose, read back by
`window.game.beastQA()` (`evidence/beast-qa.json`). The sheet has no markers, so every joint is read from the drawn
anatomy. `est` marks the ones hidden under cloth or plates.

| Joint | Sheet (u, v × H) | Drawn | Error px | Note |
|---|---|---|---|---|
| pelvis | +0.02, 0.48 | +0.020, 0.480 | 0 | est: under the waist plates |
| hipN | +0.07, 0.46 | +0.070, 0.460 | 0 | est: under the waist plates |
| hipF | −0.04, 0.46 | −0.040, 0.460 | 0 | est: under the waist plates |
| kneeN | +0.22, 0.30 | +0.198, 0.287 | 0.82 | IK result |
| kneeF | −0.14, 0.27 | −0.118, 0.260 | 0.78 | est: under the mantle; IK result |
| ankleN | +0.14, 0.08 | +0.140, 0.080 | 0 | |
| ankleF | −0.25, 0.09 | −0.250, 0.090 | 0 | |
| toeN | +0.31, 0.00 | +0.312, 0.000 | 0.07 | |
| toeF | −0.13, 0.00 | −0.080, 0.005 | 1.61 | the sheet foreshortens the far foot (§5) |
| chest | +0.10, 0.70 | +0.100, 0.700 | 0 | est: mass centre |
| neck | +0.20, 0.79 | +0.200, 0.790 | 0 | est: under the yoke |
| head (pivot) | +0.30, 0.78 | +0.300, 0.780 | 0 | |
| jaw tip | +0.40, 0.62 | +0.400, 0.620 | 0 | |
| shN | +0.18, 0.71 | +0.180, 0.710 | 0 | est: under the yoke |
| shF | +0.02, 0.73 | +0.020, 0.730 | 0 | est: under the yoke |
| elN | +0.31, 0.50 | +0.305, 0.500 | 0.15 | IK result |
| elF | −0.14, 0.58 | −0.144, 0.583 | 0.15 | IK result |
| wrN | +0.35, 0.32 | +0.350, 0.320 | 0 | |
| wrF | −0.18, 0.42 | −0.180, 0.420 | 0 | |
| clawN (mid tip) | +0.40, 0.17 | +0.419, 0.161 | 0.67 | |
| clawF (mid tip) | −0.16, 0.27 | −0.190, 0.247 | 1.20 | |

**Largest error: 1.61 px** (far toe). Every other joint is within 1.2 px, and 14 of 21 are exact.

| Bone | Length × H | Parent | Rotation and limit |
|---|---|---|---|
| thigh / shin | 0.215 / 0.215 | pelvis | 2-bone IK, knee always forward (`bend +1`); reach clamps at 0.43 H |
| foot | 0.19 | shin | pitch 0.46 rad at rest (heel up), up to +0.9 at toe-off and in the swing; never below the ground (`min(pitch, asin(ankle v / foot))`) |
| upper arm / forearm | 0.245 / 0.185 (far ×0.9) | upper body | 2-bone IK; near elbow forward and out (as on the sheet), far elbow back |
| hand + claws | 0.07 + 0.10 | forearm | along the forearm; claws spread 0.25–0.60 rad (the `spread` channel), curled 0.6 |
| upper body | — | pelvis | `bow` −0.35 (reared) … +1.25 (fallen forward) |
| head | — | neck | `head − bow/2`, −0.4 … +0.42 |

Sprite attachment: no sprites. Every part is drawn at its bone in rest space each frame. For Godot, see §6.

## 4. Animation

The method is the same for every state: **skeletal pose keys on the code rig, with no frame-by-frame art.** The sheet
frames drift from one another (each pose is redrawn), so the rig takes each row's phase order, timing and amplitude,
not its exact per-frame drawing. A state writes a target pose of 18 channels. The drawn pose follows it at a
per-state rate (swipe 45/s, walk 40, dying 14, else 22), so a state change never pops. The view animates on the
enemy's **sim clock** (`e.clock`), so hit-stop or a dropped frame cannot desynchronise the pose from the hit box.

| State | From | What it does | Timing (`config.js`) |
|---|---|---|---|
| idle | sheet row 1 | 8 held frames per 1.6 s breath: the hunch rises and sinks 1 px, the head lags, the claws sway, the mantle stirs. Feet stay planted. | loop 1.6 s |
| walk | sheet row 2 | Low prowl, hips 1 px down plus a 1 px dip per step, head bob, arms swinging against the legs, mantle streaming. **Toe-driven**: a planted toe keeps its world x, the heel peels up in the last third of the stance, then the foot swings. The cycle runs on ground actually covered (`e.walkD`). | 18.6 px per cycle; `beast_speed` 26 px/s → 1.4 cycles/s |
| windup | attack F1–F3 | Crouch, weight back with the claw drawn low, then rear up with the claw high and forward. The socket kindles violet from 45 %. | `beast_windup` 0.6 s |
| swipe | attack F3→F6 | Low lunge with the claw sweeping in front (F4), thrown up high (F5), brought down through the crescent (F6). A pale trail follows the claw. Short lunge forward. | `beast_swipe` 0.3 s, `beast_lunge` 150 px/s |
| recover | attack F7 | Wide low crouch, then eases back to rest. The punish window. | `beast_recover` 0.75 s |
| hurt | — (designed) | Reels back, head up, arms flung. Only from idle, walk or recover: the wind-up and swipe have hyper-armour (flash only, 0.25 knockback). | `beast_hurt` 0.24 s |
| dying | — (designed) | Reels, knees buckle, pitches forward onto the knees and face, lies still, then dissolves (`dissolve` event). | `beast_death` 1.3 s + `beast_corpse` 0.6 s |

**Hit box timing.** The claw box (`beastClawBox`: 30 px in front, 40 px up) is live from 15 % to 85 % of the swipe.
`beastQA()` builds the exact pose on each of the swipe's 19 ticks: the claw tip is inside the box on every tick the box
is live (`evidence/beast-qa.json`, `swipe`).

## 5. QA

- **Preview scene:** `index.html?scene=beast` shows every state live, each on its own loop. `&strip=idle|walk|attack|react`
  lays exact frames side by side as the sheet's rows do. `&joints=1` marks every joint (red body, green near, blue far)
  and `&boxes=1` draws the hurt box and the live claw box. `?scene=figures` shows the Beast in the enemy lineup.
- **Numbers:** `window.game.beastQA()` returns joints against the sheet, claw against box per tick, and the walk slide.
  `window.game.warp(room, tx, ty)` and `window.game.world` support scripted fights.
- **Results on the final build:** joint error ≤ 1.61 px; walk foot slide **0 px** on both feet (10.7 px in the first
  build: the walk is now driven by the toe, and a clamp that pinned a lifted toe to the ground was fixed); claw out of the live box on **0** live ticks; `--strict` shows 0 console errors, 0
  exceptions and 0 GL errors in the title, play, figures and every beast strip.
- **Scripted fight in the Lower Cloister** (hero standing, then striking in the recovery): idle → walk at 104 px →
  wind-up at 40 px → swipe hits (hero 5 → 4 HP) → recover → hurt … → dying at 7.8 s → dissolved 2 s later. Three
  swipes landed, and the Beast died on the fourth wind-up.
- **Evidence** (`evidence/`): `beast-joints-vs-sheet.png` (measured joints on the sheet | the drawn rest pose with its
  joints), `beast-attack-vs-sheet.png` and `beast-walk-vs-sheet.png` (sheet row over the drawn strip),
  `beast-strips.png` (every strip, albedo and lit), `beast-fight.png` (walk, wind-up, swipe, recover, hurt, dying, in
  game), `beast-figures.png` (lineup), `beast-qa.json`.

### Known issues and limits

1. **Scale costs detail.** At 32 px (the sheet's scale reference puts it at about 0.86 of the hero's ~37 px), the
   sheet's plate texture, fur spikes, hanging bone charms and claw count are reduced: 3 claws per hand of 3–4 px, 2
   talons per foot. The skull is 5 × 10 px.
2. **Far side foreshortened on the sheet.** The main pose is turned a little toward the viewer, so the far arm is
   drawn at 0.9 length and the far toe ends up 1.6 px from its sheet position. The rig is a pure profile otherwise.
3. **Hurt and death are designed, not referenced.** The sheet has neither. Both are PROPOSED.
4. **The violet socket is an addition.** The sheet's socket is black. It kindles only in the wind-up, as the game's
   Fear-touched eye, so the strike reads in the dark. Remove it in `drawBeast` if the sheet must hold exactly.
5. **Colour from existing ramps** (the palette budget is shared): bone `LINEN` (slightly warmer than the sheet's
   near-neutral bone), hide `IRON` (a cooler grey than the sheet's warm dark grey), mantle `UNDER`, strap `CLOAK`.
   Under the warm lantern the hide and mantle lift to warm browns.
6. **Easing lag.** The drawn swipe trails the exact pose by about one tick (a 22 ms time constant). The box is checked
   against the exact pose.
7. **Facing flips in one frame,** as for every enemy here.
8. **Not tested by a human.** Feel, difficulty (6 HP, 0.6 s wind-up, 0.75 s punish window) and the extra threat in the
   Lower Cloister have only been checked by script.
9. **Attack row count.** The sheet labels the attack "8 frames" and draws 7. The rig keys all 7.
10. **Sound** reuses the existing events (`notice`, `windup` heavy, `enemySlash`, `kill`, `dissolve`). No new sound.

### What would allow a Skeleton2D cut-out rig (the production path)

Separately painted layers on transparent ground, at one scale, in the rest pose: skull with horns, yoke, chest/torso,
belly, pelvis with waist plates, mantle (as one sheet, to be weighted), loin rags, and for each side an upper arm,
forearm with guard, hand, claws, thigh, shin, foot with talons, plus stake and sword. Pivots marked on each, and an
overlap margin at every joint (the upper arm reaching under the yoke, the thigh under the waist plates). Hurt and death
reference frames are also needed.

## 6. Godot 4 port

| Here | Godot 4 |
|---|---|
| enemy body (`createBeast`, hw 9, h 26) + `beast()` | `CharacterBody2D` + a script with `match state:`; values from a `Resource` mirroring `config.js` `beast_*` |
| rig in `build()` | `Node2D VisualRoot` → `Skeleton2D` with bones named as in §3 (`Pelvis`, `UpperBody`, `Neck`, `Head`, `ShoulderN`, `ElbowN`, `WristN`, `HipN`, `KneeN`, `AnkleN`, …); `SkeletonModification2DTwoBoneIK` for each limb with the same `bend` |
| skull, yoke, plates, claws, stake, sword | `Sprite2D` children of their bone (rigid, never deformed) |
| mantle, rags | `Polygon2D` weighted to `UpperBody`/`Pelvis`, or a verlet strip in `SecondaryMotion` |
| pose keys (`K`, `HURT_KEY`, `DIE_KEYS`, walk/idle functions) | `AnimationPlayer` tracks per state; `AnimationTree` state machine with blend times taken from the easing rates |
| `BEAST_HIT`, `beastClawBox` | a `Hitbox` `Area2D` enabled by method-call tracks at 15 % and 85 % of `swipe` |
| `e.walkD` → walk phase | `AnimationTree` time scale driven by `velocity.x / 18.6` (cycles per px), so feet stay planted |
