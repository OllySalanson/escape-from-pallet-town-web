# The frame at 1x: its buttons and its red line

In a window as small as 915x412 the game stands at 1x, 400x256 in the middle, with 250 pixels of margin each side and no controls bar. The frame round it had two faults there:

- **No FULL SCREEN, SETTINGS or HELP.** A frame button was at most 14 game pixels, which at 1x is 14 CSS pixels, under the 24-pixel floor for a target. Its column also had to start level with the game's top, 78 pixels down, which left too little room above the FEEDBACK tab. There was no way to either screen. A button may now be as big as the floor asks, and the column starts at the window's top when level with the game leaves it no room.
- **No red line.** The game's own two-pixel frame (`#app`, and `#screens` under a menu) covered the ring's first ink and its red, which are a game pixel each. That frame is now no wider than one game pixel while the ring is drawn round it. At 2x and up nothing changes.

- `before-915x412.png`: `main` at `8d982a751`.
- `after-915x412.png` and `after-915x412-settings.png`: this branch, with SETTINGS opened by the frame's own button.

All three were made with `node tools/playtest/menusAudit.mjs http://localhost:<port>/ <out> --window=915x412 --only=settings,help` against a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`). On `main` it fails both screens, because it finds no way to open them. On this branch it passes. At 1280x720 it passes on both.
