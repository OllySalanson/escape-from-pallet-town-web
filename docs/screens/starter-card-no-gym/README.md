# BULBASAUR's card says what it beats, with no gym in it

At the rail, in the first minute of a new game, BULBASAUR's card said "Beats the first gym's water types". Nobody has said what a gym is by then. In the 12 Dec 2026 usability test, two of five first-hour players did not know (finding 12 of that report). It now says "Beats water types", which is true and needs no word the player has not met. CHARMANDER's and SQUIRTLE's cards were already in plain words, so they are unchanged.

| | Before | After |
|---|---|---|
| 1280x720 | ![](before-laptop.png) | ![](after-laptop.png) |
| 390x844 phone | ![](before-phone.png) | ![](after-phone.png) |

How they were made: a `VITE_EPTW_TEST_MODE=pixels` build of `main` at `f3ddabf3c` and one of this branch, each played with the AI player's hands (`tools/playtest/ai-player/act`, `EPTW_AI_BUILD=<dir>`). The steps were NEW GAME, read Oak's line, walk to tile 34,53, face BULBASAUR's ball and press. The laptop runs used `EPTW_WINDOW=1280x720`. The phone runs used `EPTW_DEVICE=iphone`, with presses on the pad's OK at 333,715, and the pictures are the DPR 3 screenshots.
