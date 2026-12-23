# LANCE's DRATINI has one enormous move, and then has to get its breath back

The first time LANCE caught you he sent out an EKANS and a HORSEA, and they were the longest fight of the five: eight turns of the same button. Now he sends out one small DRATINI, and it knows the move every dragon of his knows.

| Before | After |
| --- | --- |
| ![CHARMANDER using EMBER on LANCE's EKANS](laptop-before.png) | ![LANCE's DRATINI used HYPER BEAM, and CHARMANDER lit up white by it](laptop-beam.png) |

What now? Another of those would all but finish CHARMANDER. But a HYPER BEAM takes it out of whoever threw it:

| The menu | The answer |
| --- | --- |
| ![CHARMANDER on 10 of 24, with the menu up](laptop-after.png) | ![CHARMANDER's health full again, and the box saying: Foe DRATINI must recharge!](laptop-rest.png) |

The turn after the beam is a free one. You can hit it again, or you can drink a POTION and not be punished for it. BRUNO's answer is no use here: a dragon shrugs off EMBER, BUBBLE and VINE WHIP.

**On a phone**, before on the left, then the menu after the beam, then the breath.

![BULBASAUR using TACKLE on EKANS, BULBASAUR on 11 of 25 after the beam, and DRATINI recharging with BULBASAUR's health full](phone.png)

**On a small phone.**

![SQUIRTLE using TACKLE on EKANS, SQUIRTLE on 12 of 25 after the beam, and DRATINI recharging with SQUIRTLE's health full](small.png)

## By the clock

Twelve fights with each partner, six at level 8 and six at level 10, with a level 2 PIDGEY and four fifths of the partner's health left, as it usually has by then. The middle one of each twelve. "One button" is somebody pressing FIGHT all through; "answers" drinks a POTION in the breath if the partner is hurt, and before the change, when it is badly hurt.

| Partner | How they play | Seconds | Presses | Turns | Fights with a POTION in them |
| --- | --- | --- | --- | --- | --- |
| BULBASAUR | one button | 39 to **16** | 34 to **15** | 8 to **3** | 0 to 0 |
| | answers | 35 to **23** | 32 to **22** | 7 to **5** | 1 to **12** |
| CHARMANDER | one button | 35 to **16** | 31 to **15** | 6 to **3** | 0 to 0 |
| | answers | 27 to **25** | 27 to **23** | 4 to **5** | 3 to **12** |
| SQUIRTLE | one button | 43 to **15** | 37 to **15** | 8 to **3** | 0 to 0 |
| | answers | 45 to **20** | 38 to **20** | 8 to **4** | 8 to **12** |

- All 144 fights were won, before and after. Many more were played out without the pictures, 1,200 with each partner at levels 7 to 9 and 1,200 at 10 to 12, pressing FIGHT all through. These are how many in a hundred were won:

| Partner | Levels 7 to 9 | Levels 10 to 12 |
| --- | --- | --- |
| BULBASAUR | 100 to **98** | 100 to **96** |
| CHARMANDER | 99 to **99** | 99 to **98** |
| SQUIRTLE | 96 to **99** | 92 to **99** |

- In those, one button ends with half of the partner's health left, and a POTION in the breath with four fifths or more. Before, a CHARMANDER or a SQUIRTLE at levels 7 to 9 fainted in four or five fights in ten; now it is one or two in a hundred.
- The longest fight went from 62 seconds to 25.

It is only the first time he catches you. From then on he has EKANS and the rest again, and past 0:00 he always does.

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url>?testmode=pixels <out> --hunter=lance --raids=5 --starter=Charmander --level=8 --team=pidgey:2 --health=0.8 --answers --shoot-turn=2 --shoot-answer "--shoot=used HYPER BEAM|must recharge" [--device=phone|small]

The times are the same command with `--level=8` and `--level=10`, `--rounds=6`, and `--one-button` in place of `--answers`. The dice are seeded, so both builds throw the same ones.
