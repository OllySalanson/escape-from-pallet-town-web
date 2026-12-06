# THE DERBY's standings fit their window

The column down the right of THE DERBY was a fixed 88 game pixels. Its words stand 9 in from the column's left edge, which leaves four pixels of paper inside the window's line. The longest standings line, "4 TESS-SWIMS", is about 74 pixels wide. At 88, that line ran into the window's right-hand line. It does this at every window size, and it shows most on a phone, where the stage is drawn at its smallest.

The column is now as wide as the field's longest line needs (`derbySideWidth`). That line is measured over every runner in every place, so it keeps four pixels of paper on its right as on its left. The column is never narrower than 88. With today's regulars it is 92, so the track gives up 4 pixels.

| | |
|-|-|
| `before-360x740.png` | main, a 360x740 phone: "4 TESS-SWIMS" against the window's edge |
| `after-360x740.png` | the same phone: "3 TESS-SWIMS" with paper either side |
| `after-844x390.png` | an iPhone held sideways (at half size) |

These were made with a short driver that opens THE DERBY over the harbour (`BaseScene.openMinigame('derby')`) in a `phone.mjs` device. It presses the pad's OK, steps the game on about six seconds, and photographs the race. The shots are cropped to the stage.
