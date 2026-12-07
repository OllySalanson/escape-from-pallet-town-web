# A keeper names their place once

Three keepers' asks said one place two ways in two boxes back to back, the shape Oak's own ask was cut from on 6 Dec ("A parcel for me never made it from Millbrook." then "It's somewhere in MILLBROOK."):

- Joy: "Our MEDICINE BAG went out to MILLBROOK and never came home." / "It's lying out there somewhere in the village."
- BROCK: "My tools are in BROCK'S CRATE, stencilled PEWTER, up at the quarry." / "It's up in GREYSTONE PEAKS. Heavy, mind."
- The S.S. ANNE's captain: "THE WRECK was my first ship. Her log went down with her." / "It's still out at THE WRECK."

Each now says the place once, in the last line, which is the one said again from where the player fell while a lost raid's bag holds the thing (`saidWhereItIs`):

- Joy: "Our MEDICINE BAG went out on a call and never came home." / "It's lying out there somewhere in MILLBROOK."
- BROCK: "My tools are in BROCK'S CRATE, stencilled PEWTER." / "It's up at the quarry in GREYSTONE PEAKS. Heavy, mind."
- The captain: "My first ship went down, and her log with her." / "It's still out at THE WRECK."

| Before | After |
|---|---|
| ![](before-joy-1.png) | ![](after-joy-1.png) |
| ![](before-joy-2.png) | ![](after-joy-2.png) |
| ![](before-brock-1.png) | ![](after-brock-1.png) |
| ![](before-brock-2.png) | ![](after-brock-2.png) |
| ![](before-captain-1.png) | ![](after-captain-1.png) |
| ![](before-captain-2.png) | ![](after-captain-2.png) |

Taken against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). Joy and BROCK at their shores by a one-off driver made of `tools/playtest/harbourCloud.mjs`'s stepped helpers (a save whose keeper's bank is next under the cloud, their thing not yet found, walked beside them over the scene's own collision and spoken to); the captain on the long pier by a copy of `tools/playtest/harbourFavours.mjs` that photographs each line it reads. `harbourFavours.mjs` and `veteranHome.mjs` pin the new words.
