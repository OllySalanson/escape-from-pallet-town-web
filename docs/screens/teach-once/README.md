# The teach screen asks who learns the move once

With a disc open and nobody chosen yet, the teach screen asked its question twice and its count twice. The cards' heading says WHO LEARNS AERIAL ACE? and counts 1 OF 2 CAN. Under them the bar asked WHO SHOULD LEARN AERIAL ACE? over "1 of 2 can learn it. Choose one above - nothing is used up until you press TEACH.", and the help line under the cursor then said "Nothing happens until you press TEACH AERIAL ACE." a third time.

Now the bar asks FireRed's own question as a disc is booted up, TEACH AERIAL ACE TO A POKéMON?, and choosing a card fills it in: TEACH AERIAL ACE TO CHARMANDER?. The bar says nothing more until somebody is chosen, unless nobody can learn the move, which is news (`teachBar` in `src/game/ui/teachScreen.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the screen `tools/playtest/yourThings.mjs` photographs as `03-teach-at-home.png`: TM40 read at home from YOUR THINGS, at 1200x768, on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
