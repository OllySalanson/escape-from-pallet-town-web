# Every gift is named in capitals

Each mission ends on FireRed's "You received ..." box. Fifteen of them name the thing in the capitals every box names a thing in ("You received five GREAT BALLS.", "a MOON STONE"), but two did not: Oak's "You received five Poké Balls." after the parcel, and Bill's "You received an Eevee." after the amber. They are now "You received five POKé BALLS." and "You received an EEVEE.", and `errands.test.ts` holds every gift to it.

| Before | After |
|---|---|
| ![](before-balls.png) | ![](after-balls.png) |
| ![](before-eevee.png) | ![](after-eevee.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=3` and `--mission=6` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
