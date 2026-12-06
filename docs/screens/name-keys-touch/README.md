# The name screen's keys line on a phone

The name screen's keys line is "TYPE your name · ENTER OK · ESC later". On a
phone the pad's words go in, and ENTER's word is OK, so it read
"TYPE your name · OK OK · BACK later". "ESC back" already became one BACK.
"ENTER OK" (and "SPACE ok") now becomes one OK the same way
(`input/touchWords.ts`).

| Before | After |
| --- | --- |
| ![Before](before-360x740.png) | ![After](after-360x740.png) |

Made with `tools/playtest/phone.mjs <build> <dir> --device=narrow --save=<a
saved game> --steps=steps.json` on a `VITE_EPTW_TEST_MODE=pixels` build
(`--base=/`). The steps read the house sign, answer YES to "Put your name on
your door?" and tap the name field.
