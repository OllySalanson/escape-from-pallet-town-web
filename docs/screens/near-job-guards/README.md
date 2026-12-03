# A new save's first jobs keep out of a strong guard's reach (first-hour playtest, 3 Dec 2026)

This is finding 1 of the first-hour playtest of 3 Dec 2026. On both desktop and
phone, a new save's second raid sent its team down a road to ORCHARD TERRACES.
The job was the sealed dispatch at THE DUCK HIDE (77,240), banked by PICKERS'
PATH. On that road a level 9 Doduo guards the APPLE CART. Its reach (223-225,
204-206) covers row 204, where the compass's road runs between a house wall and
the cart. The team was a level 6 starter and a level 2 Pidgey. Both runs walked
into the Doduo.

The near jobs already kept their roads off tall grass whose wild Pokemon are
above level 6 (`NEAR_JOB_TOP_WILD_LEVEL`). Guards were not counted. Now every
guard above that level counts too, with all the tiles it reaches
(`nearJobGuardReaches` in `src/game/objectives/standingBoard.ts`), so the board
deals the near jobs on roads that keep clear of them. The same case at 77,240
now goes out by DEER GAP, and Oak's call says so.

| | Before | After |
|---|---|---|
| Desktop, 1280x800 | ![](before-desktop.png) | ![](after-desktop.png) |
| Phone (portrait) | ![](before-phone.png) | ![](after-phone.png) |

| After: the job banked by DEER GAP, with no Doduo on the way |
|---|
| ![](after-desktop-banked.png) |

The before pictures are the playtest's own (`d18-doduo-guard`,
`m12-doduo-again`). The after pictures come from a test-mode build of this
branch (`VITE_EPTW_TEST_MODE=1 npx vite build`), driven by
`tools/playtest/ai-player/act` (`--persona=first-hour-critic`, with
`EPTW_DEVICE=portrait` for the phone). The save is the playtest's own after its
first raid: one job banked, a level 6 Bulbasaur and a level 2 Pidgey. On
desktop the run walked the compass to the case in 114 steps. It met one wild
Pidgey and the hunter, and banked the job at DEER GAP with 2:36 left. The phone
picture is shown at half size.
