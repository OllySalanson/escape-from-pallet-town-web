# firstRaid.mjs fights the hunter who catches up mid-catch

`node tools/playtest/firstRaid.mjs <url> <dir> --shots --catch --home` plays a new save's first mission as a newcomer would. A new save's first raid is chased at forty seconds, so BLUE can catch up between Oak's two Pidgeys. The driver then went into BLUE's fight still out to catch. It saw his Eevee under half HP and pictured "ball-now" forty times over, choosing a BALL that a trainer fight never offers, until it gave up with "the fight stopped moving" (before). It now throws only at a wild Pokémon, so it fights BLUE to the end (after) and plays on through the catch, the mission, the result, Joy and Oak's tour.

| Before: stopped at BLUE's Eevee | After: BLUE beaten, the run goes on |
|---|---|
| ![](before.png) | ![](after.png) |

Both runs are on the same `VITE_EPTW_TEST_MODE=pixels` build. Before: exit 1 at 81s, "the fight stopped moving". After: exit 0, title to Oak's tour in 207s.
