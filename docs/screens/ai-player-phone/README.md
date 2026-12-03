# The AI player on a phone

`EPTW_DEVICE=portrait` plays the AI playtester's run on a portrait phone
(`tools/playtest/phone.mjs`'s `DEVICES`: 412x915 at a pixel ratio of 2.625, with
touch), so the game is on its touch pad, and `act tap <x> <y>` is a finger at a
CSS pixel.

1. `EPTW_DEVICE=portrait node tools/playtest/ai-player/act.mjs start --persona=newcomer --rebuild`, then `act shot`: the title on a phone, its keys line saying `D-PAD CHOOSES · OK SELECTS`.
2. `act tap 351 773` (the OK button), then `act shot`: a new game, Oak at the rail.

| The title on a phone | After tapping OK |
|---|---|
| ![](1-title-on-a-phone.png) | ![](2-after-tapping-ok.png) |

Before this, `act.mjs` had no `EPTW_DEVICE` and no `tap`: a phone could only be judged with a patched copy of it.
