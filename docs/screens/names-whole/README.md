# A row never breaks inside a name

The dialogue box wrapped a whole word at a time, wherever the row ran out, and a place's name broke in two: the gardener's "I left it by the beans at THE / KITCHEN GARDEN." and the reader's "He never brought it back from THE / HERMIT'S GLADE.". The box now keeps a name in capitals, and the THE before it, on one row, and writes those rows out. Where keeping a name whole would take a line another row, it breaks as before.

| Before | After |
|---|---|
| ![](before-gardener.png) | ![](after-gardener.png) |
| ![](before-reader.png) | ![](after-reader.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=7` and `--mission=8`, whose last beats walk to the next keeper, against `VITE_EPTW_TEST_MODE=pixels` builds of main this morning (before) and of this change (after). The before frames were taken at a later hour of the harbour's day, so they are darker.
