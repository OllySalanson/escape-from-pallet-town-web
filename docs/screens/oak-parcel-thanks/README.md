# Oak's thanks for his parcel, as FireRed says it

Mission 3 home, Oak takes his parcel at his lab's cloud. FireRed's line there is
"Ah! This is the custom POKé BALL I ordered! Thank you!". The game had it as
"Ah! It’s the custom Poké Ball! I had it on order. Thank you!": twelve words,
the one curly apostrophe any keeper said, and Poké Ball a box before "You
received five POKé BALLS." Now: "Ah! The custom POKé BALL I ordered! Thank
you!" (`src/game/hub/errands.ts`), and `errands.test.ts` holds every line a
keeper says to the straight mark and to POKé BALL.

`before.png` is the branch before this change and `after.png` this change, both
from `node tools/playtest/oaksTour.mjs <test-mode build url> <dir> --mission=3`
against a `VITE_EPTW_TEST_MODE=pixels` build.
