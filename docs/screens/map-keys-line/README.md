# THE MAP keeps a keys line

Every screen keeps one keys line along its foot (the navigation audit's rule 9),
but THE MAP named only its Z, in its title bar, and never how to leave it or
that the arrows pan (before).

Now a keys line runs along the foot in the same dark strip and light keycaps
as every pixel-ui screen (`chartKeysLine` in `src/game/ui/MapScreen.ts`). It
says what the map can do as it is: close up, `ARROWS move · Z whole · ESC back`;
whole, `Z closer · ESC back`; a place too small to zoom, `ESC back`.

| Before | After, whole | After, close up |
|---|---|---|
| ![before](before.png) | ![after whole](after-whole.png) | ![after close](after-close.png) |

Made at 1280x720 with `tools/playtest/ai-player/act` on a test-mode build:
M in the harbour, then Z.
