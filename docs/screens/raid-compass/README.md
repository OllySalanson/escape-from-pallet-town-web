# The raid compass

Olly took two boxes off the raid screen (28 Nov 2026): the find box
(`2 RADIO VALVES / NW · 148 STEPS / PACK FULL ...`) and the hunter box
(`BRUNO LV5 x4 / LV6 x4 IN 0:50`, the radio mast's line), and with them the
job box in the top-left and both raid arrows: the gold one to the raid's prize
and the green one that came back for the way out. In their place is one small
compass under the clock. Gold, it points at the job; with no job on, at the
next gym or the stake. Green, it points at the nearest way out: once the job is
done, when a hunter is after you, and in the last thirty seconds. When it
changes, the needle spins once round the dial and the rim lights.

What the hunter box said is now Oak's on the radio (O): who is hunting, how
near and which way, lost you or closing, the grass still giving you away, and
with the radio mast, their team and when the next one lands.

| | Before (`main` at 277705e2) | After |
|---|---|---|
| A raid with a job, L held | ![](job-before.png) | ![](job-after.png) |
| The last thirty seconds | ![](way-out-before.png) | ![](way-out-after.png) |
| A new save's first raid, no job | ![](first-raid-before.png) | ![](first-raid-after.png) |

After only:

| A raid with the job turned down | Oak on O, with the radio mast | Oak on O, no mast |
|---|---|---|
| ![](no-job-after.png) | ![](radio-mast-after.png) | ![](radio-no-mast-after.png) |

The compass close up, three times its size: gold to the job, the switch at
thirty seconds (the rim lit, the needle part way round its spin), green to the
way out, and gold to the gym on a raid with no job:

![](compass-switch.png)

## How they were made

`node tools/playtest/raidCompass.mjs <url> <dir>` against a test-mode build
(`VITE_EPTW_TEST_MODE=1 npx vite build`, served under the Pages subpath) at
1200x768, on `?testmode=pixels`, in a headless Chromium attached with `--port=`. The "before" column is the same driver against a
build of `main` at 277705e2 (its compass checks fail there, as they should).
The close-up strip is cut from the "after" pictures at (1120, 80), 70 pixels
square, with `tools/playtest/apng.mjs`.
