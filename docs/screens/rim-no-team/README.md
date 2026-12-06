# The rim says who to pick, and where

With nobody chosen for the raid, THE RIM's red banner read like a form refusing a field: **NOBODY CAN JUMP YET: Nobody is on the bench. Choose at least one Pokémon to take into the raid.** Now it says **NOBODY CAN JUMP YET: You haven't picked a team. Pick who comes at THE BENCH.** It names the place, as the rim's Team tile already does ("pick who comes at THE BENCH"). The line beside it changes the same way:

| When | Before | After |
|---|---|---|
| Nobody picked | Nobody is on the bench. Choose at least one Pokémon to take into the raid. | You haven't picked a team. Pick who comes at THE BENCH. |
| Everyone picked has fainted | Everybody on the bench has fainted. Choose somebody who can fight, or see Joy. | Everyone you picked has fainted. Pick somebody who can fight at THE BENCH, or see Joy. |

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures were taken with a one-off copy of `tools/playtest/menuShots.mjs --raid --window=1280x800`, not committed. It walks a new save to THE RIM, then takes everyone off the team in the page (`hub.flow.togglePokemon`) and draws the rim again. The runs used `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
