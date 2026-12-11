# SPACE jumps in from the raid card

On the second raid the rail opens its card. ENTER went in two presses: the first put the gold ring on JUMP IN, the second jumped. SPACE did not. On a laptop it winked the ring and let go of it. On a phone held upright the card opens on MORE, and SPACE turned it to LESS and back. Either way SPACE, SPACE, SPACE never went (Sam and Tilly, the launch playtest, 11 Dec 2026).

Now SPACE is ENTER on the card. The first press puts the gold ring on JUMP IN with two winks, and it stays there. The next press jumps. A mash stops on the ring: a press within 300ms of the last one winks it again and waits, so SPACE mashed through Oak's words at the rail never spends a raid. Once Tab has taken the highlight to MORE, JOB or SKY, SPACE works that control as before.

## Pictures

Each is a fresh save played from the title at real speed by `tools/playtest/firstRaid.mjs --catch --home --again --live --shots` on a plain build (no test mode): the first raid, home, Oak's tour, back up to the rail, through Oak's words, and SPACE on the card. Before is `main` at 2afedc56b. After is this branch.

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720, after one SPACE | ![](desktop-before.png) | ![](desktop-after.png) |
| Phone held upright, 412x915, the card as it opens | ![](phone-open-before.png) | ![](phone-open-after.png) |
| Phone held upright, after one SPACE | ![](phone-before.png) | ![](phone-after.png) |

What the runs did on the card:

| | Laptop | Phone |
| --- | --- | --- |
| Before | 118 SPACEs, never jumped | 118 SPACEs, MORE and LESS in turn, never jumped |
| After | jumped on the 2nd SPACE | jumped on the 2nd SPACE |

Each after picture is taken 600ms after the press, once the ring's wink (0.48s) is over, so it shows where the ring rests.

## By finger, and a mash

`phone-thumb-mash.png` is a phone held upright (412x915 at 2.625x, a test-mode build of this branch), by `tools/playtest/rimCard.mjs --device=portrait --thumb`: six taps of the touch pad's OK, 120ms apart, from LAND. The ring stopped on JUMP IN and the card stayed. One more tap after a rest jumped in. The same driver on a laptop (`--window=1280x720`) did the same with SPACE.

![](phone-thumb-mash.png)
