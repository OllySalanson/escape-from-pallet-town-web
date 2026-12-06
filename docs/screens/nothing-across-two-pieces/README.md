# Nothing stands across two pieces of the cloud

The cloud over THE HARBOUR is fourteen pieces, and each one wakes with its own mission home. A shut piece is drawn over everything, figures and planted things alike, while its spill over woken ground is cut round what stands in it (`docs/screens/standing-out-of-the-cloud/`). So a planted thing that stands across a woken piece and a shut one is cut in two on a straight line, and its shut half is lost in the cloud. Four did:

- THE MAST, BY THE BOLTHOLE: HARBOUR SQUARE on its left, THE GREEN on its right.
- The second healing machine's tent, IN THE CLEARING: OAK'S LAB and BROCK'S WORKSHOP.
- The first machine's canopy, BESIDE THE DAY-CARE: THE GREEN and THE GREAT LIBRARY.
- The red rowing boat moored at the long pier's quay wall: BILL'S COTTAGE and THE LONG PIER.

Each lot now lies wholly in one piece: the one whose ground it stands on (`CLOUD_BANKS` in `base/harbourCloud.ts`). The tree behind PIER SQUARE's benches was the fifth, and has its own change. `harbourCloud.test.ts` now asks every planted thing in every place it can be built, and finds none across two. A jetty runs out into the cloud as a floor does, so it is left alone.

Before on the left, after on the right:

| | |
|---|---|
| The mast, two missions home | ![](mast-close-up.png) |
| The canopy, eight missions home | ![](stall-close-up.png) |
| The tent, three missions home | ![](tent-close-up.png) |
| The boat, six missions home | ![](boat-close-up.png) |

## How they were made

Each picture is a new save with that many missions home and every build (the mast, both healing machines, the first moved BESIDE THE DAY-CARE), stood on a tile beside the thing and photographed. A scratch driver seeds the save and starts the harbour there (`BaseScene` with `{ at }`). The builds are `VITE_EPTW_TEST_MODE=pixels` builds of `main` with #1509 merged (before) and of this change on top of that (after). It's night on the harbour's clock in each.

The crops are 480 by 360 out of the 1200 by 768 frame. They are cut at (380,120) for the mast and the canopy, (160,0) for the tent and (380,340) for the boat, and set side by side with `ffmpeg`'s `hstack`.
