# Oak's HEAL after a ball that broke open

A new save's first raid, 1280 by 720. The player throws at the first PIDGEY before fighting it, as a ten-year-old does. Each ball breaks open and the PIDGEY's TACKLE lands after it: 18, 15, 12, 9 of 18 HP.

| Before | After |
|---|---|
| ![Three balls thrown, 9 of 18 HP, the menu on FIGHT and nothing said](before.png) | ![Oak says HEAL gives it a POTION](after-oak.png) |
| | ![The menu comes back on HEAL](after.png) |

Oak's "Hurt? HEAL gives it a POTION!" is said once, on the first turn that leaves the Pokémon at half or under. It was only said after a turn of moves, so a turn spent on a ball that broke open said nothing however hurt it left the Pokémon. On the launch rounds (11 Dec 2026) the player who threw first stood at 5 of 18 with nothing said, attacked, and heard the line at 2 of 18: one critical hit from losing the first raid in its catch lesson with three Potions unopened. Now a ball that broke open is a turn that hurt as any other, and the menu comes back on HEAL as it does after a turn of moves.

## How these were made

`EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer` (with `--rebuild` on this change), a new game to the first PIDGEY's fight, then `node docs/screens/heal-after-throw/dice.mjs 0.9`, which makes every roll the game's own scenes ask for 0.9 for the rest of the page's life: every shake fails, every TACKLE lands for 3, and nothing is a critical hit. Phaser's own rolls are left alone. Then three times `act choose BALL`, `act press Space`, reading on with `act press Space`, `act wait 3` and `act shot`. The same steps on main and on this change.
