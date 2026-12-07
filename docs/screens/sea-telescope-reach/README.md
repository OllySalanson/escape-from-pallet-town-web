# The coin telescope reaches the sky on a phone

THE POINT's coin telescope kept the middle of its glass inside the picture. A phone's view is tall: at 4x on the 360x740 Android, half the view is 43 rows of the picture, so the middle never rose above row 43. The sky's flyers cross between rows 13 and 79, so the high ones could not be held, and nothing in the sky could be logged there. Desktop was nearly as bad: the highest flyers sat just above its reach, and at 2x the lowest near swimmers sat below it.

Now the glass goes up and down as far as anything it can hold at its zoom (`aimRange` in `src/game/base/seaTelescope.ts`). From 4x it reaches the sky's top, and from 2x the sea's foot. Past the picture's edge, the glass shows more sky above, and below the swell carries on.

- `before-360x740.png` - the 360x740 Android at night, glass pushed as high as it goes, golbat flying above it, out of reach.
- `after-360x740.png` - the same phone, the glass up in the sky, a golbat held and its card on its way to the logbook.
- `after-landscape.png` - an iPhone on its side (844x390), the same.

Made with `tools/playtest/seaTelescope.mjs`, run with the page emulating each phone, against a `VITE_EPTW_TEST_MODE=pixels` build. Before the fix it failed on both phones with "golbat was never seen"; after, it passes on both.
