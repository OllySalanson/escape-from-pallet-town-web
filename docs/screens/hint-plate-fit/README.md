# The hint's plate fits its line

A new game's first screen, the RAID ARENA's rail, says "WALK UP TO A POKÉ BALL AND PRESS SPACE" on a white plate at the foot of the screen.

**Before:** the plate ran on past SPACE's keycap: 24 pixels of white after the cap against 15 before the first word, at 1280x720. There were two causes:
- `BaseScene.showHint` sized the plate by the widest of two texts. One was the line as drawn. The other was a hidden text kept to be measured and read, with its keys typed out in brackets ("[SPACE]"), which is always the wider.
- `addKeyedLine` counted the two clear pixels it leaves after a cap for the words that follow, even when no words follow.

**After:** the plate is the line drawn, keycaps and all. A line that ends on a cap ends at the cap. The white is now 15 pixels before the words and 12 after the cap: the font's own pixel before the first letter is the only difference left.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| ![](before-zoom.png) | ![](after-zoom.png) |

The zooms are the plate, 2x, with no smoothing. All four are 1280x720 shots from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of this branch. Each is a new game, Oak's first line read, standing on the carpet facing the rail. The widths were read off the shots' pixel rows.
