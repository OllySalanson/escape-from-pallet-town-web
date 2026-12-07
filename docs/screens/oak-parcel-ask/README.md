# Oak asks for his PARCEL as a giver names their own

Mission 2 ends with Oak stopping at the lab door: "Wait! My Mart parcel's lost in MILLBROOK." "Mart" named a shop in neither case the game writes one in (FireRed's POKé MART, the vale's Poké Mart), and the thing on his ribbon is OAK'S PARCEL. He now says "Wait! My PARCEL's lost in MILLBROOK.", as every giver names their own thing ("my PARCEL", `errandThingSaid` in `hub/errands.ts`).

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=2` against `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after).
