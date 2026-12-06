# A phone's own Back is the pad's BACK

The phone hunt, 6 Dec 2026. Android's back gesture (or its back button) is how a phone player goes
back, and the page let the browser have it: with THINGS open in the harbour, one Back left the
game altogether, and in a raid it brought up the browser's own "Leave site?" box. Firstmate picked
option A: while the game is played by touch, the phone's Back does what the pad's BACK does.

| | Before (`main`) | After |
| --- | --- | --- |
| THINGS open at 360x740 | ![](before-things-open.png) | ![](after-things-open.png) |
| Then the phone's Back | the page left the game (`about:blank`) | ![](after-back-closed-things.png): THINGS shut, the harbour stays |

A second Back in the yard stays in the game too, as the pad's BACK there does. On the title Back
leaves as it always did, and with a keyboard nothing changes: Back and a reload are what they were.

## How it was made

`node tools/playtest/systemBack.mjs <url> <dir> [narrow|landscape]` against a
`VITE_EPTW_TEST_MODE=pixels` build, on phones emulated by `tools/playtest/phone.mjs`. It steps the
browser's history back with CDP's `Page.navigateToHistoryEntry`, which is what the phone's Back
does. On this branch all four checks pass upright (360x740) and on its side (915x360); the "before"
is the same driver against a build of `main`'s `src/main.ts`, where the first Back left the game.
