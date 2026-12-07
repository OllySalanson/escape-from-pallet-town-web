# Joy names your Pokémon in capitals

Nurse Joy's heal question named the Pokémon in sentence case, "Shall I heal Charmander? It's on the house!", the one box at base that did, often straight after Oak's "Let's get CHARMANDER to JOY." It now says "Shall I heal CHARMANDER? It's on the house!", as `docs/agents/harbour.md` already gave it, and her line about a Pokémon out on a raid in another window names it the same way (`hub/centerCounter.ts`). Her talk stays unnamed, as every keeper's does in their own room and as FireRed's nurse's does.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after), by a one-off driver made of `tools/playtest/errands.mjs`'s room walker: a save home from two raids with CHARMANDER scratched and today's free heal unspent, walked into the Pokémon Center and onto the mat, SPACE past her greeting.
