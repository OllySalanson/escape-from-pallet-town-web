# The ride home

Olly, 22 Dec 2026, of the view over your shoulder at the pit's edge: "The over shoulder wear is really
good because it makes the game really pop and feel really cool. What other things can we do to make the
game feel really cool like that and pop."

This is the other half of that jump. You got out. The view comes down off the map to behind you as you
ride away with your team. The last trees of the valley go by, the sea opens up, and there across it is
home: your own harbour, as far on as you have got it. Everything you are bringing flies out of your bag
and lights a window.

**When you ride out of the trees and see the town you are saving across the water, you feel you got away
with it, and tell a friend "every single thing I brought home turned a light on".**

![Before on the left, after on the right](ride-home.gif)

| Before | After |
| --- | --- |
| ![](before-1280x720.png) | ![](after-1280x720.png) |

| 412x915 | 375x667 |
| --- | --- |
| ![](after-412x915.png) | ![](after-375x667.png) |

## Four ways home

You go home on whatever you got out on.

| The Bicycle, on its bridge | The boat |
| --- | --- |
| ![](after-1280x720.png) | ![](boat-1280x720.png) |
| **Pidgeot, one each** | **The mine cart** |
| ![](bird-1280x720.png) | ![](minecart-1280x720.png) |

## The first time, and the hundredth

| Your first raid home | With the whole town awake |
| --- | --- |
| ![](first-1280x720.png) | ![](awake-1280x720.png) |

The town is drawn from your own save: what you have built, where you put it, and TEAM PLANET's cloud still
over whatever you have not woken. It is the hour it was in the raid. The first three times it is two and a
half seconds, and after that half as long. Any key or a tap ends it.

## How they were made

```
VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
RIDE=bike HOUR=night node tools/playtest/feel/clip.mjs <build> <out> --moment=rideHome [--device=portrait|small] [--slow=6]
node tools/playtest/feel/loop.mjs docs/screens/ride-home/ride-home <before>/rideHome <after>/rideHome
```

`RIDE` is `bike`, `boat`, `bird` or `minecart`, `HOUR` is `day`, `dusk` or `night`, and `--slow=6` plays it on a
machine six times slower and prints what each frame cost.
