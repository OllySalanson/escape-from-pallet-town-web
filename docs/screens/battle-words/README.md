# The first fight talks like a game

The captain, playing as a new player on 1 Dec 2026, could not act on words he
did not understand. The first raid's fight with the Pidgey is where a new player
learns to fight and catch. Its lessons came from nobody, and they read like a
manual: "FIGHT shows each move's POWER and type matchup.", "Hurt? ITEM drinks a
POTION. It costs your turn." The move panel showed PHYSICAL, x1 and
SAME-TYPE x1.5, which FireRed never shows.

**The feeling:** Oak is on the radio, cheering you on, and the fight shows
only what FireRed's fight shows.

| Before | After |
|---|---|
| ![before](before-wear-it-down.png) | ![after](after-wear-it-down.png) |
| ![before](before-moves.png) | ![after](after-moves.png) |
| ![before](before-its-weak.png) | ![after](after-its-weak.png) |

## Every line changed

| Where | Before | After |
|---|---|---|
| The catch fight opens | Wear it down with FIGHT, then throw a BALL to keep it. | OAK: Wear it down with FIGHT, then throw a BALL! |
| The catch fight opens | FIGHT shows each move's POWER and type matchup. | (gone: the panel shows it the moment FIGHT is opened) |
| The Pidgey is low | It's weak! Throw a BALL now. Knock it out and it's gone. | OAK: It's weak! Throw a BALL now, before it faints! |
| Hurt in the first raid | Hurt? ITEM drinks a POTION. It costs your turn. | OAK: Hurt? HEAL gives it a POTION! |
| The teaching fight opens | CHARMANDER is stronger. This fight is yours to win. | OAK: Go on, CHARMANDER! Show it what you've got! |
| The teaching fight opens | FIGHT shows each move's POWER and type matchup. | (gone) |
| Move panel, first line | NORMAL · PHYSICAL · POWER 40 · PP 35/35 | NORMAL · POWER 40 · PP 35/35 |
| Move panel, a move of its own type | FIRE · SPECIAL · POWER 40 · PP 25/25 · SAME-TYPE x1.5 | FIRE · POWER 40 · PP 25/25 |
| Move panel, second line | vs PIDGEY: NORMAL DAMAGE x1 | vs PIDGEY: NORMAL DAMAGE |
| Move panel, a resisted move | vs GEODUDE: RESISTED x0.5 | vs GEODUDE: NOT VERY EFFECTIVE |
| Ball list | Standard catch rate. 34% to catch it now. (or 1.5x catch rate.) | 34% chance to catch it. |
| Getting away from a hunter | BLUE lost your trail and holds off for 20s. | BLUE lost your trail for 20s. |
| Getting away from a hunter | Breaking contact cost 40s of raid time. | That cost 40s off the clock. |
| Getting away, with no clock left | Breaking contact cost 80s of raid time, and that was the last of it. | That cost 80s, the last of the clock. |

HEAL is the one press that heals (the wild fight's sixth command), so the lesson
names it, not ITEM beside it.

## How it was made

`tools/playtest/firstRaid.mjs --shots --catch --window=1280x800` from a fresh
save, on a `VITE_EPTW_TEST_MODE=pixels` build of `main` (before) and of this
branch (after). The driver now photographs the fight's lessons and its first
move panel, and reads through BLUE's beat at the rail, which it used to walk
away from. Rolls differ between runs, so the before run's Pidgey missed and
never gave the "Hurt?" line; its words are in the table.
