# Brock's workshop and Bill's shop look finished

The cynic's row 22.

- **The keepers' rooms stand on their window's wood.** Brock's room, and Bill's
  under his card, stood on their walls' colour over their floors', which read as
  a small room on a flat sky-blue and olive field. They now stand on the
  window's own planks, like a model on a table (`.room-pic`). The code that read
  those two colours off the room is gone with them.
- **A part the base is short of is a red chip of what it has against what it
  takes**: "0 of 4". It was a drawn cross, the icon and "×4", which read as a
  multiply twice. Short is said in words as well as red, so it is never colour
  alone.
- **A build that waits on another says NEEDS**: "NEEDS LOCKER I", where the card
  said "[lock] LOCKER I". On a narrow card it takes two lines rather than being
  cut.
- **Bill's shelf for parts takes the rest of its column**, where a dark band
  stood under it.

Bill's own price tags still mark a short part with the cross. They are counted
from a different source that has no "of" to say, so that is left for a pass on
Bill's shelves.

| | Before | After |
| --- | --- | --- |
| Workshop, 1920x1080 | ![](workshop-1920x1080-before.png) | ![](workshop-1920x1080-after.png) |
| Workshop, 1280x800 | ![](workshop-1280x800-before.png) | ![](workshop-1280x800-after.png) |
| Bill, 1280x800 | ![](bill-1280x800-before.png) | ![](bill-1280x800-after.png) |

Workshop, 800x600: ![](workshop-800x600-after.png)

The befores are the cynic's own shots. The afters were made with
`node tools/playtest/menusAudit.mjs <test-mode build> <out> --window=<size> --only=brocks-workshop,bills-cottage-shop`.
That audit now fails the workshop when a part is marked short by a loose cross
(CROSS; 6 on the old build), or when a NEEDS line is cut short (CUT).
