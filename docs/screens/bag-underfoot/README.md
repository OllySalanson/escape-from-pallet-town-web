# A lost bag stood on opens, even when a fight took the step

Found on the softlock-picker pass of 6 Dec 2026 and played from NEW GAME on a test-mode pixels build at 800x600:

1. Mission 1 won.
2. Mission 2's raid lost on the clock, standing beside MEOWTH'S HOARD with the BOLTHOLE KEY. The haul (key included) waits one raid where the player fell, in YOUR THINGS.
3. Next raid, Oak: "YOUR THINGS are where you fell, the BOLTHOLE KEY and all. Follow the compass!"
4. The compass walks the player onto the bag. That step is beside the hoard, so the MEOWTH guard's fight starts on it, and the bag is never opened.
5. After the fight the player stands on the bag. The compass says BOLTHOLE KEY: HERE, and SPACE, in any direction, does nothing.

The way out was a step off and back on, which nothing on screen says. The clock runs all the while.

| Before: on the bag, compass HERE, SPACE silent | After: stood on, it opens |
|---|---|
| ![](before.png) | ![](after.png) |

`standing-on-the-lost-bag.storage.json` boots into step 5 (`act start --storage=<it>`, CONTINUE). Before the fix the raid came back with the player on the unopened bag and SPACE silent; after it, YOUR THINGS opens with the key first, and `1` takes it ("You found the BOLTHOLE KEY!").

The fix is `WorldScene.openWhatWasNeverOpenedUnderfoot`, asked by `openSearchUnderfoot` every still frame and by SPACE: a bag the player stands on that was never opened is opened as the step would have opened it. Walking through a lane is unchanged, because the step that lands on an unopened bag already opens it.
