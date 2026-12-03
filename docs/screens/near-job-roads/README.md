# A new save's first jobs walk only grass a fresh team can

Greystone Vale from Mill Square (blue square) east to Power Station country,
three pixels a tile: walls dark, open ground pale, tall grass a fresh level-5
team can walk green, and grass with wild Pokémon above level 6 red. The job's
case is the purple square and the one exit that banks it the black square. The
yellow line is the road the compass leads (`world/compassRoute.ts`); the blue
line is the fewest steps, which a player who reads the map rather than the
needle walks. A white tile on either is a step onto red grass.

- `before.png`: `main` at `54b753bc`. Every new save's second raid carried the
  SEALED DISPATCH from THE CROSSING (188,164) to TAILRACE PATH (290,121). The
  straight road crosses Pine Hollow's level 6-8 woods, where both runs of the
  first-hour playtest of 2 Dec 2026 lost; the compass's own road also steps on
  one tile of it.
- `after.png`: this change. The same new save is dealt a case at 77,240 out by
  PICKERS' PATH (251,196), and neither road touches red grass.

On `before.png` the compass's road is 378 steps with 1 on red grass and the
fewest-steps road 324 steps with 50 on it; on `after.png` they are 336 and 332
steps with none.

Drawn by a scratch script over `wildAbove`, `routeDistances` and
`aheadAlongWalk`. The job itself was read off the rim in the real game, on a
test-mode build of each, with a copy of `tools/playtest/firstJob.mjs` and the
newcomer save set back to its first job (`standingContractsBanked: 0`): `main`
offered `Sealed dispatch` at 188,164, "Only TAILRACE PATH will take it"; this
change offers it at 77,240, "Only PICKERS' PATH will take it".
