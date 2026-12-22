# FULL REPORT is your bag, tipped out

Olly, 22 Dec 2026: "FULL REPORT when you get out: tip the bag out on the floor of THE RAID ARENA, and whoever you
caught steps forward." Until that day it was a page of lists: BROUGHT HOME, FIELD EXPERIENCE, FOUND, and beside them
AT STAKE and AT RISK, about things that had not been lost.

**What you see.** The gate you came out of, and your own bag upside down in front of it. It lands, and everything you
found tumbles out over the stones. Your team stands by the gate, with a new level called over whoever got one.
Whoever you caught hops out last, past all of it, into the light. Then what somebody asked you for is stamped.

**What you do.** ENTER, or the big button, goes on. Point at anything first if you like, and the foot says what it is.

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| Coming out of the bag | Pointing at a thing |
| --- | --- |
| ![](after-1280x720-tumbling.png) | ![](after-1280x720-a-thing.png) |

| A first raid, before | After |
| --- | --- |
| ![](before-1280x720-first.png) | ![](after-1280x720-first.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

Everything to press on a phone is 44 pixels or more each way. A raid you lose is still told in words, as it was.

## How they were made

`tools/playtest/tippedOut.mjs` against a test-mode build, filmed on GitHub's machines with
`tools/playtest/filmOnline.mjs <driver> <out dir> --before`. The driver opens the result on two raids made up for it, a
first raid home and a good one with a full team: `--at=first,good --sizes=1280x720,portrait,small`, and `--moves` for the
bag landing a step at a time. The same driver with `before` photographs the page that stood there on `main`.
