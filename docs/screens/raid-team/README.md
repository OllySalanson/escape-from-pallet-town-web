# The raid's P screen is YOUR TEAM, as its key says

In a raid, the P key's chip under the map says TEAM, every key binding calls it TEAM, and the harbour's own P screen is YOUR TEAM. The screen it opened in a raid was titled PARTY, and the pack's line for a piece of gear sent the player to "the PARTY screen", a screen no key or button names. Now the raid's screen is titled YOUR TEAM (`PartyScene.render`), and gear says "Give it to a Pokémon on YOUR TEAM." (`BagScene`), as the result screen says a catch "is on YOUR TEAM".

| Before | After |
|---|---|
| ![](team-before.png) | ![](team-after.png) |
| ![](gear-before.png) | ![](gear-after.png) |

Each is a raid on a fresh save, Oak's landing line pressed through, at 1280x800 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after): P pressed for the team screen, and for the gear a Quick Claw put in the pack, the pack opened and its cursor on it.
