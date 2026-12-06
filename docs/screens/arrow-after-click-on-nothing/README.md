# An arrow after a click on nothing brings the cursor back

On SETTINGS (and on every pixel-ui screen), a click on the floor between the
panels left no control focused: no row was lit (before). The next arrow then
moved from nowhere to the screen's first control, the close button, so ENTER
after it shut the screen instead of changing the row the player had been on.

Now an arrow with no cursor on the screen brings it back to the control it was
last on (`returningCursorIndex` in `src/game/ui/spatialFocus.ts`, asked by
`MenuOverlay.moveCursor`). After: the cursor was on MAP TOOLTIPS, the floor
was clicked, and DOWN put it back on MAP TOOLTIPS.

| Before: clicked on nothing, no row lit | After: DOWN brings the cursor back |
|---|---|
| ![before](before.png) | ![after](after.png) |

Made at 1280x720 with `tools/playtest/ai-player/act` on a test-mode build,
the clicks by CDP mouse events: the gear button, DOWN, a click at 640,400,
DOWN.
