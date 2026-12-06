# The POLICEMAN says where the key went in plain words

The first-missions hunt (6 Dec 2026): giving mission 2, the POLICEMAN said
**It took the key to its hoard in the withies, in THE CROSSING.** - "withies"
is a word a newcomer will not know, and two "in"s in a row. Now: **It took the
key to its hoard over in THE CROSSING.** (`bolthole-key` in
`src/game/hub/errands.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/oaksTour.mjs <url> <dir> --mission=1` on a
`VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this change
(after). On `main` that tour still pins the POLICEMAN's older lines ("A MEOWTH
ran off with the key ..."), and fails on both builds for that alone; #1300
brings its pins up to date, and its pin on this line is a prefix this wording
keeps.
