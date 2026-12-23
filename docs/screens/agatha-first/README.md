# AGATHA's ZUBAT makes your partner see birds, and somebody else can stand in for a turn

The first time AGATHA caught you she sent out a ZUBAT and an EKANS, and it was five or six turns of the same button. Now she sends out one small ZUBAT. It drains a little, and then it uses CONFUSE RAY.

| Before | After |
| --- | --- |
| ![CHARMANDER using SCRATCH on AGATHA's ZUBAT](laptop-before.png) | ![Yellow birds going round CHARMANDER's head, CNF beside its name, and the menu up](laptop-after.png) |

You can keep pressing FIGHT, and half the time CHARMANDER hits itself. Or you can call it back. A Pokémon that comes back out has a clear head:

| PIDGEY stands in | CHARMANDER again |
| --- | --- |
| ![Go! PIDGEY!](laptop-pidgey.png) | ![CHARMANDER landing SCRATCH with a clear head, and AGATHA's shadow jumping up behind ZUBAT](laptop-back.png) |

**On a phone**, before on the left, then the birds, then BULBASAUR back with a clear head.

![BULBASAUR using TACKLE on ZUBAT, BULBASAUR with birds round its head and the menu up, and BULBASAUR using TACKLE with a clear head](phone.png)

**On a small phone.**

![SQUIRTLE using TACKLE on ZUBAT, SQUIRTLE with birds round its head and the menu up, and SQUIRTLE using TACKLE with a clear head](small.png)

## By the clock

Twelve fights with each partner, six at level 8 and six at level 10, with a level 2 PIDGEY and four fifths of the partner's health left, as it usually has by then. The middle one of each twelve. "One button" is somebody pressing FIGHT all through; "calls it back" does the same until the birds, and then sends PIDGEY out for a turn.

| Partner | How they play | Seconds | Presses | Turns | Fights with somebody called back |
| --- | --- | --- | --- | --- | --- |
| BULBASAUR | one button | 31 to **19** | 29 to **18** | 6 to **3** | 0 to 0 |
| | calls it back | 31 to **26** | 29 to **27** | 6 to **5** | 0 to **7** |
| CHARMANDER | one button | 30 to **14** | 29 to **14** | 5 to **2** | 0 to 0 |
| | calls it back | 30 to **14** | 29 to **14** | 5 to **2** | 0 to **3** |
| SQUIRTLE | one button | 31 to **19** | 29 to **18** | 6 to **3** | 0 to 0 |
| | calls it back | 31 to **26** | 29 to **27** | 6 to **5** | 0 to **7** |

- All 144 of those were won, before and after. Many more were played out without the pictures, 1,200 with each partner at levels 7 to 9 and 1,200 at 10 to 12: pressing FIGHT all through won 99 in a hundred with BULBASAUR and with SQUIRTLE at levels 7 to 9, and 99 or 100 with everybody else. Before, it was 100.
- In those, at levels 7 to 9, one button ends with half of BULBASAUR's and SQUIRTLE's health left, and one time in ten the partner faints and PIDGEY has to finish it. Calling it back leaves nearly three quarters of BULBASAUR's and over three fifths of SQUIRTLE's, and it never faints.
- CHARMANDER hits hard enough that ZUBAT is often gone before the ray comes.
- Fights are shorter, and so are the unlucky ones. To be sure of those, 160 more were played for real each way, pressing FIGHT all through, half with BULBASAUR and half with CHARMANDER: the middle one went from 30 seconds to 15, the slowest one in twenty from 37 to 33, and the longest of all from 44 to 40. With CHARMANDER, one fight in the eighty ran two seconds past the old longest, 38 seconds from 36.

It is only the first time she catches you. From then on she has ZUBAT, EKANS and the rest as they were, and past 0:00 she always does.

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url>?testmode=pixels <out> --hunter=agatha --raids=4 --starter=Charmander --level=8 --team=pidgey:2 --health=0.8 --answers --learns --shoot-turn=5 --shoot-answer "--shoot=used CONFUSE RAY|Go! PIDGEY|PIDGEY, come back" [--device=phone|small]

The times are the same command with `--level=8` and `--level=10`, `--rounds=6`, and `--one-button` in place of `--answers --learns`. The dice are seeded, so both builds throw the same ones.
