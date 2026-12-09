# A full line-up keeps every name whole

A lost raid's line-up of seven figures or more shares out the room it has in
one row, and a supply's column gives way first (playtest 42). It gave way past
its own name. POKÉDOLLARS is 62 pixels of one word. At 800x600 its column came
out 59 pixels wide inside, and the plate broke the word anywhere, so it was
printed POKÉDOLLAR / S, on main as well as after the line-up's phone fixes.

Now, on a stage wider than the narrow rows, a full line-up's plates break a
name only between words. Each column gives way no further than its longest
word, and a supply's column no further than its count and verdict on one
line. Before, a fixed 54px floor did that last job, and it stood in for the
name as well: grid sizing takes an item's set minimum as its smallest size,
so POKÉDOLLARS still came out at 49 inside at 640x480.

- `before-800x600.png`, `after-800x600.png` - the held beat at 800x600, main
  (82f3953cd) and this change.
- `plates-800x600-before-over-after.png` - the plates at full size, main
  above, this change below: POKÉDOLLAR / S, then POKÉDOLLARS.
- `after-640x480-two-line-ups.png` - this change at 640x480, the smallest wide
  stage: nine figures with POKÉDOLLARS, and a team of six long names
  (CHARMANDER, BUTTERFREE, KANGASKHAN, NIDOQUEEN, CHARMELEON, BLASTOISE). Every
  name is whole, POKÉ BALL breaks at its space, and the row fits.

Measured at 640x480, 800x600, 900x600 and 1280x720. At 1280x720 nothing
changes: every column is wider than its name already.

Made by opening the result scene straight on a report built by the game's own
`buildExtractionReport` (as `tools/playtest/clockLossShots.mjs` does) in a
desktop window against a `?testmode=pixels` build, and pressing through to
the held beat.
