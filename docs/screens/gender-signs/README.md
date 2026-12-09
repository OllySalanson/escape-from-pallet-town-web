# NIDORAN♂ and NIDORAN♀ in the game's own letters

**The fault.** Orange Kid, the game's one typeface, has no ♂ (U+2642) or ♀ (U+2640). So every NIDORAN♂ and NIDORAN♀ borrowed its sign from whatever font the system falls back to:
- On a menu screen it came out thin, smooth and half the height of the N before it. The Pokédex's line was "No. 032 NIDORAN♂ · Met, not owned yet.", and a lost raid's report asked "What beat you? Knocked out by NIDORAN♂'s PECK."
- On a canvas screen (dialogue, a fight) it was cut to pixels at run time, from a face that differs on every machine.

Both kinds of Nidoran live in the first places a new game walks.

**The fix.** The two signs are drawn on Orange Kid's own grid, as the Pokédollar sign already was:
- ♀ is the O's ring at five rows with a cross under it.
- ♂ is the same ring at the foot of six cells, as wide as Orange Kid's A, with its arrow out of the top corner.

The three signs share one face, `public/assets/battle/orange-kid-signs.ttf`, which was `pokedollar.ttf`. `scripts/draw-orange-kid-signs.mjs` draws it, and `unicode-range` in `src/style.css` joins it to the family. `node tools/pixelText/bakeGlyphs.mjs` baked the two new glyphs into the canvas lettering; every other glyph in that file is unchanged.

## Pictures

From test-mode `pixels` builds at 1280x720, `main` above this change in each pair:
- `pokedex-line.png`: the Pokédex's line for No. 032, three times its size. `pokedex-before.png` and `pokedex-after.png` are the whole screen.
- `dialogue-line.png`: a dialogue box naming both signs. `dialogue-zoom.png` is NIDORAN♂ four times its size.
- `pokedex-line-390x844.png`: the same Pokédex line on a 390x844 phone after the change, at the phone's three device pixels to one.

The dialogue line is not a line the game says. It was put up in the harbour with the page's game handle: `getScene('base').askInBox('Wild NIDORAN♂ appeared! NIDORAN♀ is with it.', () => {})`.

How they were made:
1. The save is one in free play after mission 14, whose last raid went down to a NIDORAN♂, so the Pokédex has met it.
2. X opens the Pokédex, and the cursor is moved to No. 032.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
```
