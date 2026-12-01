# A new game starts at THE RAID ARENA's rail

The captain's pick of the first-hour plan (30 Nov 2026): the town starts under the portal's cloud with Oak's Lab in it, so a new game can no longer begin at Oak's table. Oak brings the three Poké Balls to the rail of the great hall instead, where the runner meets the fence, and the partner is chosen with the pit in front of you. The rules are `src/game/base/starterTable.ts` and the hall's own room (`buildArenaHall` in `src/game/base/rooms.ts`).

| | Before | After |
|---|---|---|
| The first screen | `before-new-game.png`: Oak in his lab, the balls on his table | `after-new-game.png`: Oak at the rail, the balls on its ledge, the vale below |
| The question | `before-the-question.png` | `after-the-question.png`; `after-the-question-640x480.png` is the smallest stage |
| Just after the choice | `before-chosen.png`: out in the yard, the Arena a walk away | `after-chosen.png`: at the rail with the partner, one SPACE from the jump |

Two faults the move showed up, both fixed here:

- **The first words were seated off last frame's view.** Phaser works a camera's `worldView` out as it draws, so a box said in `create()` was seated against wherever the camera was before it was placed, and Oak's first line at the rail came down over the player. `BaseScene` now brings the view up to date once the camera is placed.
- **The picture card and the question met.** While a new game chooses, the hall's camera lifts the player by half the dialogue box's band, so the box goes along the foot as FireRed's does, with the ball's picture in the top corner and the player clear of both. The card is 116 pixels wide so no starter's lines wrap past five rows: at 92 the tallest card ran four pixels under the box on a 240-pixel stage (it did in the lab too). `tools/playtest/starterBalls.mjs` now fails a card or a player under the question.

## How they were made

On test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build`), one of `main` at `835a38fe` and one of this branch, each served under `/escape-from-pallet-town-web/`:

- the first screen, the question and just after the choice: `node tools/playtest/firstRaid.mjs <url>?testmode=pixels <dir> --port=<cdp> --shots` (shots 02, 04 and 07; `main`'s own copy of the driver, with the same fix to answer the jump question at once);
- the smallest stage: `node tools/playtest/starterBalls.mjs <url>?testmode=pixels <dir> --port=<cdp> --window=small` (`small-04-the-question.png`).
