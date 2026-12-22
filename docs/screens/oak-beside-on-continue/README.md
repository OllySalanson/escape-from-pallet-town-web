# CONTINUE stands Oak beside the player

Close the tab while Oak is walking you somewhere, and CONTINUE used to put you down by yourself on FOSSIL AVENUE, facing away, with nothing said. Oak was where the walk had been going, off the bottom of the screen, or back at his cloud, or nowhere at all. Now he is right beside you, says where you are off to, and walks you there.

| Closed on the first win card | Closed after JOY took her bag |
|---|---|
| ![](first-win-before.png) Before: Oak is 14 steps away, off the screen. | ![](joy-before.png) Before: Oak is nowhere. |
| ![](first-win-after.png) After | ![](joy-after.png) After |

| Closed inside THE BOLTHOLE (he was 29 steps away) | The POLICEMAN already heard: the raid is next, so it opens at the rail |
|---|---|
| ![](house-after.png) | ![](rail-after.png) |

| Upright phone, 412x915, before | After | Small phone, 375x667, before | After |
|---|---|---|---|
| ![](phone-before.png) | ![](phone-after.png) | ![](small-phone-before.png) | ![](small-phone-after.png) |

What he owes is read off the save alone (`src/game/base/comingBack.ts`), so it works on a save from before this change. The saves are a veteran playtester's own, closed at those moments in a real game on 22 Dec 2026. The pictures are from

```
node tools/playtest/comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir> --expect-oak --boxes=1 [--phone=portrait|small]
```

against `VITE_EPTW_TEST_MODE=pixels npx vite build --base=/` builds of `main` at `a6e61c7a5` (before) and this change (after).
