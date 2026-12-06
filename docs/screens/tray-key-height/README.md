# The tray's keys on a phone on its side

THE CHEST's THINGS tab names eight keys for the touch pad's right tray: DEX,
MAP and SAY, plus the screen's own OUT, LOCK, < TAB, TAB > and POKÉMON. On a
phone on its side (915x360) the tray has room for them only 18px tall. Their
words stayed 19px tall, so only the top half of each showed.

A tray's words already shrank to fit their keys across (`trayFontSize`). Now
they shrink to fit their height as well (`chipNeeds` in `ui/touchPad.ts`), no
smaller than the pad's small size. Every word is whole.

| Before | After |
| --- | --- |
| ![Before](before-915x360.png) | ![After](after-915x360.png) |

Made with `tools/playtest/phone.mjs <build> <dir> --device=landscape --save=<a
saved game> --steps=steps.json` on a `VITE_EPTW_TEST_MODE=pixels` build
(`--base=/`). The steps open THE CHEST and log each key's box and font size:
18px keys and 14.3px words after the fix, 19px words before.
