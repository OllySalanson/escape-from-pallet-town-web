# The defeat's line-up fits a phone held sideways

A phone on its side is a window 740 or 844 wide, but the pad stands at both
ends of it, and the stage the defeat is played on is the 384 or 418 pixels
between them. Every size on the defeat's stage asked the window: its narrow
rules (`@media (width <= 600px)`, rows of columns that keep their names
whole) never applied, and its widths and type were worked out in `vw`, for
a stage twice as wide. So nine figures stood in one row wider than the stage
and were cut off at both ends. YOU and the partner were crushed to a sliver
at the left, CHA / RMA / NDE / R down its edge, and MORE was cut off at the
right. Under them the caption's headline was sized for the window and broke
over two lines.

Now the stage asks the box the screens are drawn in. `#screens` is already
an inline-size container, so the narrow rules are an `@container` query and
the stage's sizes are `cqw`. Sideways it stands in rows, as it does upright,
and takes the fit's steps (`fitDefeatStage`, `docs/screens/defeat-lineup-fits/`).
On the 308-high phone the second beat's caption, THEY STRIPPED YOU., runs
three lines, and its foot still went under the stage's edge. So a last step
closes the caption's frame round its words, and the caption's room is measured
again at each step, because a step can give its words fewer lines.

A raid lost to the clock was worse. Its clock stands over the line-up and its
captions run longer, so at 740x308 on main the clock was cut off at the top,
the names broke as SQUIRT / LE, PIKAC / HU and MAGIK / ARP, and THE LOCKER
HELD. lost its last lines and PRESS OK under the stage's edge. Even with every
step taken it was 55 pixels too tall. On a stage too short for the clock over
the line-up, the clock now stands beside it, with the caption across both
(`is-aside`, only on a raid lost to the clock). That step comes before the
pictures halve, so at 844x390 and on a 360x740 phone held upright a clock
loss keeps its pictures at full size.

All but the clock's are the same report: the game's own
`buildExtractionReport` for a CHARMANDER lost with Pokédollars, Poké Balls, a
Great Ball, the BOLTHOLE KEY and five more kinds - nine figures, the most a
line-up stands.

- `before-740x308.png`, `before-844x390.png` - main (82f3953cd), the held
  beat: one row past both ends of the stage, the partner crushed at the left.
- `after-740x308.png`, `after-844x390.png` - this change, the held beat: two
  rows, whole, the caption whole with its prompt. On the 844x390 phone the
  pictures keep their full size, and only the room round them goes.
- `after-740x308-three-lines.png` - this change, the second beat, the tallest
  caption: three lines and PRESS OK, inside the stage.
- `before-740x308-clock.png`, `after-740x308-clock.png` - a raid lost to the
  clock (`tools/playtest/clockLossReport.ts`'s report: SQUIRTLE, PIKACHU,
  PIDGEY, MAGIKARP and two Potions), its last beat, main and this change.
- `after-844x390-clock.png` - this change, the clock ringing out: the clock
  beside the line-up, the pictures at their full size.

A desktop window is all but unchanged. At 1280x720 every size was already at
its clamp, and the pictures are the same. At 800x600 the stage is 768 wide
rather than the window's 800, so the columns are three pixels narrower.

Made by opening the result scene straight on the report (as
`tools/playtest/clockLossShots.mjs` does) in `tools/playtest/phone.mjs`'s
`narrow-landscape` and `iphone-landscape` devices against a
`?testmode=pixels` build, pressing through to the beat, and cutting the
screen out at half size.
