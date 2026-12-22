# A raid still on can be given up from the title

A raid survives the tab it is played in, so a player who came back with no wish to finish one had only one way on: play it to the end. Now the title says a raid is still on, and GIVE UP RAID stands beside NEW GAME. It asks once, starting on the answer that keeps the raid, and it costs exactly what losing costs, because it is a lost raid.

| Before: CONTINUE does not say a raid is on, and there is no way out of it | After |
|---|---|
| ![](title-before.png) | ![](title-after.png) |

| It asks once, starting on KEEP MY RAID | And the raid is lost, on the card every lost raid opens on |
|---|---|
| ![](question.png) | ![](card.png) |

| Upright phone, 412x915, before | After | The question | The card |
|---|---|---|---|
| ![](phone-title-before.png) | ![](phone-title-after.png) | ![](phone-question.png) | ![](phone-card.png) |

| Small phone, 375x667, before | After | The question | The card |
|---|---|---|---|
| ![](small-phone-title-before.png) | ![](small-phone-title-after.png) | ![](small-phone-question.png) | ![](small-phone-card.png) |

The menu is `src/game/ui/titleMenu.ts`; the loss is `WorldScene.resolveExpiredRun`, the one a raid out of time takes, held to costing the same by `src/game/scenes/raidResume.test.ts`. The pictures are from

```
node tools/playtest/comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir> --give-up [--phone=portrait|small]
```

against `VITE_EPTW_TEST_MODE=pixels npx vite build --base=/` builds of `main` (before: it photographs the title and stops there, because there is no such choice) and this change (after).
