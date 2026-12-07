# A find says POKé BALL as the battle does

A raid's finds are said in capitals: "You found a GREAT BALL!". A plain `toUpperCase` made a Poké Ball "POKÉ BALL", a capital É, while the first raid's catch a few boxes later says FireRed's "Threw a POKé BALL at PIDGEY!". The battle screen already kept the accent small (`battleCaps`); that rule is `ui/fireRedCaps.ts` now, and the finds use it too.

| Before | After |
|---|---|
| ![](before-one.png) | ![](after-one.png) |
| ![](before-two.png) | ![](after-two.png) |

The pictures were taken with `node tools/playtest/raid.mjs <url> --stepped --pixels --window=pixel --seed=7 --missions=14 --raids=15 --skip-contract --grab=poke-ball --said --shot-dialogs --shot=<dir>/raid.png` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The DOM menus that capitalise POKÉ on purpose (`ui/titleMenu.ts`) are not touched.
