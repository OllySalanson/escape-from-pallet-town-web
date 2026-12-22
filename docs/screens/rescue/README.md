# RESCUE: the friend on your cap

Olly, 22 Dec 2026: "How should a player choose who is kept safe? Yeah, do it on the cap." Until that day it
was a steel LOCKER of numbered squares at the end of a screen called YOUR THINGS, and he had said what was
wrong with it on 3 Dec: "I don't like putting Pikachu in a locker, that doesn't feel good."

**What you see.** You, in the kit room of THE RAID ARENA, with everybody who is coming round you and the vale
through the arch behind. One of them is up on your cap. You always get home, so they do too, and the little
house by them says so. It is the same house, and the same friend on the same cap, that you see as you jump.

**What you do.** One press. Choose a friend and HOP UP: they hop up, and whoever was up there hops down. HOP
DOWN, and the Potions in your bag are kept safe in their place. With nobody up there, whoever would go up is
there already, pale. Somebody too big tries it, sits on you as heavily as they are, and slides off. A mouse can
carry them up too.

| The end of the kit room, before | After: a looking glass, with your friend on your cap in it |
| --- | --- |
| ![](before-1280x720-station.png) | ![](after-1280x720-station.png) |

| What it opened, before | After |
| --- | --- |
| ![](before-1280x720-opened.png) | ![](after-1280x720-opened.png) |

One press, and they change places:

![](hop.png)

| Later on, with six coming | Too big |
| --- | --- |
| ![](after-1280x720-six.png) | ![](after-1280x720-too-big.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

BAG, TEAM and RESCUE are one room. The X, the boards and the big button stay where they are from one to the
next, on a laptop and on a phone held up. A phone on its side has less height than RESCUE needs, so there it
is drawn a step smaller, with the X and the big button still under the same thumb.

![](three-rooms-375x667.png)

Everything to press on a phone is 44 pixels or more each way. The rule underneath is the one there was:
the same squares, the same friend kept if you pick nobody, and the same sizes that will not fit.

## How they were made

`tools/playtest/rescue.mjs` against a test-mode build, filmed on GitHub's machines
(`tools/playtest/filmOnline.mjs`). It plays the screen as it photographs it, with keys and a mouse on the
laptop and with a finger alone on the phones, on four saves. It goes round BAG and TEAM and back, and stops the
film if a press does not do what it says or if anything in the frame of the three has moved. `--hop` steps the
hop.
