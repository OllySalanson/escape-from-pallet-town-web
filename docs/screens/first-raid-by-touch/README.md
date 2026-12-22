# The first raid, played by thumb

Every picture is 390x844, a phone held upright, taken in the machine's headless Chromium against a `?testmode=pixels` build of `main` at `ab58db9e8`, on a new save.

| Picture | What it shows |
| --- | --- |
| `raid-by-touch.png` | Raid 1 the moment it is the player's, reached by `firstRaid.mjs --phone=iphone --dpr=1 --touch --catch --home --shots`: every press from the title to here was a real touch on the pad's own button. |
| `before-result-settled.png` | The result's "settled" picture as the driver took it before: no ₽75 walked past on it, though the full report names it. The picture was taken before the walked-past cells had risen in. The game was right and the picture was early. |
| `after-result-settled.png` | The same moment once the driver waits for them: the ₽75 walked past, grey beside HOME. |
| `result-stage-walked-past-seen.png` | `resultMoment.mjs --phone=iphone`'s first-mission stage (scaled down from device pixel ratio 3), where it now checks that each walked-past cell, TM28 DIG and ₽75, is inside the stage, at full opacity and on top. |

To make them again: build with `VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web`, serve `<dir>`, and run the two drivers above; `firstRaid.mjs` without `--greedy` walks past the ₽75.
