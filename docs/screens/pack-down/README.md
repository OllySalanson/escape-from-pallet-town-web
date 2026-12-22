# Your green bag, put down open where you stand

Olly, 22 Dec 2026, of PACK and TEAM on a raid: "your same green bag, open on the grass, your team stood round
it. This is the screen people open most and in the most danger, so it has to be as quick as the list was."
Until that day B and P opened two panels of tiles down the side of the raid.

**What you see.** You have put your bag down and undone it, on whatever you were standing on, and your
Pokémon stand round it. Whoever goes into a fight first is at the front, in a gold ring. The hurt look hurt, and
the clock says it has stopped.

**What you do.** B, ENTER, ENTER: your hand goes to the POTION, it is held up, and the one who needs it is
already looking at it. That is three presses, as it was on the list, and by finger it is three taps. Everybody it
is no use to stands back in the shade. Something you put down lies on the ground in front of the bag, and one
press has it back. B opens it on your things and P on your team, and it is one place either way.

| PACK, before | After |
| --- | --- |
| ![](before-1280x720-pack.png) | ![](after-1280x720-pack.png) |

| A POTION, before | After |
| --- | --- |
| ![](before-1280x720-who-for.png) | ![](after-1280x720-who-for.png) |

| TEAM, before | After |
| --- | --- |
| ![](before-1280x720-team.png) | ![](after-1280x720-team.png) |

| Put down | A first raid |
| --- | --- |
| ![](after-1280x720-on-the-ground.png) | ![](after-1280x720-first-raid.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

On the smallest phone the bubble with the POTION in it stood over whoever was in the middle at the back, and hid
them whole. It stands beside them now (before, and after):

![](bubble-375x667.png)

Everything to press on a phone is 44 pixels or more each way. The rules underneath are the ones there were:
the same squares, the same things that will and will not help, the same clock.

## How they were made

`tools/playtest/packDown.mjs` against a test-mode build, filmed on GitHub's machines
(`tools/playtest/filmOnline.mjs`): `--grass` stands on a lawn, `--alone` is a first raid with a partner and nobody
else, and `--before` photographs a build from before. It plays the screen as it photographs it, with keys on the
laptop and with a finger alone on the phones, and stops the film if a POTION takes more than three presses, or if
the clock or anybody hunting you has moved while the bag was open.
