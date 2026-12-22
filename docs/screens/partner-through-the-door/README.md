# The partner follows through the door

Two reports from the usability test of 12 Dec 2026 that nobody had confirmed.

## Jo: no partner after leaving THE BOLTHOLE (reproduced, fixed)

Through a door, the partner comes along behind the player, and the player's first step is what brings it out. Jo came out of THE BOLTHOLE and stood on its step through Oak's "free to explore", so BULBASAUR was gone the whole time. The same thing happened inside, on the mat. Now a player who stands still for `PARTNER_THROUGH_THE_DOOR_MS` (0.4 s) sees it walk out of their tile to their side, fading in as it goes, as its tuck-in does in reverse. A player who walks on at once still has it appear behind them on the tile they leave.

| | Laptop, 1280x720 | Phone, upright |
|---|---|---|
| Before, 2 s after coming out | ![](before-laptop-out.png) | ![](before-phone-out.png) |
| After | ![](after-laptop-out.png) | ![](after-phone-out.png) |

Inside, on the mat: before ![](before-laptop-in.png) after ![](after-laptop-in.png)

## Nia: BLUE's dropped pack showed no panel (not reproduced in the game)

One SPACE facing a beaten hunter's bag opens its panel (`bag-one-space.png`). Nia's AI driver pressed SPACE, saw no logged event because a panel is not one, and pressed SPACE again. That second press is SPACE ALL: it took everything and closed the panel (`bag-second-space.png`) before the driver took its picture. The fix is in the driver: `tools/playtest/ai-player/game.mjs` now stops at an opened search panel.

## How they were made

- Partner: `tools/playtest/ai-player/act start --persona=first-hour-critic --storage=<Jo's storage.json>` with `EPTW_WINDOW=1280x720` or `EPTW_DEVICE=portrait`, then CONTINUE, `walk 37 35`, `press ArrowUp`, `wait 2`, `shot`, `walk way out`, `wait 2`, `shot`. The before pictures are from a build of `main` and the after pictures from `--rebuild` on this branch.
- Bag: `tools/playtest/hunterBag.mjs`, changed to step towards the bag and press SPACE once, then a second time, against a test-mode build.
