# The raid's clock and compass, read at a glance on a phone

**The feeling:** with a hunter near, a glance at the corner says how long is left and which way to run, and the needle swings round like a real one when the way turns.

On an upright phone the game's pixel is one CSS pixel, so the compass was 17 of them across - under 3 mm, smaller than a grain of rice - and the clock's figures not much taller (the launch morning's call, 11 Dec 2026). The map stays as it is, so a hunter is seen coming from as far off as before; only the corner's instrument grows.

## An upright phone (iPhone, 390 by 844)

| Before | After |
|---|---|
| ![The clock and compass tiny in the top right](before-phone.png) | ![The clock and compass drawn twice over, the map the same](after-phone.png) |
| ![The corner, four times over: before](before-phone-corner.png) | ![The corner, four times over: after, every pixel a whole two by two](after-phone-corner.png) |

The clock, the compass and the plate of what it is after are drawn at a whole 2x wherever a game pixel is under two CSS pixels (`instrumentScale` in `src/game/ui/RaidHud.ts`). The left column - the place's board, the weather, a race, the stands' cry, a find - keeps its size, the size the harbour's own board has on the same phone, and steps down past the instrument if it would ever reach it.

`after-phone-live.png` is the same moment on a plain build at real speed.

## A phone on its side (844 by 390)

| Before | After |
|---|---|
| ![Sideways before](before-sideways.png) | ![Sideways after: doubled too](after-sideways.png) |

On its side a phone's game pixel is about 1.33 CSS pixels, so the dial was still under 4 mm: it is doubled too, by the same rule. That is a look call; raising or lowering `INSTRUMENT_MIN_CSS_PIXEL` moves it.

## A desktop (1280 by 720)

| Before | After |
|---|---|
| ![Desktop before](before-desktop.png) | ![Desktop after: unchanged](after-desktop.png) |

A desktop's game pixel is two CSS pixels or more, so nothing changes there.

## The needle swings

![The needle swinging from east through north-east to north-north-east, frame by frame](needle-swing.png)

A turn in the way used to move the needle in one jump, seen only by somebody already looking. Now it swings there through every point between, and on a turn of two points or more runs one past and comes back (`needleSwing`, `CompassNeedle` in `src/game/world/raidCompass.ts`; still under reduced motion). The strip is six frames, 33 ms apart, as the first raid's walk passes the PIDGEY.

## Directions weighed

- **Draw the whole raid twice over on an upright phone**, as the harbour is: rejected, it would see 12 tiles across where a desktop sees 25, and the hunter would arrive from off the screen.
- **Double every chip**: rejected, the place's board would be twice the harbour's on the same phone, and the left column would cover the road ahead.
- **Double the instrument only, and let the needle swing** (this change): the two things read at a glance get bigger, and the one that changes moves so the eye is drawn to it.

## How these were made

Two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), main and this change, each served with `python3 -m http.server`, played from the title by `tools/playtest/firstRaid.mjs <url> <dir> --shots` with `--phone=iphone --dpr=1`, `--phone=iphone-landscape --dpr=1` and `--window=1280x720`; the picture is the last, `the-raid-is-yours`. The corners are `ffmpeg -vf "crop=140:100:250:60,scale=560:400:flags=neighbor"`. The live picture is `firstRaid.mjs --live --phone=iphone --dpr=1` on a plain build. The strip is `tools/playtest/needleSwing.mjs <url> <dir> --route=D2,R4,D1`, its frames cropped to the dial and laid side by side with ffmpeg's `tile`.
