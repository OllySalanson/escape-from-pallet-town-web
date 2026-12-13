# The raid's compass is drawn round a person, never over them

Rosa, on an upright phone in the 12 Dec 2026 usability test: the compass ring
was drawn over a townsperson's sprite. The dial was already see-through over a
figure, but its rim, its needle and half its face still lay across her.

Now a person or a Pokémon standing under the dial is drawn whole. The dial
leaves out every pixel that would land on their own ink, so it reads as if they
stood in front of it. The plate beside it (here, the Poké Ball the compass is
after) is not drawn while somebody stands behind it, and comes back when they
step off.

Each picture is a new save's first raid, at night in MILLBROOK, with the player
stood on walkable ground that brings the old woman out under the dial. The
`-close` pictures are the top-right corner, four times over.

- `before-portrait.png`, `before-portrait-close.png`: `main` at 14378cb3d, a
  phone held upright (412x915 at 2.625). The rim and needle cross her dress
  and feet. The driver counts 27 dial pixels on her own ink.
- `after-portrait.png`, `after-portrait-close.png`: this change. She stands in
  front of the dial. 0 pixels on her.
- `before-window.png`, `before-window-close.png`: `main`, a 1280x720 window.
  The dial's face washes over her head and the needle crosses it: 98 pixels on
  her, 4 of them solid.
- `after-window.png`, `after-window-close.png`: this change. She is whole, and
  the plate has stepped aside while her face is behind it. 0 pixels on her.

Made with `tools/playtest/compassOverFigure.mjs <build url> <out dir>
[--device=portrait|window]` against a
`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/` build served by
`vite preview`. It prints a PASS or FAIL line from the person's own ink, read
off their frame in the page rather than asked of the game.
