# The compass's needle is an arrow with one end

A new player of twelve on a small phone read the compass backwards three times and walked away from the thing for 73 seconds (22 Dec 2026). The needle was a real compass's: a gold half that points the way and a grey half that points the other. On a phone the whole dial is about thirty dots across, and the two halves looked the same.

Now it is one plain arrow: a head, a shaft and nothing at the other end. It is drawn by hand for each of the sixteen ways it can point (`NEEDLES` in `src/game/world/raidCompass.ts`), so it is as sharp slanting as it is upright. The colours still say what it is for: gold to what the raid is out for, green to the way home, red to a hunter the player asked about.

| | Before | After |
|---|---|---|
| All sixteen ways, as a small phone draws them | ![](dials-before.png) | ![](dials-after.png) |
| A small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |
| A phone, 412x915 | ![](portrait-before.png) | ![](portrait-after.png) |
| A laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |

Every pair is the same raid at the same moment: MISSION 4's, on the way to its thing, the way being straight up. Filmed on GitHub's machine with `tools/playtest/filmOnline.mjs` and `planetRaid.mjs`, the dials by handing the raid's compass each of the sixteen ways in turn.
