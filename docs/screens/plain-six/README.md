# A 6 that nobody takes for a 0

Olly, 22 Dec 2026, of the title screen: the 6 looks like a 0.

**The fault.** Orange Kid, the game's one typeface, draws its 6 as its 0 with a one-pixel notch in the side. At 12 and 14 pixels, the sizes nearly every canvas word is set in, the two were four pixels apart. Its 9 was the same notch turned round, and its 3 was three pixels from its 8. A letter can be guessed from its word; a price, a level or a clock cannot.

**The fix.** Those three figures are drawn again on the typeface's own grid, no wider than they were:
- the 6 has a tail that leans, as Orange Kid's 7 does;
- the 9 is that 6 turned round;
- the 3 has a flat top, as its 5 has.

They join the ₽, ♀ and ♂ in `public/assets/battle/orange-kid-signs.otf`, drawn by `scripts/draw-orange-kid-signs.mjs`, joined to the family by `unicode-range` in `src/style.css` and cut for the canvas by `tools/pixelText/bakeGlyphs.mjs`. The file is CFF outlines now, with Orange Kid's own alignment zones and stem widths: without them a browser that hints set the new 6 a pixel shorter than the 5 beside it, and the ♀ and ♂ a pixel shorter than the N before them.

`src/game/ui/bakedGlyphs.test.ts` holds every two figures at least six pixels apart, but for the 8 and the 0, which are four: an 8 is pinched on both sides with a bar across, and reads.

## Pictures

`before` is `main` above this change. Test-mode `pixels` builds, filmed on GitHub's machine.
- `figures-*.png`: the shipped 14px glyphs, five times their size.
- `title-<window>-*.png`: CONTINUE on a save with sixteen Pokémon, at 1280x720, on a 412x915 phone and on a 375x667 one.
- `fight-*.png`: a level 16 on 36 of 40 HP, at 1280x720 above and at 375x667 below.
- `shop-*.png`: ₽3690 at Bill's, at 1280x720.
