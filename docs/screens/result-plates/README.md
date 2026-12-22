# A raid result's plates stand at one height

**The fault.** Under the line-up on a raid that got out, one row holds, left to right:
- the money, on a plate;
- what went into the chest, in its cell;
- what was left behind (taken off the card on 12 Dec 2026, `docs/screens/no-left-behind/`);
- the clock, on a plate.

The money's plate is as tall as its gold figures: 24 units of line and a one-unit rim, 26 units. The clock's plate was held to its floor of 20 units, so it stood 12 pixels shorter than the money beside it, on every result.

**The fix.** `.moment-stat`'s floor is now the money's 26 units, so the two plates are level. `style.test.ts` ties the floor to the money's line height and rim, so a change to one is a change to both.

## Pictures

From test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`):
- `1280-close.png`: the row at 1280x720, `main` on top, this change under it.
- `1280-before.png` and `1280-after.png`: the whole screen at 1280x720.
- `390x844.png`: the result on a 390x844 phone, shown at its CSS size, `main` on the left.

What is left behind differs between runs; only the plates are the change.

How they were made:
1. The save is one after mission 8, with mission 9 (MAUD'S LIBRARY BOOK) in hand.
2. The run jumps in at Mill Square, walks onto the stake trail's first coin and on to the book, and goes out by the compass.
3. It waits eight seconds for the result to settle.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<a save after mission 8>
```
