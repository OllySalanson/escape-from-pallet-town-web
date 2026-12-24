# You hang the CHAMPION BELT up yourself (24 Dec 2026)

Mission 13 brings THE BATTLE ARENA's CHAMPION BELT home. "Back on its hook, where it belongs!" they said, and the light came down on a shut door. The belt turned up later on a pillar indoors, and nobody had seen who put it there.

Now they say "Put it back on its hook, champ!" and the black belts pick you up and throw you at it. Once. Twice, and so nearly. The third time you go right over the top, head over heels, and the belt is on its hook over the door. It hangs there from then on, for the whole harbour to see.

![The black belts throw you up, and the belt goes on its hook](whole.gif)

(Slowed down here, to a bit over half speed.)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |
| The door, from then on | ![](door-before.png) | ![](door-after.png) |

From the ride home to walking about again took 21.4 seconds, and takes 18.6 now (18.5 on the small phone), with one press fewer: their thanks is one line, and the FOCUS BAND says what it is in its own box.

The tree behind the arena was cut square by the cloud, with a crown and nothing under it, for as long as THE GAME CORNER is still shut. So was the one behind the pier's benches, a mission later. Both are whole now:

| Before | After |
| --- | --- |
| ![](tree-before.png) | ![](tree-after.png) |

## How these were made

A test-mode build of `main` and one of this change, the whole of the mission played with real keys on one seed, and a picture every tenth of a second of the way home. Any moment of the film can be drawn without a browser:

    npx vite-node tools/film/frames.mts -- homecoming --told='{"bank":11}' --at=3250,3405,3885,4100 --columns=2
