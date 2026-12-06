# A search counts money as a sum

The missions tester (6 Dec 2026): a cache or a bag with money in it brought it
to light one Pokédollar at a time and listed it as a count, **POKÉDOLLARS**,
then **POKÉDOLLARS x2**, up to **POKÉDOLLARS x10**, while the line that hands it
over says **You found ₽10!**. Now the row is one growing sum, **₽5** then
**₽10**, and **₽10 - TAKEN** once it is in the pack, as a ground pile already
says it (`pileName`). `searchRows` in `src/game/world/cacheSearch.ts`. It still
comes to light a Pokédollar at a time; only how the row says it changed.

| Before | After |
|---|---|
| ![](before-coming.png) | ![](after-coming.png) |
| ![](before-found.png) | ![](after-found.png) |

Made with a one-off copy of `tools/playtest/stackedFinds.mjs` that lays a
beaten trainer's bag of a Potion and ₽10 beside the player, as that driver lays
its ledger, and pictures the search 2.6 seconds in and once all of it has come
to light, on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this
change (after).
