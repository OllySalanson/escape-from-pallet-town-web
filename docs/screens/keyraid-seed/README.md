# keyRaid.mjs lands on mission 2 again

`tools/playtest/keyRaid.mjs` plays mission 2, THE BOLTHOLE KEY, from a save with mission 1 home. That save owned only its partner. Since `owesTheFirstCatch` (`src/game/world/firstCatch.ts`), every raid of a save like that teaches the first catch. So mission 2 landed on Oak's PIDGEY lesson, the compass pointed at the PIDGEY, and two of the driver's checks failed on every build: "Oak's word on landing names the TOLL KEEPER and THE CROSSING" and "the compass goes to the key". The game was right; the seed had gone stale.

`deploy()` now takes `owned` (`--owned=dexId,..` for a driver's arguments): kinds already in the Pokédex. `keyRaid.mjs` passes `owned: [16]`, the PIDGEY that mission 1 catches as a newcomer plays it. Its team and pack are unchanged, so the MEOWTH fight and the hoard's pickups are the same as before.

| Before: the PIDGEY lesson | After: Oak's word, the compass on the key |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `01-landed.png` from `node tools/playtest/keyRaid.mjs <url> <dir>` on the same `VITE_EPTW_TEST_MODE=pixels` build, without and with this change. With it, the driver passes all 13 of its checks and exits 0.
