# LORELEI's first fight has something in it to decide

The first time LORELEI caught you she sent out SHELLDER, which pulls into its shell, and a SLOWPOKE behind it. Nothing they did changed what you would press next, so it was most of a minute of the same button. Now she sends out one JYNX, and JYNX starts by kissing your partner to sleep.

| Before | After |
| --- | --- |
| ![CHARMANDER using SCRATCH on LORELEI's SHELLDER, again](laptop-before.png) | ![LORELEI's JYNX on the ice, CHARMANDER asleep with SLP beside its name, and the menu up](laptop-after.png) |

What now? You can wait for it to wake, and JYNX's LICK takes a little more off it every turn, which is what a POTION is for. Or you can send out your PIDGEY, who is only level 2. But LICK is a Ghost's move:

![PIDGEY out in front of JYNX with all of its health, and the box saying: It doesn't affect your PIDGEY...](laptop-pidgey.png)

**On a phone**, SHELLDER on the left and the kiss on the right, and then the answer.

![BULBASAUR using TACKLE on SHELLDER, and BULBASAUR asleep in front of JYNX](phone.png)

![JYNX uses LOVELY KISS, PIDGEY is chosen out of the team, and LICK does nothing to it](phone-answer.png)

**On a small phone.**

![SQUIRTLE using TACKLE on SHELLDER, and SQUIRTLE asleep in front of JYNX](small.png)

## By the clock

Twelve fights with each partner, six at level 6 and six at level 9, with a level 2 PIDGEY and two thirds of the partner's health left, as it usually has by then. The middle one of each twelve. "One button" is somebody pressing FIGHT all through; "answers" sends out PIDGEY when their partner is asleep, and drinks a POTION when somebody is badly hurt.

| Partner | How they play | Seconds | Presses | Turns | Different things used |
| --- | --- | --- | --- | --- | --- |
| BULBASAUR | one button | 42 to **31** | 36 to **27** | 9 to **6** | 1.0 to 1.0 |
| | answers | 45 to **33** | 39 to **28** | 10 to **6** | 1.8 to **1.9** |
| CHARMANDER | one button | 36 to **23** | 32 to **22** | 7 to **4** | 1.1 to 1.2 |
| | answers | 39 to **26** | 35 to **25** | 8 to **4** | 1.8 to **2.6** |
| SQUIRTLE | one button | 41 to **31** | 35 to **27** | 9 to **6** | 1.0 to 1.0 |
| | answers | 42 to **33** | 37 to **28** | 9 to **6** | 1.7 to **1.9** |

- All 144 fights were won, before and after. Over 1,400 more with each partner, played out without the pictures, pressing FIGHT all through won every one.
- LOVELY KISS landed in 64 of the 72 fights with JYNX. FireRed has it miss one time in four, and then the fight is over in two to four turns.
- PIDGEY beat JYNX every time it was sent out, and never lost a point of health. Before, the same player drank a POTION in 27 fights of 36; now, in none.
- The longest went up: 62 seconds, a SQUIRTLE whose player kept pressing FIGHT while it slept.

And in the raid she comes on, played from the landing to the way out by somebody who reads every line (60 fights before, 46 after): BULBASAUR's fight went from 60 seconds to **38**, CHARMANDER's from 52 to **36**, and SQUIRTLE's from 59 to **41**. Nobody has lost to her, before or after. A partner can walk away asleep or paralysed, as in FireRed, until it is home: of 52 of those raids two were lost, one to a PSYDUCK before she came and one to a RATTATA after, by a BULBASAUR with 9 health left and two POTIONS not used. Before, none of 66 was.

It is only the first time she catches you, on the third raid or after. From then on she has SHELLDER and the rest again, and past 0:00 she always does.

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url>?testmode=pixels <out> --hunter=lorelei --raids=2 --starter=Charmander --level=8 --team=pidgey:2 --health=0.65 --answers --shoot-turn=2 --shoot-answer "--shoot=used LOVELY KISS|affect your PIDGEY" [--device=phone|small]

The times are the same command with `--level=6` and `--level=9`, `--rounds=6`, and `--one-button` in place of `--answers`. The dice are seeded, so both builds throw the same ones. The pictures were pressed with keys, which is why a phone says SPACE and ESC in them; under a thumb it says neither.
