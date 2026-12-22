# BAG: your pack, hung open over the chest

Olly, 22 Dec 2026: "Yeah, do all your picks on the half finished stuff." This is the second of three kit
room screens; RESCUE (`docs/screens/rescue/`) was the first. Until now it was YOUR THINGS: a tab for the
bag and one for the Pokémon, a card, a table of numbers, a row of pockets, a stash and a steel locker, all
on one screen.

**What you see.** Two things. Your own pack hangs open from the brass rail with what is coming laid out
in it, and under it stands the chest with all you own. The pack is the one on your back: change it and
the bag that hangs there changes.

**What you do.** One press. Press a thing in the chest and it hops over the lip and drops into the pack,
in the very square that was already showing it pale. Press a thing in the pack and it hops back. Drag either
with a mouse, turn one with R, and press a different pack in the chest to put that one on.

| Third raid, before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

One press, a picture every other frame:

![](hop.png)

| Later on, before | After |
| --- | --- |
| ![](before-1280x720-later.png) | ![](after-1280x720-later.png) |

| A lot later: the big pack, and a chest that has filled up | THE CHEST at home, the only place what stays home is shown |
| --- | --- |
| ![](after-1280x720-rich.png) | ![](after-1280x720-chest.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

On a phone everything to press is 44 pixels or more each way.

What went, and where it went to:

- **The list of loot you had room for** (ROOM FOR A FIND). With nobody on your cap and nothing chosen, the
  first find that fits is simply the one kept safe. That is a change to the rule, and the result card names
  what it kept.
- **What never leaves home** - a cable coil, a lens - is only in THE CHEST at home. Beside your pack it was a
  row of things that could not be pressed.
- **YOUR THINGS on B, the rack in the kit room and THE CHEST** were three screens for one job. They are this one.
- A thing taken out of the chest leaves its shape behind until you close the screen, so nothing under your
  finger moves.

## How they were made

`tools/playtest/bag.mjs` against a test-mode build of this branch and of `main`, filmed on GitHub's
machines (`tools/playtest/filmOnline.mjs --before`). It plays the screen as it photographs it - keys and a
mouse on the laptop, a finger alone on both phones - on three saves, and stops the film if a press does not
do what it says.
