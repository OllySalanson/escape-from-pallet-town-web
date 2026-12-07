# The result's chest comes down from behind the mission's ribbon

A raid that got out opens its result on a short stage: the deed lands
(PIDGEY CAUGHT!, and a mission home under it as its red ribbon), then the pack
and the team come on, and THE CHEST drops from above into its place in the
line-up. It dropped from 90 pixels up, drawn in front of everything above it,
so for the first frames of its fall it lay right across the ribbon's words:
JO[chest]DICINE BAG, on the first mission's homecoming in every first session.

Now the deed stands in front of the scene under it. The chest comes down from
behind the ribbon and out under it, the way a thing falls from behind a title
card, and lands where it always did.

![1280x720, the chest's fall frozen at 0.36s, 0.41s, 0.46s, 0.51s and 0.70s: before on top, after below](before-after-1280x720.png)

![1280x720, the whole screen at 0.36s: before, after](before-after-whole.png)

## What changed

`src/style.css`: `.moment-deed` is `position: relative; z-index: 1`. Nothing in
the deed is placed against an outer box (the HOME stamp is placed against the
mission's own box), and the line-up's dark band stays at `z-index: -2` behind
both. The pack's things fly into the chest at the line-up's height, under the
ribbon. It is one rule at every window size. The phone runs reached the stage
only after the chest had landed and its lid had shut, so the fall is pictured
at 1280x720 only.

## How it was made

`?testmode=pixels` builds: before is `main` at a3c65022d, after is this branch.
A copy of `tools/playtest/firstRaid.mjs --shots --catch` on a cleared save at
`--window=1280x720` plays the first raid out to the result. Once the stage is
playing, the copy pauses every animation on the page
(`document.getAnimations()`) and sets each to the same moment, 360ms to 700ms
in, so the two builds are pictured at the same instant of the fall. The two
raids are not the same raid (the money and the time left differ), which is why
the frames are compared by eye and not by pixel.
