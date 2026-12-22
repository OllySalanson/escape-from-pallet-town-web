# Four moves and a fifth

A POKéMON that knows four moves is ready for a fifth, and has to forget one for it. Until 22 Dec 2026 it was asked on a
page of rows: who, the size of a stamp, in the corner of a list of what each move does.

**What you see.** PIKACHU, in a pool of light on the very ground the fight is on, with the fight still there round it.
The four moves it knows float round its head, each with a small picture of its own, and the new one is over it with gold
behind it. Look at any of them, and PIKACHU does it there and then.

**What you do.** Look at an old one and press, and the two change places. Press again, and it shakes: 1, 2, and... poof.
Look at any other, or press ESC, and they change back. A mouse drags the new one on to the old one. On a phone a tap
looks, and only the big button forgets.

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

![PIKACHU shows two of them, changes one, and forgets it](poof.gif)

| About to forget, before | After |
| --- | --- |
| ![](before-1280x720-asks.png) | ![](after-1280x720-asks.png) |

| 412x915, as it asks, before | After | 375x667, about to forget, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

| A disc read on a raid, before | After |
| --- | --- |
| ![](before-1280x720-disc.png) | ![](after-1280x720-disc.png) |

Everything to press on a phone is 44 pixels or more each way. Somebody still hurrying past the last lines of the fight
on ENTER answers nothing: PIKACHU shows the new one again, and the four hop in turn, as if to ask which of them it is.

Every move in the game has its picture, all 196 of them, put together from the pieces it is thrown as in a fight. The
harder it hits, the more there is in its bubble: one flame for EMBER, a blaze for FLAMETHROWER.

![Every move's picture](every-move.png)

## How they were made

`tools/playtest/learnAMove.mjs` against a test-mode build, filmed on GitHub's machines with
`tools/playtest/filmOnline.mjs`: `--window=1280x720`, `--device=portrait` and `--device=small`, `--machine` for the disc
and `--moves` for the film, which holds the page's clock and moves it on 40ms to a picture. `--before` photographs the
page that stood there on `main`.
