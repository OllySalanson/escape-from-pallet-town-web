# The compass turns to the choice when the first catch is made on the retry

A new save's first raid, on a test-mode build of each, at the tile where the
second Pidgey (90,157 in Mill Square) was caught, thirty frames after Oak's
"Got it! Now get PIDGEY out by WESTWARD ROAD." The first Pidgey was knocked
out, BLUE came and was fought, and the second was caught.

- `before.png`: `main` at `438a4443`. The dial is gold, the needle points east
  to the money, and `raidWay().cue` is `TAKE ₽25 ON THE WAY TO ₽75: SOUTH-EAST`,
  while Oak names the exit. This is the first-hour playtest of 2 Dec 2026,
  where the needle led away from the exit and the hunter came.
- `after.png`: this change. The dial is green on the way out, and the cue is
  `OUT: WEST · OR ₽75: SOUTH-EAST`, as a first-try catch already gave.

Made with a copy of `tools/playtest/firstRaid.mjs --catch --shots` that knocks
out the first Pidgey, fights the hunter, catches the second, and prints
`runSession.firstCatch` and `raidWay()` at that tile.
