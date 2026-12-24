# The FEED SACK goes over the fence, and the little ones are in it (24 Dec 2026)

Mission 11 brings the DAY-CARE MAN's FEED SACK home. "The little ones will eat tonight, thanks to you," he says, and then the light came down on a pen with nobody in it.

Now he heaves it over his fence as the light lands. It bursts, ODDISH runs for it, DIGLETT goes under the grass, and the two of them are at it before the dust is down, with the camera gone in close enough to see it on a phone.

![He heaves it, it bursts, and they are in it](whole.gif)

(Slowed down here, to a bit over half speed.)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

It is the same film, the same 2.9 seconds, the same boxes and the same number of presses: from the ride home to walking about again was 19.9 to 20.1 seconds before, and 19.9 to 20.0 after.

The sack stays, open at the back of the pen. They have their heads in it when you walk by, go off for a wander, and come back.

![DIGLETT and ODDISH, one to each side of the sack in the harbour's pen](pen.png)

## How these were made

A test-mode build of `main` and one of this change, the whole of the mission played with real keys on one seed, and a picture every tenth of a second of the way home. Any moment of the film can be drawn without a browser:

    npx vite-node tools/film/frames.mts -- homecoming --told='{"bank":9}' --at=2900,3100,3400,3900 --columns=2

and the pen by standing at its fence for a minute:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/penFeed.mjs <build url> <out> [--phone=portrait|small] [--lodger]

The open sack is the third cell of `planet-tug.png`, drawn by `scripts/draw-planet-tug.mjs`.
