# The FEEDBACK tab keeps off the fight's HP plate

In a 640x480 window the game at 2x fills the whole window. That leaves the FEEDBACK tab no strip of its own, so it stands over the game's right edge, half way down. In the world that only covers map: captions are seated clear of it, and the clock is higher up. In a fight, the same place is the top-right corner of the player's HP plate. CHARMANDER's frame ran under the tab from the top of the plate down to its HP bar.

While a fight is up in that window, the tab now hangs one game pixel under SETTINGS and HELP, which stand over the game's corner there, and sits over the sky above the foe. When the fight ends, the mark comes off and the tab goes back to mid-edge. It cannot stay raised in the world, where the raid clock stands right under SETTINGS and HELP.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| ![](before-zoom.png) | ![](after-zoom.png) |

Home in the world after fleeing, the tab is back at the middle of the edge, clear of the NIGHT clock:

![](after-world.png)

## How these were made

- Builds: test-mode builds (`VITE_EPTW_TEST_MODE=pixels`) of `main` and of this branch.
- The fight: a new save deploys Charmander at level 5, presses through Oak's landing box and meets a level 3 RATTATA. The loop is stepped rather than run live.
- Window sizes: the window is resized with CDP's `Emulation.setDeviceMetricsOverride` through 640x480, 648x486, 655x500, 671x511, 700x520 and 800x600, and the tab's box is read in game pixels at each size.
- Where the overlap was: only in 2x windows 640 to about 650 wide, where the composition's player plate ends at 308 and the tab's strip starts at 304.
- The world picture: the fight is left by RUN.
- The zooms: the right-hand 200x360 of each 640x480 picture, doubled.
