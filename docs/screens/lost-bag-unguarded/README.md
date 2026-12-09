# What a lost raid left beside a guard lies out of its reach

**When** a raid goes down to a guard and the next one lands nearby, **the player sees** their own bag lying a step from the guard that beat them, **and walks up and takes it back** without fighting it again.

## The problem

What a lost raid had found waits one raid where the player fell (`run/lostHaul.ts`). A player who falls to a guard falls inside its reach, because stepping into its reach is what starts its charge. So the bag lay inside that reach: on THE APPLE CART's DODUO's square, one tile from it. Walking up to the bag was walking into the DODUO again, which charged again, at the same level, against the same team that had just lost to it. In the mid-game look (missions 6 to 10 played in one sitting, 9 Dec 2026), a one-Pokémon team went down to that DODUO and was beaten by it a second time on the way back to its own things.

## The change

`WorldScene.layLostHaul` asks `guardedTiles` (`src/game/world/guards.ts`) whether the tile the bag would rest on is held by a guard. If it is, the bag lies on the nearest tile by walking that a bag may rest on and no guard holds (`unguardedRestNear`), within six steps of where the player fell; walked, not as the crow flies, so it never comes to rest behind a wall. Where no guard holds the ground, nothing changes.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| ![](before-close.png) | ![](after-close.png) |
| Landed at THE FARMHOUSE: YOUR THINGS lies inside the DODUO's hatched square. | The same landing: the bag a step outside it. |
| ![](before-walked.png) | ![](after-walked.png) |
| Walking to the bag: "The wild DODUO guards APPLE CART!" and the fight. | Walking to the bag: it is opened where it lies, the raid goes on air, and the DODUO never moves. |

## How it was made

1280x720, test-mode pixel builds of main at ab05beb3f (before) and of this branch (after), played with `tools/playtest/ai-player/act` from a save home from mission 9 (CHARMANDER L9, PIDGEY L6, EEVEE L5) with a lost haul written in by hand: two ORAN BERRYs and a POKé BALL, fallen at 223,205, the tile left of THE APPLE CART's DODUO, where its charge catches a player coming along the lane from the west. CONTINUE, the rim, a jump at THE FARMHOUSE, a walk to 219,205 (the first pair), then a walk to the bag (the last pair). After the walk on this branch, the raid's own record has the bag searched and all three pieces taken. The close-ups are the first pair cropped round the bag and enlarged three times with nearest-neighbour scaling.
