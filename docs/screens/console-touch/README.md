# THE CONSOLE on a phone

On a phone, PALLET BLOCKS played full-window over everything, the touch pad
included. A phone sat at its title with no way to choose PLAY or EXIT, and
nothing led back to the house but reloading the page. The game listens for
keys and nothing else.

Now, played by touch, the game sits on the game's canvas
(`console/consoleSeat.ts`) and the touch pad stands round it as it does round
any screen. The pad's keys press at the focused element, which is the game:
the d-pad moves and turns, OK starts and drops, BACK pauses and, on the title,
leaves. While a game is up the tray puts the harbour's keys away (under the
game they opened screens nobody could see) and offers the game's own HOLD. The
GAMES menu's help says the pad's words. With a keyboard nothing changes.

| Before | After | After, paused by BACK | After, on its side |
| --- | --- | --- | --- |
| ![Before](before-360x740.png) | ![After](after-360x740.png) | ![Paused](after-paused-360x740.png) | ![Landscape](after-915x360.png) |

Made with `tools/playtest/phone.mjs <build> <dir> --device=narrow
--save=<a saved game> --steps=steps-upright.json` (and `--device=landscape`
with the taps given as `.tp-ok` and `.tp-back`) on `VITE_EPTW_TEST_MODE=pixels`
builds (`--base=/`). `steps-exit.json` walks the title's cursor to EXIT on the
d-pad and presses OK: the house comes back with its keys on the tray.
