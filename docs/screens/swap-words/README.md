# The partner swap says what goes once

A new save's partner can be swapped for another starter while it is the only
Pokémon at base: C on its card in YOUR THINGS' POKÉMON tab. The screen said the same warning
three times and said one thing that was not true:

- the brief asked "Swap Charmander (Lv 5) for another starter, just as hurt?"
  over a partner at full HP, and added "Charmander goes for good.";
- with the cursor on SWAP FOR BULBASAUR, the help line said "You will be asked
  once more before anything is released.", the screen talking about itself
  (the workshop's builds said the same until 6 Dec 2026);
- the question SWAP opens said "This cannot be undone. It is gone for good."

Now the brief asks "Swap Charmander (Lv 5) for another starter?". The bar
under the cards already shows what the new one arrives as, hurt or not. SWAP's
help says what the press does: "Swap Charmander for Bulbasaur. Nothing changes
until you say yes.", as the workshop's does. The question says what goes once,
as a trade of THE TRADER's asks it: "Charmander won't come back."

| | Before | After |
|---|---|---|
| The cursor on SWAP | ![](before-1-swap.png) | ![](after-1-swap.png) |
| The question it opens | ![](before-2-armed.png) | ![](after-2-armed.png) |

## How they were made

On test-mode builds (`VITE_EPTW_TEST_MODE=pixels`) of main and of this branch,
at 1280x800, with the loop paused and stepped. A new save takes Charmander off
the rail (`takeStarterForDriver`, as `tools/playtest/deploy.mjs` does). Then the
hub is started on the swap screen, as `tools/playtest/starterBalls.mjs` does.
Down moves the cursor to SWAP FOR BULBASAUR for the first picture, and ENTER
opens the question for the second.
