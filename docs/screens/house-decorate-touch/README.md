# DECORATE on a phone in THE BOLTHOLE

THE BOLTHOLE offers its own key, `[H] DECORATE`, on the controls bar, and the
touch pad reads its moment keys from the same line. But the pad read the hint
text first whenever that text was visible. The hint text was made visible and
empty, and `showHint('')` changes nothing it is already showing, so it stayed
visible until the first hint was drawn (or the window was resized). Until then
the pad read an empty line. A phone stood in its own house with no DECORATE,
and no way to decorate at all.

The hint text is now made hidden. A phone in THE BOLTHOLE has DECORATE on its
tray from the moment it walks in, and tapping it starts decorating, with
< BOX, BOX > and DONE.

| Before | After | After: DECORATE tapped |
| --- | --- | --- |
| ![Before](before-360x740.png) | ![After](after-360x740.png) | ![Decorating](after-decorating-360x740.png) |

Made with `tools/playtest/phone.mjs <build> <dir> --device=narrow --save=<a
saved game> --steps=steps.json` on a `VITE_EPTW_TEST_MODE=pixels` build
(`--base=/`).
