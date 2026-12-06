# MAKE A MAP by touch: one finger draws, two move the map, a pinch zooms

The phone hunt, 6 Dec 2026: on a phone a finger could not move the map. The map window moved only
with the middle button or Space held, and a phone has neither. A drag with two fingers painted a
stroke under both, and a pinch painted too. Only the OVERVIEW corner and FIT moved the view.

Now it works as a drawing app on a phone does (`src/game/maker/twoFingers.ts`):

- one finger draws, as before;
- a second finger drops whatever the first had begun, and the two move the map with the point
  between them;
- spreading them to about twice as wide is a zoom step in, closing them to about half a step out;
- the finger left on the glass after the other lifts draws nothing until it lifts too.

On a phone the PAINT note says so: "A finger draws: tap the map, or drag a stroke. Two fingers
move it; pinch to zoom."

| | Picture |
| --- | --- |
| Before, after two fingers dragged up and left: the road under them painted over with grass, the map barely moved | ![](before-two-fingers-915x360.png) |
| After, the start | ![](after-start-915x360.png) |
| After, the same two-finger drag: the map moved with the fingers, nothing painted | ![](after-two-fingers-915x360.png) |
| After, a pinch out: one zoom step closer (1/2 to 1X) | ![](after-pinched-closer-915x360.png) |

Made by `tools/playtest/makerFingers.mjs <url> --device=landscape --shots=<dir>` against a
`VITE_EPTW_TEST_MODE=pixels` build, a 96x96 map on a phone on its side (915x360). The "before" is
the same driver against `main`, which failed 6 of its 10 checks. The "after" passes all 10.

Not fixed here: on a phone the map's window is narrow, about 95 CSS pixels on its side and 40
upright, between the PAINT and DOES IT WORK panels. That is a layout question, left open.
