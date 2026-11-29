# The raid result says BANKED once, and its lists have a row at 800x600

The cynic's row 20.

- **No chevron pointing at nothing.** The title was "EXTRACTED · MERE PATH ▸":
  the crumb's red chevron leads from a place to a screen's name, and this
  screen has no name after its place. `pixelScreen` now draws a place with no
  title after it as the whole title, with no chevron.
- **BANKED once a pane.** BANKED was the list's heading, a subheading inside it
  and the foot's heading. Under the job and the experience the subheading is
  BROUGHT HOME. The foot is THIS RAID, which also replaces LOSSES APPLIED, the
  lost raid's heading over "2 trainers beaten".
- **800x600**: the foot is one line (THIS RAID, what it spent, and the way back),
  so the lists over it have a row more. The job's row stood cut through by MORE;
  it is whole.

The BANKED list stays beside THE GAMBLE rather than over it, which the report
suggested. Stacked, each list would be half as tall again, and at 800x600 the
height is what they are short of.

| | Before | After |
| --- | --- | --- |
| Got out, 1280x800 | ![](escaped-1280x800-before.png) | ![](escaped-1280x800-after.png) |
| Lost, 1280x800 | ![](lost-1280x800-before.png) | ![](lost-1280x800-after.png) |
| Got out, 800x600 | ![](escaped-800x600-before.png) | ![](escaped-800x600-after.png) |

The befores are the cynic's own shots. The afters were made with
`node tools/playtest/resultShots.mjs <test-mode build> <out> --window=<size>`.
That driver now fails a list whose first entry is under its MORE strip, and a
title ending in a chevron pointing at nothing. The first fails on the old build
(26px under MORE at 800x600).
