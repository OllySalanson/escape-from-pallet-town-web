# Oak's key in the frame says OAK

Five new players tried the first hour on 12 Dec 2026. All four on a laptop missed
Oak's wireless. When the hunters came out, a small gold square with a radio mast
lit up in the frame at the window's right edge. They took it for a yellow warning
sign ("Pat would not dare click it"), and none of them opened the wireless. On the
phone the pad's key said OAK, and the player tapped it and loved it.

Now the frame's key reads like the controls bar's tile for Oak does: the mast,
the word OAK and its key, O. Down the frame's column (1280x720, 1366x768) it is
two buttons tall, with the mast, then OAK, then the O key. Along a row (a narrow
window) or over the game's corner (1024x768) it is three buttons wide, with the
O key, the mast and OAK side by side. Where the column has no room for more, it
stays one square with the mast alone, as before. It still shows only while Oak
rings, its place is kept when he does not, and a click still answers him as O does.

- `before-1280x720.png`, `before-1280x720-corner.png`: the mast alone under HELP.
- `after-1280x720.png`, `after-1280x720-corner.png`: the mast, OAK and the O key, under HELP.
- `after-1024x768-corner.png`: left of SETTINGS over the game's corner. The before
  is `docs/screens/oak-ring-frame/after-1024x768-corner.png`.
- `after-390x844-corner.png`: the row above a narrow window's game.
- `before-phone.png`, `after-phone.png`: the phone's pad, which already said OAK, is unchanged.

Made with a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`, served by `vite preview`):

    node tools/playtest/oakWireless.mjs <build url> <out> --window=1280x720 --hunter=4
    node tools/playtest/oakWireless.mjs <build url> <out> --window=1024x768 --hunter=4
    node tools/playtest/oakWireless.mjs <build url> <out> --window=390x844 --hunter=4
    node tools/playtest/oakWireless.mjs <build url> <out> --phone=portrait --hunter=4

Each picture is `t3-ring-lit.png`. The corner pictures are its top right, four
times up (ffmpeg `crop`, then `scale` with `flags=neighbor`).
