# BRUNO's SANDSHREW curls into a ball

The first time BRUNO caught you he sent out a MANKEY and a POLIWAG, and both fell to whatever you pressed first. Now he sends out one SANDSHREW, and it starts by curling up. TACKLE and SCRATCH do less. Then it curls up tighter, and they do less again.

| Before | After |
| --- | --- |
| ![CHARMANDER using SCRATCH on BRUNO's MANKEY](laptop-before.png) | ![BRUNO's SANDSHREW used DEFENSE CURL](laptop-curl.png) |

What now? You can keep going, and it still falls. Or you can look at what else your partner knows. A ball keeps claws out. It does nothing about fire:

| The menu | The answer |
| --- | --- |
| ![SCRATCH, GROWL and EMBER to choose from, with SANDSHREW curled up](laptop-after.png) | ![EMBER bursting on SANDSHREW](laptop-ember.png) |

It is the same for all three: EMBER, BUBBLE, and LEECH SEED or VINE WHIP go straight through.

**On a phone**, before on the left, then the menu, then VINE WHIP.

![BULBASAUR using TACKLE on MANKEY, its four moves with SANDSHREW curled up, and VINE WHIP landing](phone.png)

**On a small phone.**

![SQUIRTLE using TACKLE on MANKEY, its three moves with SANDSHREW curled up, and BUBBLE landing](small.png)

## By the clock

Twelve fights with each partner, six at level 8 and six at level 10, with a level 2 PIDGEY and four fifths of the partner's health left, as it usually has by then. The middle one of each twelve. "One button" is somebody pressing FIGHT all through; "tries another" does the same until SANDSHREW curls up, and then looks for another move.

| Partner | How they play | Seconds | Presses | Turns | Different moves used |
| --- | --- | --- | --- | --- | --- |
| BULBASAUR | one button | 27 to **24** | 26 to **20** | 5 to **5** | 1.0 to 1.0 |
| | tries another | 27 to **24** | 26 to **21** | 5 to **4** | 1.0 to **2.5** |
| CHARMANDER | one button | 26 to **20** | 26 to **18** | 5 to **4** | 1.0 to 1.0 |
| | tries another | 26 to **13** | 26 to **14** | 5 to **2** | 1.2 to **2.0** |
| SQUIRTLE | one button | 26 to **24** | 26 to **20** | 5 to **5** | 1.0 to 1.0 |
| | tries another | 26 to **14** | 26 to **15** | 5 to **2** | 1.1 to **2.0** |

- All 144 fights were won, before and after. Over 240 more with each partner at levels 7 to 9, played out without the pictures, pressing FIGHT all through won every one.
- The longest fight went down, from 37 seconds to 32.
- SANDSHREW comes at two fifths of your partner's level. At the level BRUNO's MANKEY had, a BULBASAUR on its own lost to it more often than not.

It is only the first time he catches you. From then on he has MANKEY and the rest again, and past 0:00 he always does.

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url>?testmode=pixels <out> --hunter=bruno --raids=3 --starter=Charmander --level=8 --team=pidgey:2 --health=0.8 --answers --learns --shoot-turn=2 --shoot-answer "--shoot=used DEFENSE CURL|used EMBER" [--device=phone|small]

The times are the same command with `--level=8` and `--level=10`, `--rounds=6`, and `--one-button` in place of `--answers --learns`. The dice are seeded, so both builds throw the same ones.
