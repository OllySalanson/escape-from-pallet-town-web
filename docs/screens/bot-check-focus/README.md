# After the bot check, PALLET BLOCKS still has the pad

A score sent from THE CONSOLE asks the bot check first. When Turnstile has to ask, it draws a card over everything. On a phone the thumb that answers it taps the card, which takes the focus from the game, and the card going left the focus on nothing. The touch pad presses its keys at whatever has the focus, so after the check the d-pad, OK and HOLD went nowhere and the game's footer said **CLICK HERE TO PLAY** - on a phone, under a pad that could not reach it.

Now the check gives the focus back to what had it when it began (`focusKeptThroughTheCheck` in `maker/playerSignIn.ts`), unless the player has moved it on to something of their own.

| Before | After |
| --- | --- |
| ![Before](before-360x740.png) | ![After](after-360x740.png) |

Both are a 360x740 phone at PALLET BLOCKS' GAME OVER, just after the check was answered: before, the footer asks for a click; after, it names the keys, because the game has the focus again.

Made by a short driver against a test-mode build: it names a player, starts PALLET BLOCKS with the pad's OK, drops pieces until the game ends, taps the check's card with a touch as a thumb does, and answers it from a stand-in Turnstile that always asks.
