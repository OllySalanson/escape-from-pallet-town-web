# THE PRIZE WINDOW's held berries on one plank, on a phone

The held berries are meant to stand on one plank. In a small room each takes
46 game pixels, so seven take 322. A 360x740 phone's shelf is 314, and the
seventh, the LUM BERRY, stood alone on a plank of its own.
`menusAudit.mjs --phone=narrow` says so: "WRAPPED game-corner-prizes".

In a small room the berries' row now keeps to one line and gives a little to
each berry, no narrower than 36 game pixels (the 32-pixel picture and some
plank). Where 46 each fits (375x667, on its side, 800x600, 1024x768) nothing
changes.

| Before, 360x740 | After, 360x740 | After, 375x667 | After, 1024x768 |
| --- | --- | --- | --- |
| ![Before](before-360x740.png) | ![After](after-360x740.png) | ![375x667](after-375x667.png) | ![1024x768](after-1024x768.png) |

Made with `node tools/playtest/menusAudit.mjs <build> <dir> --veteran --fit
--only=game-corner-prizes` and `--phone=narrow`, `--phone=small` or
`--window=1024x768`, on a `VITE_EPTW_TEST_MODE=pixels` build (`--base=/`).
