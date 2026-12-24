# THE BATTLE ARENA's cup and rentals in their own colours again

The cup of the week and the daily rentals are Olly's pick of 26 Nov 2026
(`docs/screens/arena-bold/`): a red sunburst, ink, white and gold. The next day
every menu went on to the wood floor, and these two pages went with them. The
floor's ink is white and its paper is brown, so every plate and every word
turned inside out: RENTALS, FIGHT and GIVE BACK in white on gold (1.6 to 1),
THEIRS in brown on red (1.3 to 1), ENDS THIS RUN in cream on white (1.2 to 1),
and the ink bill and the white cards brown.

Now only the counter's two painted rooms stand on the floor, and a red page has
its own ink, white and gold. ENDS THIS RUN is white on the ink card: in the
page's first colours it was grey on it, which was too dark to read as well.

| | |
|---|---|
| `before-cup.png`, `after-cup.png` | the cup of the week, two bouts won |
| `before-swap.png`, `after-swap.png` | a rental run two wins in, with one of theirs to swap in |
| `before-phone.png`, `after-phone.png` | the rentals on a phone, 375x667 |

Nobody had photographed either page since the day they were built, so the menu
tour stops at both now (`arena-cup` and `arena-rentals` in
`tools/playtest/menusAudit.mjs`), and it fails on any word too pale to read.

## A thumb's OK

On a phone the big OK is a SPACE, and SPACE was FIGHT on every ball, so OK said
"Take three of today's six." and took none. Now it takes the ball it is on,
RIGHT goes to the next ball and not over it, and the third one taken leaves OK
on FIGHT. A keyboard's SPACE is FIGHT as before. `tools/playtest/rentalsByThumb.mjs`
plays it: three balls and into the fight, by one thumb.

Made with `tools/playtest/arenaBold.mjs` and the menu tour, against a test-mode
build of `main` and of this change.
