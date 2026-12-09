# The defeat's line-up fits a phone held upright

A lost raid opens on its line-up: YOU, the team and what the raid took. On a
phone held upright the narrow rules stand them in rows, written for "four or
five columns" - but at 76 pixels a column, 360 and 390 wide hold three, so
nine figures (what mission 2 lost with: YOU, the partner, the BOLTHOLE KEY and
six kinds of supplies) stood in three rows, taller than the stage. The stage
centres what it holds, so the overflow went both ways: the first row's
pictures were cut off above the screen and the caption's foot, with PRESS OK
FOR THE RESULT, below it.

`found-in-mission-2.png` is how it was met: mission 2 played on a 360x740
phone by `tools/playtest/keyRaid.mjs --phone=narrow`, its BULBASAUR beaten on
the way out by LORELEI.

Now the stage takes room a step at a time and stops at the first that fits
(`fitDefeatStage`, `DEFEAT_FIT_STEPS`): the room round the line-up, then five
columns a row each as narrow as its own name (CHARMANDER and POKÉDOLLARS are
62 pixels of letters), then the plates at their least height, then half the
pictures' height. The caption keeps room for the tallest of its own beats'
words, so nobody moves between beats, and the stage is centred only while it
fits, so whatever still cannot fit loses its foot, never the line-up's head.

All but the first are the held beat, the longest caption, of one report: the
game's own `buildExtractionReport` for a CHARMANDER lost with Pokédollars,
Poké Balls, a Great Ball, the BOLTHOLE KEY and five more kinds - nine figures,
the most a line-up stands.

- `before-360x740.png`, `before-390x844.png` - main (82f3953cd): three rows of
  three, the first row's pictures cut off at the top, the caption's foot at
  the bottom.
- `after-360x740.png`, `after-390x844.png` - this change: two rows, the
  pictures at their full size, the caption whole with its prompt.
- `after-360x740-six-long-names.png` - this change, the worst case: a team of
  six with long names (CHARMANDER, BUTTERFREE, KANGASKHAN, NIDOQUEEN,
  CHARMELEON, BLASTOISE) still stands three rows deep at 360 wide, and fits
  with its pictures at half their height.

A phone on its side is not fixed here: there the narrow rules do not apply at
all, because they ask the window's width and not the stage's, and the
line-up squeezes into one row.

Made by opening the result scene straight on the report (as
`tools/playtest/clockLossShots.mjs` does) in `tools/playtest/phone.mjs`'s
`narrow` and `iphone` devices against a `?testmode=pixels` build, pressing
through to the held beat, and cutting the screen out at half size.
