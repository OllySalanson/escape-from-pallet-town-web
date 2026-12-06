# No ball, no catch

A new save's first raid starts with a catch: the square's nearest PIDGEY, Lv 2. A newcomer who throws all three Poké Balls at it while it is still at full HP misses every time about one try in three. A playtest did exactly that. After that:

- **Before:** one Scratch later Oak said "It's weak! Throw a BALL now, before it faints!", and the menu came back with its cursor on **BALL ×0**. Every OK after that said "There are no POKé BALLS in the pack!". Once the bird was knocked out, Oak said "There's another PIDGEY on the square. Gentler this time!" and the compass sent them to a second bird they had nothing to catch with.
- **After:** Oak says nothing about throwing a ball, and the menu stays on FIGHT. Once the bird is knocked out he says "No BALLS left, so no catch this time. Follow the compass!", and the compass turns to the raid's own way (here JOY's MEDICINE BAG).

| | Before (main) | After (this branch) |
|---|---|---|
| The turn after one Scratch | ![](before-line.png) | ![](after-menu.png) |
| The menu | ![](before-menu.png) | ![](after-world.png) |

## How these were made

- Window: 1280x800, through `tools/playtest/ai-player/act`.
- Builds: `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of this branch.
- Steps: a new game with CHARMANDER, then the first raid, walking up to the PIDGEY. In its fight the pack's balls were taken out by the console, standing in for three thrown and missed. Then FIGHT, then OK.
- The after menu shot shows the cursor left on FIGHT. The after world shot is the line said once the bird is knocked out.
