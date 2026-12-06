# Two keepers' thanks that echoed others

Handed their things back, two keepers said what another keeper had just said in the walks before:

| Keeper | Before | After | Echoed |
|---|---|---|---|
| Gardener (mission 8) | My can! The library beds will drink tonight. | My can! The library beds have been gasping for it. | Day-Care Man: "The little ones will eat tonight." |
| Day-Care Man (mission 10) | One of them dug this up. Have it! | One of them dug this up. It's yours! | Reader, a mission earlier: "This was pressed inside. Have it!" |

The Day-Care Man's lines stay tied to his pen (`base/dayCarePen.ts`: the DIGLETT that dug up the QUICK CLAW).

| Before | After |
|---|---|
| ![](before-gardener.png) | ![](after-gardener.png) |
| ![](before-day-care.png) | ![](after-day-care.png) |

The pictures were taken with `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <dir> --mission=8` (and `=10`) against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before, an older build with the same lines) and with it (after).
