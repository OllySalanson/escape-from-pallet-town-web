# THE PRIZE WINDOW says what you are short plainly, and its berries share a plank

The cynic's row 27.

- **A prize you cannot afford** is its price and what you have: "20 · YOU
  HAVE 0". It said "0 − 20 = 20 SHORT", which reads as a sum done wrong. A
  prize you can afford keeps its sum, which then comes out right.
- **The seven held berries stand on one plank** in a small or shallow window
  (800x600, 1920x1080). The seventh stood alone on a plank of its own.
- **The wall reads on a shelf at a time**: its scroll snaps to the top of a
  shelf, so it is not left resting on half of one under its MORE strip.

| | Before | After |
| --- | --- | --- |
| 1280x800 | ![](1280x800-before.png) | ![](1280x800-after.png) |
| 800x600 | ![](800x600-before.png) | ![](800x600-after.png) |

1920x1080: ![](1920x1080-after.png)

The befores are the cynic's own shots. The afters were made with
`node tools/playtest/menusAudit.mjs <test-mode build> <out> --window=<size> --only=game-corner-prizes`.
That audit now fails the prize window on two counts: berries on more than one
plank (WRAPPED), and a prize you cannot afford written as a sum (SUM). Both
fail on the old build.
