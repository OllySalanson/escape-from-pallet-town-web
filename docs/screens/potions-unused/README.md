# What beat you? You never used your 2 Potions.

A raid lost in a fight with healing medicine still in the pack ends its result plate on "What beat you?" and the medicine. That said "2 POTIONS never used.": a fragment that did not answer its own question, and Potions in capitals one line under "You lost PIDGEY and 2 Potions.", where the report names things in sentence case on purpose. It now answers: "What beat you? You never used your 2 Potions.", and for more than one kind "You never used your 3 Potions or your Super Potion." (`unusedMedicineLine` in `run/extractionReport.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The reports are the game's own: a one-off copy of `tools/playtest/clockLossReport.ts` lost a raid in a fight with BULBASAUR the partner and a PIDGEY, both fainted, and two Potions unused, and wrote `buildExtractionReport`'s report without this change (before) and with it (after). `tools/playtest/clockLossShots.mjs` photographed each on a `VITE_EPTW_TEST_MODE=pixels` build's result screen. Only the plate's last line is this change; the partner's line above it is #1556's.
