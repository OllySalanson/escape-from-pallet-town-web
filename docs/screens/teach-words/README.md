# The teach moment says FireRed's line and what became of the disc

When a disc is read to a Pokémon, its moment shows the Pokémon, a hit travelling along a track, and a bullseye on a wooden stake that it strikes. Under that picture the words said "CHARMANDER learned AERIAL ACE! A practice swing at the post, and it's one of its moves for good. The TM is used up." The first added sentence told the player what the picture had just shown them. The second said nothing a learned move needs saying.

Now it says FireRed's line, the move's type, and whether the disc is gone: "GEODUDE learned ROCK TOMB! [ROCK] The TM is used up." (`teachMomentBody` in `ui/teachScreen.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

TM39 ROCK TOMB is read to GEODUDE in a raid's pack, as `tools/playtest/raidPackFixes.mjs` photographs it (`5-disc-read.png`), at 1200x768 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
