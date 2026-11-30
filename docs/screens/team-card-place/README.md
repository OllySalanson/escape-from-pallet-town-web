# YOUR TEAM's card says where one is, in full, on a chip

The cynic's row 28: the card ended with "Next raid" alone (or "Next raid ·
Leftovers"), sitting on a plank seam so that it read as a struck-out label.

- **Where it is is a coloured chip, said in full**: GOING ON THE NEXT RAID in
  the go colour, or IN THE CHEST on the chest's sunk paper.
- **What it holds has a HOLDING line of its own** over the chip, where it was
  "· Leftovers" after the place.

At 800x600 the card shows only what it holds, as before.

| | Before | After |
| --- | --- | --- |
| Going | ![](1280x800-before.png) | ![](going-1280x800-after.png) |
| In the chest | | ![](in-the-chest-1280x800-after.png) |

The before is the cynic's own shot. The afters were made with
`node tools/playtest/teamShots.mjs <test-mode build> <out> --window=1280x800`.
That driver now fails a card that says where one is in anything but full words
on a coloured chip. The old build's card is "Next raid" on nothing.
