# A find lying hidden glints now and then

Nearly half of Greystone Vale's item spots lie hidden: 87 of its 181, and a fresh raid played for this laid 37 hidden finds among its 80. A hidden find was drawn as nothing at all and picked up by stepping onto it, so a find out of the grass read as a thing out of thin air (Olly, 9 Dec 2026: "I keep finding items when they're not actually on the ground"). FireRed hides items too, but finds them with a press at the tile or the Itemfinder; here nothing said they were there.

Now each one glints (`world/hiddenGlint.ts`): one small silver star on its tile, opening from a spark and closing again in under half a second, every 4.8 seconds. Most of the time there is nothing, so it is found by somebody looking, and never pointed at. Each spot has a turn of its own, so two within two tiles of each other never glint at the same moment. It is told apart from the map's other lights: a shiny's stars are gold, three at a time, round a head; the shimmering grass is three white crosses that never go out; a prize's light is a gold star that never goes out, with its name beside it. A secret's nook does not glint, because its clue is how it is found, and nothing glints with reduced motion asked for.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| ![](before-close.png) | ![](after-close.png) |

Each is a fresh save's first raid, the same raid on both builds (`Math.random` seeded with 7 before the page loads, as `tools/playtest/raid.mjs --seed` does), at 1280x800 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). Oak's landing line is pressed through, a wild fight on the way is fled, and the player is walked to two steps short of the nearest hidden find the raid laid: a Cable Coil in the tall grass, the tile down and to the left of the player. The after is held until that find's glint shows its star; the before is held a whole beat. The close-ups are the seven tiles round the find, at twice the size.
