# The whole prize first, and four small things

A veteran, 22 Dec 2026.

## The payday

SORE LOSER RUFUS is beaten with a pack that has room for ₽1500 of his ₽1600, and hands over the CHAMPION BELT after it.

| | before | after |
| --- | --- | --- |
| the prize | `laptop-before-1.png`: "You got ₽1500 for winning!" | `laptop-after-1.png`: "You got ₽1600 for winning!" |
| what did not fit | `laptop-before-2.png`: "Your pack had room for ₽1500. The other ₽100 is on the ground." | `laptop-after-2.png`: "₽600 is on the ground. No room!" |
| the belt | `laptop-before-3.png`: "You put down ₽500 here to make room for it." | `laptop-after-3.png`: nothing more is put down |

The same money ends up in the pack (₽1000) and on the ground (₽600) both times.

## The small things

| | before | after |
| --- | --- | --- |
| Mission 2's MEOWTH | `laptop-meowth-before.png`: "Wild MEOWTH appeared!" | `laptop-meowth-after.png`: "TEAM PLANET's MEOWTH appeared!" |
| A POTION and a POKé BALL just put down | `laptop-pile-before.png`: ON THE GROUND opens by itself | `laptop-pile-after.png`: it stays shut until SPACE, or until the player comes back to it |
| JOY's bag home, and not yet given back | `laptop-title-before.png`: MISSION 2 | `laptop-title-after.png`: MISSION 1 |

`portrait-` is a tall phone (412 by 915) and `small-` is a small one (375 by 667).

## How they were made

On GitHub's machines (`tools/playtest/filmOnline.mjs`), before and after, in a test-mode build, by
`node tools/playtest/payday.mjs <url>?testmode=pixels <out>`.
