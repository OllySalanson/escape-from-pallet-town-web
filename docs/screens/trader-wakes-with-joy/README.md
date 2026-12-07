# THE TRADER wakes with Joy's piece

THE TRADER stands on the lawn between BROCK'S WORKSHOP and his stock against the POKéMON CENTER's wall, at (14,33), in the Center's piece of the cloud. Nobody is out in the harbour while any of their beat is under the cloud (`BaseScene.harbourLifeOutOfTheCloud`). His one step was west to (13,33), the workshop's lane, which wakes three missions later.

So from mission 1 to mission 3, his crates, his sack and his barrel stood clear of the cloud with nobody by them. He turned up only when BROCK's piece woke.

He now steps up beside his crates to (14,32) instead, so he wakes with Joy's piece. `harbourLife.test.ts` holds every figure's beat, by day and by night, inside one piece.

Three missions home, before on the left and after on the right:

![](close-up.png)

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

## How they were made

A new save with three missions home, stood at (15,35) below the Center and photographed. A scratch driver seeds the save and starts the harbour there (`BaseScene` with `{ at }`). The builds are `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change (after). It's night on the harbour's clock in both. The close-up is 600 by 420 out of each 1200 by 768 frame, cut at (300,100) and set side by side with `ffmpeg`'s `hstack`.
