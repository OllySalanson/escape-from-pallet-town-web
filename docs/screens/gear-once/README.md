# The team screen says a Pokémon holds nothing once

The raid's YOUR TEAM screen said it twice. "Holding nothing" stood under the Pokémon's health, and straight below it GEAR said "Nothing held, and no gear in the pack." Now GEAR says only what the line above has not: "No gear in the pack." (`PartyScene.gearChips`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Each is a raid on a fresh save, Oak's landing line pressed through and P pressed, at 1280x800 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
