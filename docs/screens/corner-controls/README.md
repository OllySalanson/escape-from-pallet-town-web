# SETTINGS and HELP over the game's corner, where the window has no margin

In a 4:3 or 5:4 window - 1024x768, 1280x960, 1280x1024, 1600x1200 - the game
fills the window at its zoom, so there is no room for the controls bar and no
margin for the frame's buttons. No key opens SETTINGS or HELP, so nothing in
play led to either. Now the two stand over the game's own top-right corner,
24 CSS pixels each (the web's floor for a target), a game pixel in from the
ring, under every menu. The captain chose this over drawing the game a zoom
step smaller.

The game keeps that corner clear. At 1024x768 the raid's clock stood under the
buttons, so the clock (with the compass under it) and a dialogue box seated at
the top now stand below them, only in such a window (`display/cornerReserve.ts`).

| Picture | What it shows |
|---|---|
| `yard-1024x768-before.png` | The harbour on main: no way to SETTINGS or HELP |
| `yard-1024x768-after.png` | The same, with the two in the corner |
| `raid-1024x768-clock-not-moved.png` | A raid with the buttons but before the clock made way: they sat on its frame |
| `raid-1024x768-after.png` | A raid as shipped: the clock below the buttons |
| `settings-1024x768-after.png` | SETTINGS opened from its button; the screen's title bar covers the corner |
| `boxes-main.txt`, `boxes-this-change.txt` | The canvas, ring and frame buttons, in CSS pixels, at 1280x720, 1366x768, 1920x1080, 390x844, 844x390 and 1024x768 on main and with this change: only 1024x768 differs |

All made against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`, `vite
preview`). The yards and the boxes come from `tools/playtest/menusAudit.mjs
<url> <out> --window=WxH --fit --veteran --only=harbour-yard`, with a line
added after its shot to print each box. The raids come from
`tools/playtest/raidCompass.mjs --only=first`, its window set to 1024x768. The
SETTINGS picture comes from `menusAudit.mjs --window=1024x768 --fit --veteran`,
which now opens SETTINGS and HELP there (it failed both on main).
