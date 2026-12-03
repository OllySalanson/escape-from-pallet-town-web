# A raid lost with Potions in the pack says so

The first-hour critic (3 Dec 2026, finding 3): every wipe of the evening fell with Potions unused. The loss report said "Nothing used" in one place and listed the Potions in another, and never put the two together. Oak's HEAL line in the first fight also came at the first scratch (15 of 18 HP), two seconds before "Throw a BALL now", and was forgotten by the time it mattered.

- **What beat you?** now ends with the HP medicine the raid never drank: "Knocked out by PIDGEOTTO's QUICK ATTACK. 3 POTIONS never used." It is said only when no medicine was drunk, and only for medicine that heals HP (`unusedMedicineLine` in `src/game/run/extractionReport.ts`).
- **The first fight's HEAL line** waits until the Pokémon is at half its HP or under (`ITEM_LESSON_SHARE` in `src/game/pokemon/battle/battleFlow.ts`). It is still owed to the whole first raid, so a fight that never gets that low leaves it for the next.

| | before (left) and after (right) |
|---|---|
| Phone 412x915 | ![](phone-before-after.png) |
| Desktop 1280x800 | ![](desktop-before-after.png) |

These were made against test-mode pixel builds of `main` and of the branch. A driver deploys a second raid with `deploy.mjs` (3 Potions packed), starts a fight with a level 30 Pidgeotto, and presses FIGHT until the raid is lost. It then opens the account. The two runs went differently: Gust before, Quick Attack after. Only the last sentence is this change.
