# The COIN CASE pays out, and MEOWTH sees what they had (24 Dec 2026)

Mission 13 brings the GAME CORNER's COIN CASE home. "They never even opened it!" they say, and then the light came down on a shut door and an empty street.

Now the door goes and the lot of it comes out over the street. MEOWTH, the one who had the case all along and never looked inside, is going by. It stops. It sees. It goes over on its back with stars round its head.

![The coins burst out of the door, and MEOWTH goes over](whole.gif)

(Slowed down here, to a bit over half speed.)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

It is the same film, the same 2.9 seconds, the same boxes and the same number of presses: from the ride home to walking about again is 19.5 seconds, before and after, on all three screens.

## How these were made

A test-mode build of `main` and one of this change, the whole of the mission played with real keys on one seed, and a picture every tenth of a second of the way home. Any moment of the film can be drawn without a browser:

    npx vite-node tools/film/frames.mts -- homecoming --told='{"bank":12}' --at=3000,3300,3700,4100 --columns=2
