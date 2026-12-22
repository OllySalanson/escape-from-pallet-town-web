# RESCUE: the friend on your cap

Olly, 22 Dec 2026: "How should a player choose who is kept safe? Yeah, do it on the cap." Until now it was
a steel LOCKER of numbered squares at the end of a screen called YOUR THINGS, and he had said what was
wrong with it on 3 Dec: "I don't like putting Pikachu in a locker, that doesn't feel good."

**What you see.** You stand facing out in the kit room, with everybody who is coming round you and the vale
through the arch behind. One of them is up on your cap. You always get home, so they do too, and the little
house over them says so: the same house, and the same friend on the same cap, that you see as you jump.

**What you do.** One press. Press a friend and they hop up, and whoever was up there hops down. Press the one
on your cap and they hop down, and the Potions in your bag are what is kept safe in their place. Press one
that is too big and they try: you sag, and they slide off.

| The end of the kit room, before | After: a looking glass, with your friend on your cap in it |
| --- | --- |
| ![](before-1280x720-station.png) | ![](after-1280x720-station.png) |

| What it opened, before | After |
| --- | --- |
| ![](before-1280x720-opened.png) | ![](after-1280x720-opened.png) |

One press, a picture every other frame:

![](hop.png)

| Later on, with six coming | Too big: you sag, and they slide off |
| --- | --- |
| ![](after-1280x720-six.png) | ![](after-1280x720-too-big.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

Everything to press on a phone is 44 pixels or more each way. The rule underneath is the one there was:
the same squares, the same friend kept if you pick nobody, and the same sizes that will not fit.

## How they were made

`tools/playtest/rescue.mjs` against a test-mode build of this branch and of `main`, filmed on GitHub's
machines (`tools/playtest/filmOnline.mjs --before`). It plays the screen as it photographs it, with keys on
the laptop and with a finger alone on both phones, and stops the film if a press does not do what it says.
