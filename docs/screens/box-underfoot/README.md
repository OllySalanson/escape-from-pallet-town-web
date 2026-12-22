# OK opens the box you are standing on

Run from the MEOWTH on mission 2, walk on to the box it guards, and beat it there. "The BOLTHOLE KEY's right there", and it was, under the player's feet, but OK did nothing at all until they stepped off the box and back (found by playing the missions over and over, 22 Dec 2026).

`tools/playtest/boxBeside.mjs --on` plays it: it runs from the MEOWTH until it stands on the box, beats it, then presses OK and nothing else. Before, twelve seconds of OK never opened the box, on any of the three screens. After, it is open in half a second.

| | Before: twelve seconds of OK | After: OK |
|---|---|---|
| Laptop | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone | ![](portrait-before.png) | ![](portrait-after.png) |
| Small phone | ![](small-before.png) | ![](small-after.png) |

While the MEOWTH is still there the box stays shut, and standing still on a box never opens it: only OK does. The search says SPACE on the phones here only because the driver presses keys; a finger reads OK.
