# The valley is in the evening too

From six to nine in the evening the fall is purple and a fight has a sunset over it. The valley between the two had a wash of orange so thin that it looked like midday. It is the same evening all the way through now.

![Two rows of three pictures, all at seven in the evening: the town from the air as you fall, the town square as you stand up in it, and a fight on the grass there. In the top row, before, the square is white and the grass bright green under an orange sky. In the bottom row the stone is purple, the paths are copper and the grass is deep green, and it is one evening](row.png)

Before on top, this change underneath.

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

## Midday and night, as they were

| | Before | After |
| --- | --- | --- |
| Midday | ![](midday-before.png) | ![](midday-after.png) |
| Night | ![](night-before.png) | ![](night-after.png) |

## The harbour, which keeps the same clock

| | Before | After |
| --- | --- | --- |
| The harbour at dusk | ![](harbour-before.png) | ![](harbour-after.png) |

## How these were made

A test-mode build of `main` and one of this change, the same commands on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    HOUR=dusk OUT=<out> node tools/playtest/feel/clip.mjs <build> <clips> --moment=hourPlaces [--device=portrait|small]
    HOUR=dusk DIVES=0 node tools/playtest/feel/clip.mjs <build> <out> --moment=dive
    node tools/playtest/harbourTour.mjs <build url>?testmode=pixels <out> --built=all --clock=dusk

`HOUR=day` and `HOUR=night` are the other two.
