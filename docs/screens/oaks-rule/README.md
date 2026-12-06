# Oak says what a raid is in his own voice

The first-missions hunt (6 Dec 2026): at THE RAID ARENA's rail, with a new
save's partner just chosen, Oak's first word on what a raid is read like a
rulebook - **On a raid, grab what you can and walk out through an exit.** Now it
is his: **A raid's simple: grab what you can, then find an exit!**
(`FIRST_WORDS.lab` in `src/game/hub/firstWords.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/firstRaid.mjs <url> <dir> --shots --window=1280x800`
(which now pictures each box said at the rail, `the-hall-says`) on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after).
