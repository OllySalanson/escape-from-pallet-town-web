# The harbour board's LOOK notice, on a phone

One of the harbour board's daily notices told a phone to "Hold L to read the
name of everything in view". A phone has no L. The touch pad's LOOK button
holds that key, so the notice now says LOOK, and the keyboard keeps its
letter in an aside: "Hold LOOK (L) ...", which the pad's words drop.

| Before | After |
| --- | --- |
| ![Before: Hold L](before.png) | ![After: Hold LOOK](after.png) |

Made with `tools/playtest/harbourNoticeTouch.mjs` on a `VITE_EPTW_TEST_MODE=pixels`
build, as a 412x915 Android held upright (`--phone=portrait`), with `--before`
for the old words. The driver puts the notice in the harbour's dialogue box
directly rather than walking to the board, because the board shows one notice
a day.
