# A gift disc's move is named in capitals

The battle says a move in capitals ("learned ROCK TOMB!"), and so does FireRed's own hand-over: "HM04 contains STRENGTH." Three keepers named theirs in sentence case: Brock's "Take TM39: Rock Tomb hurls boulders." (mission 4), the captain's "HM01 is Cut." and the Warden's "HM04 contains Strength." They now say ROCK TOMB, CUT and STRENGTH, and `errands.test.ts` holds any gift disc's move named in a thanks to those capitals.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=4` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
