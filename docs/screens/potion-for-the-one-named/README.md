# The Potion goes where Oak says

Oak's line is gone since 22 Dec 2026 (`docs/screens/hurt-partner/`); the pack's list still opens on the first hurt in the team, who walks at the player's heel.

After the first raid's catch, with the starter hurt, Oak says:

> OAK: CHARMANDER is worn out! Open your PACK (B) and give it a POTION before the next fight.

The pack's "USE POTION ON" list opened on the PIDGEY just caught (1/13 HP), not on CHARMANDER (8/18). A newcomer doing as told, B then ENTER then ENTER, spent the Potion on the bird.

There were two rules:
- Oak named the first Pokémon below half HP in the team (`fieldHealHint`).
- The list opened on the most hurt by share (`firstTargetFor`).

They agreed while only one Pokémon was below half. Now both ask `whoToHealFirst`: the first below half in team order, who fights next, and with nobody below half the most hurt.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

`cards.png` is the two cards up close, before over after. Before, the cursor (the white inner frame) is on PIDGEY. CHARMANDER's card is lit only because the mouse pointer rested on it, and pointing never moves the cursor. After, the cursor is on CHARMANDER.

Both are 1280x720 shots from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of this branch: a new game with CHARMANDER, the PIDGEY worn down and caught, CHARMANDER below half, then B and ENTER on POTION. The after run used GROWL until the PIDGEY's TACKLEs brought CHARMANDER to 6/18, so the same case came up.
