# THE CONSOLE on a phone asks for a name before a game, not after it

The phone hunt, 6 Dec 2026: PALLET BLOCKS asks a player with no name to TYPE YOUR NAME when a game
ends on a top score. On a phone no letters reach the game there, so BACK skipped it and the score
went on no board. The game is vendored (`src/game/console/vendor/`, fetched, never edited), so
the fix is in the GAMES menu around it.

Now a phone with no name kept that taps PLAY gets the menu's own name box first, a real text field
the phone's keyboard comes up for, with "A name first, so a top score goes on the boards. Cancel
plays without one." Once the name is kept, or the box put down, the game starts. A phone with a
name, and any keyboard player, goes straight in as before.

| Before: PLAY tapped on a phone with no name went straight into the game | After: PLAY tapped asks for the name first |
| --- | --- |
| ![](before-games-360x740.png) | ![](after-play-tapped-360x740.png) |

Made on a 360x740 phone emulated by `tools/playtest/phone.mjs` against a `VITE_EPTW_TEST_MODE=pixels`
build. A throwaway driver opened THE CONSOLE over the title, which is why the title shows between
its panels (in the house it stands over the paused house), and tapped PLAY. On `main` the game
started at once; with the change the name box opened and the game waited.
