# A status line put up on a drawn screen stands over the keys line

A screen's help bar is its help text, then any status line (gold), then the keys line that never goes (`pixelScreen`). A status put up on a screen already drawn, so that a field being typed in is not taken away (`putUpPixelStatus`, and FEEDBACK's own `say`), was appended after the keys line instead. So on pressing SEND, FEEDBACK said **Transmitting...** under its keys, where no other screen says anything. The same applied to the name screen's and a picker drag's refusals.

Both now put the line where a drawn screen has it, over the keys line. FEEDBACK uses `putUpPixelStatus` rather than a copy of it.

| | |
|-|-|
| `before-and-after-360x740.png` | FEEDBACK just after SEND on a 360x740 phone: main above, this change below |
| `before-and-after-844x390.png` | the same on a phone on its side |

These were made by a short driver. It opens FEEDBACK from the pad's envelope with a touch, taps the box, types, and taps SEND, against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`). With the lab out of reach in test mode, the screen stays on Transmitting...
