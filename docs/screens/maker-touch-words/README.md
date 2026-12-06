# MAKE A MAP on a phone

Opened on a phone, MAKE A MAP said "Drawing needs a mouse or trackpad. Keys
pick a tool: B R F I V X." under its tools. A finger draws on the map as a
mouse does: a tap paints, and a drag paints a stroke. A phone has none of
those keys either. The keys line said "CTRL+Z undo", and each tool's help
ended "Key: B.", UNDO's "Ctrl+Z." and each zoom's "Ctrl and the mouse wheel
zoom about the pointer."

Now, while the game is played by touch (`input/touchWords.ts`), the note says
"A finger draws: tap the map, or drag a stroke.", the keys line drops the
CTRL chord (UNDO is a button on the screen), and a sentence that only names a
key for a button beside it goes. The shorter note also lets the first brush
show under the tools on a small phone.

| Before | After |
| --- | --- |
| ![Before](before-375x667.png) | ![After](after-375x667.png) |

Made with `tools/playtest/phone.mjs <build> <dir> --device=small
--save=<a saved game> --steps=steps.json` on `VITE_EPTW_TEST_MODE=pixels`
builds (`--base=/`), a 375x667 iPhone: the title's MAKE A MAP tapped, then a
tool. The before was `main`; it was tapped on BRUSH, the after on FILL.
