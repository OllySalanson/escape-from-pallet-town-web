# BROCK says who took his crate, and the first words on landing say why

From the non-gamer playtest of 22 Dec 2026.

| | Before | After |
|---|---|---|
| BROCK asks for his crate | ![](brock-before.png) | ![](brock-after.png) |
| The first box of the first raid | ![](landing-before.png) | ![](landing-after.png) |

OAK's signposts came in the box after BROCK's. They wait now until the crate is home and the workshop is open (`base/oakEscort.ts` `oakGoodbye`).

Taken by `tools/playtest/oaksTour.mjs --mission=3` and `tools/playtest/firstRaid.mjs` at 1280x720 on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change (after).
