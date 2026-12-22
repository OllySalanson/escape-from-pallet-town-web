# The tap past the last box is not a walk

The new-phone testers, 22 Dec 2026. Somebody reading on a phone taps in one place until the words are gone,
and it is easy to tap once too often. That last tap landed on the floor, and the floor took it as "walk here".

Now a tap that comes within half a second of one the words took, on the same spot, belongs to the same run and
asks for nothing. A tap somewhere else, or the same spot a moment later, still walks.

The same went for an answer. Two taps on NOT NOW walked the player to the floor under it.

An upright phone (375x667), the raid's a taller one (390x844). On the right, where the player is after one tap
more than it took to read the words, or after a second tap on NOT NOW.

| | The words | One tap more, before | One tap more, after |
| --- | --- | --- | --- |
| THE GREAT LIBRARY | ![](library-reading.png) | ![](library-after-before.png) | ![](library-after-after.png) |
| NOT NOW in OAK's lab | ![](question.png) | ![](question-after-before.png) | ![](question-after-after.png) |
| MILLBROOK's POKéMON CENTER, on a raid | ![](raid-reading.png) | ![](raid-after-before.png) | ![](raid-after-after.png) |

## Making them again

`node tools/playtest/boxTaps.mjs <test-mode pixels build url> <dir> --device=small` on this branch's build, and
with `--before` on `main`'s. It fails if the extra tap walks, or if the later one does not.
