# Oak's custom POKé BALL, as the box after it names them

Mission 3's hand-over: Oak opened his parcel with "Ah! It's the custom Poké Ball! I had it on order. Thank you!", in sentence case, two boxes before "You received five POKé BALLS." and the battle's "Threw a POKé BALL". It now says "the custom POKé BALL". The parcel's caption in his lab keeps a caption's sentence case ("Opened. The custom Poké Ball came in it").

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=3` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
