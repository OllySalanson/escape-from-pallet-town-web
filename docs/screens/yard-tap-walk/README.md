# A tap on a person or thing in the harbour yard walks up to it

The phone hunt, 6 Dec 2026 (firstmate: "same rule everywhere"). THE RAID ARENA's hall, the keepers'
rooms and now the raid all walk up to what they are tapped on, but the yard ignored a tap. A phone
player tapped the GYM GUIDE and nothing happened. Now a tap on a person, a door, a sign, the
bottle, the coin telescope or anything else SPACE answers in the yard walks up beside it, turns to
it and does what SPACE does. Bare ground does nothing (the pad walks), and a key calls the walk off,
as in the hall.

| The yard, a new save at 360x740 | A tap on THE RAID ARENA's door, five tiles up: walked in |
| --- | --- |
| ![](before-tap-360x740.png) | ![](after-tap-the-door-360x740.png) |

The same tap on the GYM GUIDE, eight tiles off, walked round beside him, and he said "Yo! Champ in
the making!".

Made against a `VITE_EPTW_TEST_MODE=pixels` build served by `vite preview`, by a throwaway driver
that starts a new game as `tools/playtest/phoneTour.mjs` does, emulates `DEVICES.narrow` and taps
with `touchTap` from `tools/playtest/phone.mjs`. Before the change the same tap left the player
standing; nothing moved, so that picture is the first one.

## Somebody in the way

A tap on the poster beside the POKéMON CENTER's door, from the red carpet, with OAK setting off home
along the same street. Before, every step taken into him was lost, and the walk stopped where the
steps ran out: one tile short on a laptop, six on a phone. Now it goes round him.

| | Before | After |
| --- | --- | --- |
| 1280x720 | ![](in-the-way-before-1280x720.png) | ![](in-the-way-after-1280x720.png) |
| 412x915 | ![](in-the-way-before-412x915.png) | ![](in-the-way-after-412x915.png) |

Made on GitHub's machine with `tools/playtest/filmOnline.mjs --before` and a throwaway driver that
opens a finished save, lets OAK say his piece, and asks for the walk as he turns to go.
