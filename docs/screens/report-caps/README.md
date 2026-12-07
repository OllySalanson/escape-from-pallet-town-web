# A raid's report names its Pokémon as its own cards do

A lost raid's report said "You lost Pidgey, Magikarp and 2 Potions. Squirtle, your partner, came home with you. THE LOCKER held Pikachu." right under cards that say PIDGEY, MAGIKARP, SQUIRTLE and PIKACHU, and beside "Knocked out by EEVEE's TACKLE". Every sentence the report and the defeat line-up write about a Pokémon now names it in the capitals the battle and every box use (`fireRedCaps`): the partner, the locker, what was lost or at risk, gear on a holder ("BULBASAUR's Leftovers"), levels and "Nobody levelled". Things keep the report's sentence case ("2 Potions").

| Before | After |
|---|---|
| ![](before-held.png) | ![](after-held.png) |
| ![](before-report.png) | ![](after-report.png) |

Made with `npx vite-node tools/playtest/clockLossReport.ts <report.json> <unused.json>` (run once with main's `extractionReport.ts` and `defeatSequence.ts`, once with these) and `node tools/playtest/clockLossShots.mjs <url> <report.json> <dir>` against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and this branch (after).
