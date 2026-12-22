# The pack shows what you are making room for

A veteran tester, 22 Dec 2026, searching a crate in a raid with a full pack: the pack opens on top of the
very list you are making room for, so you put things down without seeing what they buy.

**What you see now.** What you have found is on the pack, beside your own squares. It is dark while there is no
room for it. Put a POTION down and whatever that makes room for lights up. Drag it across, or press it, and it
is in your pack. When the last one is in, the pack shuts and the raid goes on.

| Before: the finds are under the pack | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| One POTION put down | The GREAT BALL in its place |
| --- | --- |
| ![](after-1280x720-room-made.png) | ![](after-1280x720-taken.png) |

| 412x915, before | After | 375x667, before | After |
| --- | --- | --- | --- |
| ![](before-412x915.png) | ![](after-412x915.png) | ![](before-375x667.png) | ![](after-375x667.png) |

The finds stand where the partner's card does the rest of the time. On a phone each is 44 pixels or more across.

## How they were made

`tools/playtest/packOverFinds.mjs` against a test-mode build, filmed on GitHub's machines
(`tools/playtest/filmOnline.mjs`). It fills the pack, lays three finds in the raid, and plays them all into the
pack: with keys and a mouse on the laptop, and with a finger alone on the phones.
