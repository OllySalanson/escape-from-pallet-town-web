# The place behind a raid's result, when the phone's stage grows

A raid that gets out ends on its result screen standing in the world's last frame, dimmed: the
place the raid got out of (`ExtractionScene.standInThePlace`). That picture was sized to the stage
once, as the screen opened. On a phone the stage is resized after that more often than not: the
browser's address bar slides away as the page is touched, and the phone may be turned. The stage
grew and the picture did not, leaving a bare band across the bottom of the stage and, when it grew
wider too, a strip down its right side. Another tester first saw it at mission 1's HOME on a
360x800 phone (`first-raid-reported.png`). Now the picture is laid again on every resize, covering
the stage edge to edge in its own shape, centred (`display/coverPicture.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/resultMoment.mjs <test-mode build dir> <dir> --phone=tall` (a 360x800
phone; `tall` is new in `phone.mjs`) against a `VITE_EPTW_TEST_MODE=pixels` build without this
change (before) and with it (after), each the haul's result at half size. With `--phone` the raid
ends with the address bar showing, 60 pixels off the height, which slides away once the result is
up; the driver fails unless the place still covers the stage. Before, it failed with the place
362 pixels tall on a stage 422 tall; after, it passes on the phone, and at 1280x800 as before.
