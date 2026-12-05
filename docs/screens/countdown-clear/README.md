# The countdown stands clear of the ready plate

POKéMON JUMP stands ready for a moment before it starts. A plate says who plays, with a bar under it running down, and the big 3, 2, 1 counts beside it. The count was drawn at 55% of the screen's height, under the plate. The plate reaches past that, so on a computer only the top of the digit showed, a dark notch on the bar, and on a phone the bar cut through the 3. While the plate is up, the count now stands just under the bar wherever the plate would cover it. When play starts it goes back to where the game shows the rest of its words. BERRY PICKING draws its count the same way and is given the same rule.

- `before-1280x720.png` and `before-phone-small.png`: `main` at `bffa8cf41`.
- `after-1280x720.png` and `after-phone-small.png`: this branch.

The 1280x720 pictures are `07-countdown.png` from `node tools/playtest/gameCorner.mjs "http://localhost:<port>/?testmode=pixels" <out> --window=1280x720`, stopped after that picture. The phone pictures are `ready.png` from `node tools/playtest/minigameTouch.mjs "http://localhost:<port>/?testmode=pixels" <out> --phone=small`. Both ran against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`).
