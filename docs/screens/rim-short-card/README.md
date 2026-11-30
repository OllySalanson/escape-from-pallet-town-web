# THE RIM's card leaves the pit in view in a small window

The cynic's row 21.

- **In a small window the card along the foot is short**: LAND, JOB, SKY, the
  clock and JUMP IN, a third of the window wide. The pit and the landing's mark
  stand clear of it. At 800x600 the card covered the whole globe, and only "MI"
  of MILL SQUARE peeked out from under it.
- **The four tiles are DETAILS**, the last stop round TAB. SPACE or a click
  shows them and puts them away; ENTER still jumps in from anywhere on the card.
  A card down the side of a bigger window has the room, so it keeps its tiles
  and draws no DETAILS.
- **What stops a catch heads the card as a red strip with white words**
  ("Your pack is full, so a catch has nowhere to go..."). It was salmon on the
  card's brown, under the X.

| | Before | After |
| --- | --- | --- |
| 800x600 | ![](800x600-before.png) | ![](800x600-after.png) |

DETAILS open at 800x600, and the side card at 1280x800 (unchanged):
![](800x600-details.png) ![](1280x800-after.png)

The before is the cynic's own shot. The afters were made with
`node tools/playtest/rimCard.mjs <test-mode build> <out> --window=<size> --home=22`.
In a small window that driver now fails if the tiles show before DETAILS, if TAB
never reaches DETAILS, or if SPACE does not open and shut it. The red strip
needs a pack too full for a catch, which the driver's save does not have, so it
has not been seen in the game: it is one CSS rule on the line it was already
drawn on.
