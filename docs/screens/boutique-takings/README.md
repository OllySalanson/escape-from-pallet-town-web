# The Boutique pays you its first takings

Mission 7 home, THE HARBOUR BOUTIQUE's shopkeeper takes the PATTERN BOOK back and pays ₽1000. She said "Take this. It's our first sale!", which made her paying you a sale, the wrong way round. Now: "Here - the till's first takings, for you!"

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures were taken with `node tools/playtest/oaksTour.mjs <url>?testmode=pixels <dir> --mission=7` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The next box is "You received ₽1000." in both.
