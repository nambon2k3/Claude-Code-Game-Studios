# Decisions

- **Deliverable:** character — a model sheet of the main character (front, 3/4, side, back) over a walk strip; `index.html` live and `out/sheet.png` (2×).
- **Budget:** 45 min (user gave none).
- **Frame:** 480×270, shown at 2×. The smallest thing that must read is a visor hole, 2 px, on a helm ~14 px wide; figures ~99 px tall (73 % of a 120×135 cell), the floor for a sheet is 80.
- **Input:** `temp/main-character.png` (an ink concept turnaround) is the authority for the design: tall plate helm flaring up to a crown of spikes, six holes in a 3-2-1 visor, layered pauldrons, rope belt with hanging bells, torn tabard and back cloth, long thin limbs, a wavy jagged blade. `temp/sample.png` is the authority for the look: monochrome, heavy black ink outline, grey fills, white metal highlights, flat mid-grey ground. Dropped as accident: the paper texture, hand-written labels, the loose detail callouts.
- **Palette:** METAL 7 steps (near black → warm white, finish metal: the white highlights), UNDER 5 (near-black under-suit), CLOTH 5 (dark warm grey rags), ROPE 4 (brown-grey), PAPER 10 (flat greys, the ground ~#5e5e5e like the sample). Outline pure black. No accent colour: the sample has none. 31 colours.
- **Sound:** none.
- **Anchor:** none
- **Views:** front (six visor holes, both pauldrons, tabard and bells, both legs and feet), 3/4, side (helm profile with its flat face plate, the blade's zig-zag reads full length), back (no visor, the ragged back cloth over the back).
- **Cells:** 4 × 2; figure H ≈ 99 px; top row the turnaround, bottom row 4 phases of the walk.
- **Parts:** createBiped (head 0.2, build 1.05) with drawHead replaced by a helm poly + 7 spike capsules + 6 hole ellipses; far pauldron in 'body', near pauldron in 'front'; tabard and back cape as ragged polys; rope belt as two ellipses with 4 corded bells; blade as a capsuleZ chain from the near hand.
- **Loops:** the walk strip, 4 s, 2 strides (the page's).
- **Out of scope:** colour, a lit scene, combat animation, the concept sheet's callout drawings.
