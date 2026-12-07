# No dead CONTINUE on a fresh title

The first screen a new player ever sees should offer one thing: NEW GAME.

![Before and after at 1280x720: the grey CONTINUE / NO SAVED GAME slab is gone, and NEW GAME is the top choice](before-after-1280x720.png)

![Before and after on a 390x844 phone](before-after-phone.png)

Before, the biggest thing under the name was a grey, dead CONTINUE slab that
said NO SAVED GAME. That was the Unity tutorial's "Continue greyed out", and it
put a "not for you yet" above the choice the newcomer came for. FireRed's title
offers no CONTINUE before there is a save, so now neither does this one: NEW
GAME is the top choice, with the cursor on it, and the menu sits centred under
the name.

A save that exists keeps CONTINUE, with whose game it is
(`5 POKÉMON · 2 BADGES`). A save the loader cannot read keeps its dim CONTINUE
row too, because SAVE UNREADABLE is news about the player's own game
(`docs/screens/title-menu/`).

## How it was made

`?testmode=pixels` builds of `main` at 7ed2eb13d (before) and of this branch
(after), served with `python3 -m http.server`. Storage was cleared, the title
loaded and 240 frames were stepped before each screenshot, at 1280x720 and
390x844. The 1280x720 pair is the game's own pixels doubled; the phone pair is
cropped to the stage.
