# First-hour polish (playtest of 2 Dec 2026)

Four of the first-hour playtest's smaller findings, before and after. Each pair
was made by `tools/playtest/firstHourPolish.mjs` against a test-mode build
(`VITE_EPTW_TEST_MODE=pixels`), at 1200x800 so the controls bar stands under the
game: `before-*` on `main` at `cd45ee23` with `--before`, `after-*` on this
branch.

| | Before | After |
|---|---|---|
| 1. The bar at minute one: only lists with something in them | ![](before-1-bar-minute-one.png) | ![](after-1-bar-minute-one.png) |
| 2. The rim card opens off JUMP IN, for a fit team too | ![](before-2-rim-cursor.png) | ![](after-2-rim-cursor.png) |
| 3. Home with another job of the kind just banked | ![](before-3-another-dispatch.png) | ![](after-3-another-dispatch.png) |
| 4. A first raid, two minutes after its hunter is beaten | ![](before-4-first-raid-after-the-fight.png) | ![](after-4-first-raid-after-the-fight.png) |

What the driver read off the game alongside them:

- **1.** Before: `LOOK · FAVOURS · THINGS · DEX · MAP · SAY` at minute one. After: `LOOK · TEAM · THINGS`, and after a raid `LOOK · FAVOURS · THINGS · TEAM · DEX · MAP · SAY`.
- **2.** Before: the cursor on JUMP IN. After: on LAND, and a first ENTER moves to JUMP IN without jumping.
- **3.** Before: `YOUR SECOND JOB / SEALED DISPATCH / Another one, on the rail at the RAID ARENA`. After: `NEXT JOB / ANOTHER SEALED DISPATCH / On the rail at the RAID ARENA`.
- **4.** Before: BLUE beaten and the other eighteen hunters still on patrol. After: every hunter home, nobody after the player, and the raid writes down that the hunter on its red line was beaten, so Oak at home says `Caught you up, and lost!` rather than `A step behind you, all the way.` The two pictures look alike - the change is who is still out on the map, which the driver reads.

```sh
node tools/playtest/firstHourPolish.mjs <test-mode build url> <out dir> [--before]
```
