# A fainted partner is walked to JOY, however you come back

Close the tab with your partner fainted, and CONTINUE used to put you down alone on FOSSIL AVENUE with nobody at your heel and nothing said. The rail then offered you the jump without them. Oak only ever walked you to JOY straight home from the raid. Now he does it whenever your partner is down.

| Before: CONTINUE with CHARMANDER fainted | After |
|---|---|
| ![](before.png) | ![](after.png) |

| Her Center still under the cloud: she heals them at its edge | Out of her door again: Oak waited, and walks you on |
|---|---|
| ![](cloud-edge-after.png) | ![](waits-outside-after.png) |

| Upright phone, 412x915, before | After | Small phone, 375x667, before | After |
|---|---|---|---|
| ![](phone-before.png) | ![](phone-after.png) | ![](small-phone-before.png) | ![](small-phone-after.png) |

Whether he owes it is read off the save (`src/game/base/faintedPartner.ts`). The saves are the veteran playtester's of 22 Dec 2026 with the partner's HP set to nothing. The pictures are from

```
node tools/playtest/comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir> --answer=yes --walk-out [--arrive=raid] [--phone=portrait|small]
```

against `VITE_EPTW_TEST_MODE=pixels npx vite build --base=/` builds of `main` at `a6e61c7a5` (before) and this change (after).
