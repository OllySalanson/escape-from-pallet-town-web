# A standing Pokemon run from stays

The captain, 16 Dec 2026: "I just fought the Onix in the caves and I had to run away and it disappeared. I don't think it should do that."

THE SLEEPER, B3F's Onix (Lv 12), in a test-mode build at 1200x768:

| | |
|---|---|
| **Before** (`main`): run from, it is gone | ![](before-after-running.png) |
| **After**: run from, it is still there, beside the player | ![](after-after-running.png) |
| Three steps west: it has followed one tile, slowly | ![](after-walked-off.png) |
| Three seconds on: it stopped one tile behind the player | ![](after-it-follows.png) |
| It gave up and walked back to its spot | ![](after-gone-home.png) |

Made with `node tools/playtest/fledStanding.mjs <url> <out dir>` against a
`VITE_EPTW_TEST_MODE=pixels` build served by `vite preview` (`--before` on the
`main` build, which reports instead of failing). The driver stands the player
beside the Sleeper, presses SPACE, RUNs, walks off, and checks that it stays,
follows, never stands on the player, goes home, and that SPACE beside it again
is the fight again.
