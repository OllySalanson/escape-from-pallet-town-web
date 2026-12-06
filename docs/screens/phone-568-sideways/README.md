# A 320-wide phone on its side keeps its pad on the glass

The phone hunt, 6 Dec 2026. On its side a phone gives the game a column in the middle at least
the smallest game screen wide (320), and the pad's two columns either side. The pad shrinks to
make room, but no further than `MIN_PAD_SCALE` (0.75), and on a 320-wide phone on its side
(568x320: an iPhone SE of 2016) that left both columns too narrow for it: OK was cut off at the
right edge of the glass and BACK stood over the game and its menus.

Firstmate's pick (A): there, and only there, the pad shrinks below its floor until both columns
fit, to 0.61 at 568x320, and never so far that OK is under a fingertip (44 pixels across;
`LEAST_SIDEWAYS_PAD_SCALE` in `src/game/display/touchLayout.ts`). BACK's word, too wide for its
smaller disc, is drawn a stem thinner (`touchPad.ts`). Every other phone is unchanged.

| Before (`main`, 568x320) | After |
| --- | --- |
| ![](before-things.png) | ![](after-things.png) |
| ![](before-harbour.png) | ![](after-harbour.png) |

## How it was made

`tools/playtest/menusAudit.mjs --fit --veteran --only=harbour-yard,your-things` on a
`VITE_EPTW_TEST_MODE=pixels` build, with a scratch copy of the tool that adds a 568x320 phone
(device pixel ratio 2, touch) to `DEVICES`. The "before" is the same run against a build of
`main`'s `touchLayout.ts` and `touchPad.ts`.
