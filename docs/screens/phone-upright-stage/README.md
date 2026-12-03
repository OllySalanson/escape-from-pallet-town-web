# An upright phone is filled with game, not a strip and a band

The first-hour critic (3 Dec 2026, finding 2): on a phone held upright the game was drawn about 412x290 CSS pixels across the top, with an empty band of about 255 pixels between it and the keys, on every screen of the hour.

The screen could only grow to 400x256 game pixels, the bound that keeps the camera scrolling (25 tiles across). An upright screen now takes the same 25 tiles down (`MAX_UPRIGHT_STAGE_HEIGHT` in `src/game/display/stage.ts`), still at three of the phone's own pixels to a game pixel. On a 412x915 phone the game is 360x400 game pixels, 411x457 CSS, and the band is 90 pixels; a short phone (375x667) grows only as far as the pad at its designed size allows, so the pad is never shrunk for it.

- **The raid and the harbour** show 25 rows of world rather than 16.
- **A battle** stands on the screen's foot, its text box along the bottom as FireRed's is, with the sky carried up over it (`battleCompositionOffset`, `BACKDROP_SKY`).
- **The title's town** is 26 rows deep, so it reaches the foot.
- **THE FIELD-MOVE COURSE**, a course shorter than the screen, is centred in it, on desktop too.
- **A desktop window** wider than tall is unchanged.

| | |
|---|---|
| Phone, before: title, harbour, raid, battle, field-move course | ![](phone-before.png) |
| Phone, after | ![](phone-after.png) |
| Desktop 1280x800, before (left) and after (right): a raid, the field-move course | ![](desktop-before-after.png) |

Made against `VITE_EPTW_TEST_MODE=pixels` builds of `main` and of the branch, at 412x915 at 2.625 (`tools/playtest/phone.mjs`'s `portrait`) with `tools/playtest/phoneTour.mjs`, and the harbour's minigames and the desktop raid with a driver that opens each game over the harbour (`openMinigame`) and deploys a second raid with `deploy.mjs`.
