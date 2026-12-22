# A foe never wastes your time

A new phone player, 22 Dec 2026, met HIKER PELL on a road in GREYSTONE PEAKS.
His DIGLETT threw SAND ATTACK until BULBASAUR's accuracy would go no lower, and
then went on throwing it. Five minutes, about 250 taps, no way to leave: "this is
where I would have put the phone down."

Every foe used to pick any move it knew, whether or not it could still do
anything. Now, in every fight, wild, roadside, hunter or gym:

- **it never picks a move that can do nothing**: sand in eyes already full,
  poison for somebody already poisoned, a move your type does not feel;
- **it never uses the same makes-you-worse move twice running**: one GROWL, one
  LEER, one SAND ATTACK at a time;
- **it hits as often as it did**. A foe that may not growl twice is not handed an
  extra hit for it, so the first fights are as winnable as they were.

A Pokémon that knows nothing better still takes its turn, and a MAGIKARP still
splashes. WITHDRAW may be used again: it makes the foe better, and the vale's
first fights were measured with it (`../hunter-fight-drag/`).

## What it did to the fights

A hundred of each played out by computer, before and after
(`npx vite-node tools/trainers/wastedTurns.mts`). The player only throws its best
hit and drinks its Potions, so a person does better than this.

| Fights | Won | Turns, most | Foe's turns wasted |
|---|---|---|---|
| Wild, in the grass | 63% → 60% | 35 → 30 | 20% → 4% |
| Roadside, first job | 86% → 85% | 36 → 30 | 11% → 0 |
| Roadside, after that | 87% → 85% | 49 → 36 | 15% → 0 |
| Rivals | 90% → 90% | 31 → 32 | 10% → 0 |
| Rivals, time run out | 49% → 46% | 33 → 32 | 10% → 0 |
| GIOVANNI | 64% → 65% | 17 → 17 | 8% → 0 |
| MISTY, KOGA and their trainers | 82% → 81% | 33 → 28 | 10% → 0 |
| THE BATTLE ARENA's black belts | 37% → 35% | 23 → 24 | 4% → 0 |

The wild 4% is Pokémon that know nothing else: a MACHOP with only LEER, an EKANS
with only LEER.

A few got harder, because throwing powder at somebody already poisoned was half of
what they did. A lone level 8 SQUIRTLE beats a PARAS in THE OLD BLOOM one time in
ten, from two in three, and a GASTLY in THE CHURCHYARD one in five, from two in
five. Four roadside trainers on maps that are put away went the same way. Their
levels are left for the balance stage; the tests' floors say what they are now.

