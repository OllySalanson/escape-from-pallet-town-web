# A tap on the raid's clock or compass walks nobody

A new save's first raid on a phone held sideways (740x360 at twice over, the
phones bug hunt's own size), played by a finger, and the compass in the
top-right corner tapped in its middle. The dashed yellow ring is where the
finger went down; each picture is half a second after the tap.

- `before-tap-compass.png`: `main` at c835c61ce. The tap walked the player
  from (96,161) to (105,158), the ground drawn under the compass. A tap on the
  clock on the same build drew a red cross on the tile under it, (102,154),
  hidden by the clock itself, with the refusal sound.
- `after-tap-compass.png`: this change. Nobody moves, and no ring or cross is
  drawn, for the clock or the compass.

Made with `tools/playtest/tapInstruments.mjs <build url> <out dir>` against a
`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/` build served by
`python3 -m http.server`; it prints a PASS or FAIL line per tap and watches
every frame for a ring or a cross.
