// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name>; the tweak panel, an add-on, writes them back here.
// Units: px = art pixels (the game is drawn at 640x360), s = seconds, px/s, px/s².
// Godot port: these become exported vars on a Resource (e.g. PlayerTuning.tres).
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // ---- Movement (forgiving-jump) ----
  run_speed: { value: 150, min: 80, max: 260, step: 5 },        // px/s
  run_accel: { value: 1600, min: 400, max: 4000, step: 100 },   // px/s² on the ground
  air_accel: { value: 1200, min: 300, max: 4000, step: 100 },   // px/s² in the air
  gravity: { value: 1500, min: 600, max: 3000, step: 50 },      // px/s² rising
  fall_gravity: { value: 2100, min: 600, max: 4000, step: 50 }, // px/s² falling: fall faster than you rise
  jump_speed: { value: 440, min: 250, max: 700, step: 10 },     // px/s; peak ≈ jump_speed²/(2·gravity) ≈ 64 px
  jump_cut: { value: 0.45, min: 0.1, max: 1, step: 0.05 },      // share of upward speed kept when jump is released early
  max_fall: { value: 520, min: 200, max: 900, step: 10 },       // px/s
  coyote_time: { value: 0.1, min: 0, max: 0.3, step: 0.01 },    // s after leaving a ledge a jump still counts
  jump_buffer: { value: 0.12, min: 0, max: 0.3, step: 0.01 },   // s a jump pressed before landing still counts

  // ---- Dash (the found ability) ----
  dash_speed: { value: 380, min: 200, max: 700, step: 10 },     // px/s
  dash_time: { value: 0.17, min: 0.08, max: 0.4, step: 0.01 },  // s; distance ≈ 65 px
  dash_cooldown: { value: 0.42, min: 0.1, max: 1.5, step: 0.02 }, // s between dashes
  dash_iframes: { value: 0.2, min: 0, max: 0.5, step: 0.01 },   // s untouchable from the dash's start

  // ---- Blade (quick-slash) ----
  attack_time: { value: 0.24, min: 0.1, max: 0.5, step: 0.01 },   // s the swing lasts
  attack_active: { value: 0.1, min: 0.03, max: 0.25, step: 0.01 }, // s the blade can hit, from the swing's start
  attack_cooldown: { value: 0.3, min: 0.1, max: 0.8, step: 0.01 }, // s between swings
  attack_reach: { value: 34, min: 16, max: 60, step: 1 },          // px in front of the hero's centre
  attack_height: { value: 26, min: 10, max: 50, step: 1 },         // px tall hit box
  blade_damage: { value: 1, min: 1, max: 5, step: 1 },
  enemy_knockback: { value: 210, min: 0, max: 500, step: 10 },     // px/s pushed back on a hit
  self_recoil: { value: 110, min: 0, max: 300, step: 10 },         // px/s the hero steps back on a hit
  pogo_speed: { value: 380, min: 200, max: 600, step: 10 },        // px/s up when a down-strike lands

  // ---- Impact feel (restrained) ----
  hitstop_hit: { value: 4, min: 0, max: 12, step: 1 },     // ticks frozen on a blade hit
  hitstop_kill: { value: 8, min: 0, max: 20, step: 1 },    // ticks frozen on a kill
  hitstop_hurt: { value: 6, min: 0, max: 20, step: 1 },    // ticks frozen when the hero is hit
  shake_hit: { value: 1.5, min: 0, max: 6, step: 0.5 },    // px of screen shake on a hit
  shake_heavy: { value: 3, min: 0, max: 8, step: 0.5 },    // px of screen shake on a slam or a kill
  flash_time: { value: 0.08, min: 0, max: 0.3, step: 0.01 }, // s an enemy flashes when hit

  // ---- Hero health ----
  hero_hp: { value: 5, min: 1, max: 12, step: 1 },
  hurt_iframes: { value: 1.0, min: 0.2, max: 2.5, step: 0.05 }, // s untouchable after a hit
  hurt_knockback: { value: 220, min: 0, max: 500, step: 10 },   // px/s

  // ---- Lantern and braziers (the Fear mechanic) ----
  lantern_radius: { value: 104, min: 50, max: 220, step: 2 },    // px the lantern lights
  lantern_intensity: { value: 1.35, min: 0.3, max: 3, step: 0.05 },
  brazier_radius: { value: 150, min: 60, max: 300, step: 5 },    // px a lit brazier lights and protects
  brazier_intensity: { value: 1.5, min: 0.3, max: 3, step: 0.05 },
  ambient_light: { value: 0.022, min: 0, max: 0.3, step: 0.005 }, // fill light in the dark (0 = black)
  moon_light: { value: 0.07, min: 0, max: 1, step: 0.01 },       // the faint cold key outdoors

  // ---- Hushed Acolyte (cultist) ----
  acolyte_hp: { value: 3, min: 1, max: 12, step: 1 },
  acolyte_speed: { value: 60, min: 20, max: 160, step: 5 },        // px/s walking
  acolyte_sight: { value: 150, min: 50, max: 300, step: 5 },       // px it notices the hero (in light)
  acolyte_windup: { value: 0.45, min: 0.15, max: 1, step: 0.05 },  // s telegraph before the slash
  acolyte_lunge: { value: 230, min: 0, max: 400, step: 10 },       // px/s during the slash
  acolyte_recover: { value: 0.6, min: 0.2, max: 1.5, step: 0.05 }, // s open to a punish after the slash

  // ---- Shadow-crawler (lurker) ----
  crawler_hp: { value: 2, min: 1, max: 8, step: 1 },
  crawler_speed: { value: 70, min: 20, max: 200, step: 5 },        // px/s stalking at the light's edge
  crawler_lunge: { value: 330, min: 100, max: 600, step: 10 },     // px/s lunge
  crawler_windup: { value: 0.5, min: 0.2, max: 1.2, step: 0.05 },  // s eyes flare before the lunge
  crawler_rest: { value: 1.4, min: 0.4, max: 3, step: 0.1 },       // s back in the dark between lunges
  crawler_burn: { value: 1.2, min: 0, max: 4, step: 0.1 },         // s in brazier light before it flees for good

  // ---- Bell-Warden (elite) ----
  warden_hp: { value: 12, min: 3, max: 30, step: 1 },
  warden_speed: { value: 45, min: 10, max: 120, step: 5 },
  warden_charge: { value: 270, min: 100, max: 450, step: 10 },     // px/s shield bash
  warden_windup: { value: 0.65, min: 0.2, max: 1.5, step: 0.05 },
  warden_slam_stun: { value: 0.95, min: 0.3, max: 2, step: 0.05 }, // s stuck after the slam: the punish window

  // ---- The Forsaken Beast (PROPOSED: refer/enemy/The Forsaken Beast/style_sheet.png) ----
  beast_hp: { value: 6, min: 1, max: 20, step: 1 },
  beast_speed: { value: 26, min: 10, max: 80, step: 1 },          // px/s prowl (its stride is 18.6 px a cycle: ~1.4 cycles/s, the sheet's 8-frame walk at ~11 fps)
  beast_sight: { value: 170, min: 60, max: 320, step: 5 },        // px it notices the hero
  beast_reach: { value: 40, min: 16, max: 80, step: 2 },          // px from the hero where it starts the swipe
  beast_windup: { value: 0.6, min: 0.25, max: 1.2, step: 0.05 },  // s rearing up (the socket kindles) before the swipe
  beast_swipe: { value: 0.3, min: 0.15, max: 0.6, step: 0.01 },   // s of the swipe; the claw box is live from 15 % to 85 % of it
  beast_lunge: { value: 150, min: 0, max: 320, step: 10 },        // px/s forward at the start of the swipe
  beast_claw_w: { value: 30, min: 12, max: 50, step: 1 },         // px the claw box reaches in front
  beast_claw_h: { value: 40, min: 16, max: 56, step: 1 },         // px the claw box reaches up from the ground
  beast_recover: { value: 0.75, min: 0.2, max: 1.6, step: 0.05 }, // s crouched after the swipe: the punish window
  beast_hurt: { value: 0.24, min: 0.08, max: 0.6, step: 0.02 },   // s of a flinch (not in the wind-up or swipe)
  beast_death: { value: 1.3, min: 0.4, max: 3, step: 0.1 },       // s of the collapse
  beast_corpse: { value: 0.6, min: 0, max: 3, step: 0.1 },        // s it lies still before it dissolves

  // ---- Blessed Host: Warden of the Pale Bell (boss) ----
  boss_hp: { value: 26, min: 6, max: 60, step: 1 },
  boss_phase2_at: { value: 0.5, min: 0.2, max: 0.8, step: 0.05 },  // share of hp where phase 2 begins
  boss_speed: { value: 70, min: 20, max: 160, step: 5 },
  boss_windup: { value: 0.55, min: 0.25, max: 1.2, step: 0.05 },   // s telegraph of a sweep
  boss_rest: { value: 0.9, min: 0.3, max: 2, step: 0.05 },         // s between attacks, phase 1
  boss_shock_speed: { value: 230, min: 100, max: 400, step: 10 },  // px/s of the slam's ground wave
  boss_dark_glint: { value: 0.6, min: 0.3, max: 1.2, step: 0.05 }, // s of eye glint before a strike from the dark
  boss_snuff_every: { value: 9, min: 4, max: 20, step: 0.5 },      // s between snuffing a lit brazier, phase 2
  boss_reveal_stun: { value: 1.3, min: 0.5, max: 3, step: 0.1 },   // s staggered when caught in brazier light
  boss_summons: { value: 2, min: 0, max: 4, step: 1 },             // crawlers called in phase 2
};
