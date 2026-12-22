# A foe never wastes your time

A new phone player, 22 Dec 2026, met HIKER PELL on a road in GREYSTONE PEAKS.
His DIGLETT threw SAND ATTACK until BULBASAUR's accuracy would go no lower, and
then went on throwing it. Five minutes, about 250 taps, no way to leave: "this is
where I would have put the phone down."

| Before | After |
|---|---|
| ![DIGLETT throws sand in eyes that are already full of it: BULBASAUR's accuracy won't go lower](before.png) | ![DIGLETT gets on with it: SCRATCH lands](after.png) |

On two phones, 412 by 915 and 375 by 667, before and after of each. The bigger words
came with another change the same day:

![The same two moments on two phones](phones.png)

Every foe used to pick any move it knew, whether or not it could still do
anything. Now, in every fight, wild, roadside, hunter or gym:

- **it never picks a move that can do nothing**: sand in eyes already full,
  poison for somebody already poisoned, a move your type does not feel;
- **it never uses the same makes-you-worse move twice running**: one GROWL, one
  LEER, one SAND ATTACK at a time;
- **not growling twice never buys it an extra hit**. A foe with one GROWL and one
  SCRATCH scratches as often as it did. Only a turn that would have done nothing
  becomes a turn that does something.

A Pokémon that knows nothing better still takes its turn, and a MAGIKARP still
splashes. WITHDRAW may be used again: it makes the foe better, and the vale's
first fights were measured with it (`../hunter-fight-drag/`).

## What it did to the fights

A hundred of each played out by computer, before and after
(`npx vite-node tools/trainers/wastedTurns.mts`). The player throws its best hit,
plants LEECH SEED when that is worth a turn, and drinks its Potions.

| Fights | Won | Turns, most | Foe's turns wasted |
|---|---|---|---|
| Wild, in the grass | 63% → 64% | 35 → 30 | 20% → 4% |
| Roadside, first job | 86% → 88% | 36 → 21 | 11% → 0 |
| Roadside, after that | 87% → 88% | 49 → 44 | 15% → 0 |
| Rivals | 90% → 90% | 31 → 32 | 10% → 0 |
| Rivals, time run out | 49% → 46% | 33 → 32 | 10% → 0 |
| GIOVANNI | 64% → 65% | 17 → 17 | 8% → 0 |
| MISTY, KOGA and their trainers | 82% → 81% | 33 → 28 | 10% → 0 |
| THE BATTLE ARENA's black belts | 37% → 35% | 23 → 24 | 4% → 0 |

The wild 4% is Pokémon that know nothing else: a MACHOP with only LEER, an EKANS
with only LEER.

## Smarter, never harder

A foe that never wastes a turn is a better foe. The table above hides that,
because its player plants LEECH SEED, and a newcomer throws TACKLE. HIKER PELL's
GEODUDE used to spend turn after turn curling up when it could curl no tighter;
once it stopped, a level 8 BULBASAUR with only TACKLE went from beating him 51
times in 100 to 7.

So levels came down until nobody is worse off. Three hundred fights each, a lone
level 8 starter that only ever throws its first move, three Potions in the pack
(BULBASAUR / CHARMANDER / SQUIRTLE):

| Team, and who brings it | Before | Same team, smarter foe | Now | What changed |
|---|---|---|---|---|
| **HIKER PELL**, FINN, DUNN, RUDGE, DRAY, BRANN | 51 / 71 / 81 | 7 / 23 / 23 | **80 / 72 / 85** | GEODUDE 6 to 4 |
| SCOUT TAM, OONA, INES, TAM, ASH, RUE | 88 / 88 / 92 | 74 / 86 / 83 | **100 / 99 / 100** | PIDGEY 5 to 4 |
| ORCHARDIST BEA, CRAKE, PIP, ROWAN | 84 / 90 / 94 | 77 / 94 / 95 | **86 / 92 / 96** | CATERPIE 7 to 6 |
| DROVER HALE, HUGH, BO | 82 / 94 / 93 | 81 / 92 / 88 | **94 / 94 / 94** | RATTATA 6 to 5 |
| COLLIER BRAM, OSK | 77 / 100 / 92 | 81 / 100 / 90 | **83 / 100 / 94** | DIGLETT 5 to 4 |
| NETTER BRYN, FEN, WYN | 100 / 91 / 100 | 100 / 93 / 100 | as it was | |

A rival who comes late no longer comes closer than two levels under a party whose
best is level 8 or lower: BLUE's EEVEE at a level under took a lone level 5 BULBASAUR
from 88 wins in 100 to 71. TEAM PLANET's stand-off is as it was, won every time.

On a first job, where a lone level 5 starter meets softer teams, CATERPIE, RATTATA
and DIGLETT each come down one as well, and every starter wins 98 times in 100 or
more. `firstJobTrainers.test.ts` now plays this newcomer against every team.

The reeves' PSYDUCK (DAMKEEPER VOLT) is a level down too: 53 / 89 / 81 before, 96 /
98 / 98 now. Trainers underground used to stand two levels higher a floor; the first
floor is one now, so the caves start a level kinder and still climb.

### In the grass

A PARAS used to throw STUN SPORE at somebody already numb, and a GASTLY to put a
sleeper to sleep. Where a Pokémon got harder it stands a level or two lower. Every
wild place outside the gyms' ground, a lone level 8 starter playing its best
(BULBASAUR / CHARMANDER / SQUIRTLE):

| Place | Before | Now | Who came down |
|---|---|---|---|
| THE OLD BLOOM and the gardens | 79 / 100 / 53 | 82 / 100 / 57 | PARAS, TANGELA, EXEGGCUTE |
| THE BUNKER | 86 / 89 / 53 | 86 / 90 / 58 | GRIMER, KOFFING |
| THE HOARD and THE CRATER | 64 / 53 / 77 | 71 / 53 / 87 | PONYTA, SPEAROW |
| THE CAIRN, by night | 82 / 83 / 64 | 85 / 87 / 75 | SPEAROW and RATTATA, MANKEY |
| THE WHALERS' CHANNEL | 91 / 68 / 78 | 91 / 75 / 85 | PSYDUCK, SLOWPOKE, JYNX |
| The woods, by night | 100 / 100 / 49 | 100 / 100 / 54 | ODDISH, PIDGEY |
| TURBINE ROW and THE COMPANY SHOPS | 93 / 95 / 59 | 94 / 94 / 57 | VOLTORB |
| THE CHURCHYARD | 88 / 77 / 59 | 90 / 76 / 78 | GASTLY, CUBONE |

The rest did not move. With only its first move the same starters do as well or
better in every one of them.

Still a little harder, and left: two of MISTY's own trainers, HIKER RUDD five floors
down, and the black belts.

The pictures: `tools/playtest/fightLength.mjs --trainers='HIKER PELL'` with
`--shoot="accuracy won't go lower"` before, and `--shoot="DIGLETT used SCRATCH"` after.
