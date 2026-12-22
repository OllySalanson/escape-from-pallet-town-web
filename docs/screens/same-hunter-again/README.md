# The same hunter again

A veteran player, 22 Dec 2026. GIOVANNI caught them, his MEOWTH at level 13. It beat their CHARMANDER and they paid 40
seconds to flee. He caught them again a minute later: the same MEOWTH, level 6, full health, one Pokémon fewer, and the
same two lines. "Oh, it's just a dial."

A hunter's team was matched to whoever could still fight, every time he caught you. Now that is for the first time only.
Got away from and met again in the same raid, he has the team he showed you, as hurt as you left it, and one other line.

The first catch, his MEOWTH at 15 against a level 14 BULBASAUR:

![](laptop-first-catch.png)

Hurt, got away from, and met again with only a level 3 PIDGEY standing:

| | On `main` | On this branch |
| --- | --- | --- |
| A laptop, 1280x720 | ![](laptop-second-before.png) | ![](laptop-second-after.png) |
| An upright window, 412x915 | ![](portrait-second-before.png) | ![](portrait-second-after.png) |

What he says the second time:

![](laptop-second-line.png)

`node tools/playtest/hardHunter.mjs <build url>?testmode=pixels <out dir> --insertion=greystone-vale --level=14
--team=pidgey:3 --seed=1 --again` plays it and checks it: the same Pokémon, the same level, the same health, the same
team, another line.
