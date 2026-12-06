# A starter's moves are never cut in two

When a ball at the RAID ARENA's rail is faced, its card says the starter's type, a note and its moves at level 5. At 1280x720, SQUIRTLE's "Lv 5: Tackle, Tail Whip" was too wide for the card. The wrap broke it after "Tail", so "Whip" stood alone on the last line: half a move's name, on the first choice the game asks for.

Now the moves line is one line where it fits. Where it does not, it goes under "Lv 5:" whole. The card asks Phaser's own word wrap whether the line fits, so the answer is right in every window and size of type. BULBASAUR and CHARMANDER fit and look as they did.

| Before | After |
|---|---|
| ![](before-card.png) | ![](after-card.png) |
| ![](before.png) | ![](after.png) |

All are 1280x720 shots from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of this branch: a new game, Oak's first line read, the player at tile 36,53 facing the right-hand ball, SPACE pressed.
