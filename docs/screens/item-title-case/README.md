# Item names in Title Case

The game's own items were named in sentence case: Raid pack, Cable coil, Medicine bag. FireRed's items sat beside them in Title Case: Super Potion, Thunder Stone. So one report sentence read "2 Mooring ropes, 2 Super Potions, a Radio valve, a Thunder Stone". The pack, YOUR THINGS and the shops mixed the two styles on one grid.

All 39 of the game's own names are now Title Case (Raid Pack, Cable Coil, Medicine Bag, Shiny Charizard Jacket). `items.test.ts` fails any new name that isn't. Only the names changed: ids and saves are untouched.

- `before-escaped.png`, `after-escaped.png`: the result screen after a raid that got out, at 1280x800.
- `after-lost.png`: the same raid, lost: "the Raid Pack with it", and Oak's starter kit is "a Raid Pack".

Made with `node tools/playtest/resultShots.mjs <url> <dir> --window=1280x800` against `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of this branch. The before pictures used `main`'s copy of the driver, because the driver writes the report's labels itself.
