# THE FIELD-MOVE COURSE's stopwatch: a keycap and a word

The stopwatch's second line read `FINISH: E` at the start (before), a compass
letter that reads as a key or a grade, and `SPACE: CUT` at the small tree: the
key after a colon, which every other screen had dropped for a keycap.

Now it says `FINISH: EAST` in a word, and the key for the thing faced is a
keycap (`courseStatusLine` in `src/game/minigames/fieldCourse.ts`, drawn by
`ui/keyedLine.ts`, which also puts the pad's own word on it on a phone). The
paper window is sized to its lines, so `FINISH: NORTH-EAST` fits.

| Before: FINISH: E | After: FINISH: EAST | After, at the tree: SPACE as a keycap |
|---|---|---|
| ![before](before.png) | ![start](after-start.png) | ![tree](after-tree.png) |

Made at 1280x720 with `tools/playtest/ai-player/act` on a test-mode build:
an explorer run, the course's gate at THE POINT, then RIGHT three times.
