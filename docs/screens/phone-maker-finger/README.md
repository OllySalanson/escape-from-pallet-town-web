# MAKE A MAP paints under a finger on a phone

On a phone, MAKE A MAP's PAINT tool said "Paints the ground under the pointer." A phone has no pointer, and the line below it already says TAP. The touch pad's words (`touchWording`, `src/game/input/touchWords.ts`) now say "under your finger" there, and in the picker's "Takes the ground under your finger as your brush." A keyboard and mouse keep "pointer".

| | |
|-|-|
| `before-360x740.png` | main, a 360x740 phone: the help under the map |
| `after-360x740.png` | the same, with this change |

Both were made with `node tools/playtest/makerFingers.mjs <url> --device=narrow --shots=<dir>` against a `VITE_EPTW_TEST_MODE=pixels` build, from its `1-before.png`, cropped to the help line. Its ten touch checks all pass.
