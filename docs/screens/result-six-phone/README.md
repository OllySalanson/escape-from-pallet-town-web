# A team of six on a raid's result, on a narrow phone

A raid that gets out stands its team in a line beside the pack and the chest. A line too long for
the room closes up, each Pokémon a little in front of the next, but never closer than 24 game
pixels of each in view (`matesOverlap`). A team of six on a 360-wide phone was still too long
closed up that far, and the scene, centred, stood off both sides of the stage: the pack cut off at
the left edge and BUTTERFREE's wing at the right. Now the gap between the pack and the chest, which
things fly across, gives way first, by as much as the team is short of room, down to 8 game pixels
(`haulGap` in `ExtractionScene.ts`, `--haul-gap` in `style.css`). A flown thing still lands in the
chest's middle.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with `tools/playtest/resultMoment.mjs <test-mode build dir> <dir> --phone=narrow` (its phone
option comes with #1401), the six result on a 360x740 phone, against a `VITE_EPTW_TEST_MODE=pixels`
build without this change (before: "drawn off the stage: moment-haul, moment-mate") and with it
(after: nothing off the stage). Cut to the team's band at half size.
