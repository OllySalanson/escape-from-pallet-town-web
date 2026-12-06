# THE MAP's keys line on a phone

On a phone THE MAP's keys line read `closer · BACK back`. The word "closer" had no key a thumb could press, and the pad's BACK was said twice. The tray had no button for the zoom either, so the only way to zoom was the small CLOSER tag in the bar.

Every other screen's keys line carries the line it was written from (`data-keys`, as `pixelScreen` writes it). That is what lets the touch pad say the line whole and put the line's letter keys on its tray. THE MAP's line now carries it too: it reads `[CLOSER] · BACK`, the tray offers CLOSER, and once tapped both turn to `D-PAD move · [WHOLE] · BACK` and WHOLE.

| | |
|-|-|
| `before-360x740.png` | main: `closer · BACK back`, no zoom key on the tray |
| `after-360x740.png` | `[CLOSER] · BACK`, CLOSER on the tray |
| `after-closer-tapped-360x740.png` | CLOSER tapped: the map zoomed in, `D-PAD move · [WHOLE] · BACK`, WHOLE on the tray |
| `after-844x390.png` | an iPhone held sideways, CLOSER over the right thumb (shown at half size) |

Made against a `VITE_EPTW_TEST_MODE=pixels` build: `node tools/playtest/menusAudit.mjs <url> <out> --phone=narrow --fit --only=the-map` (and `--phone=iphone-landscape`). The tapped shot came from a short driver that opens THE MAP at base and taps the tray's `KeyZ` chip with `touchTap`. The two 360x740 shots are cropped to the foot of the screen.
