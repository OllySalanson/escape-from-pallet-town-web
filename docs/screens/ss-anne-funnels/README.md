# The S.S. Anne's funnels stand whole in their hole in the cloud

Until the long pier's piece of the harbour wakes, the S.S. Anne lies under the
portal's cloud, and her two funnels poke up through it, smoking, so the town
says a ship is there without a word (`CLOUD_TEASES`). On a phone she is at the
bottom of the first free view: the player at their new house's door with
mission 3 in hand.

The hole was centred a row too high. It showed open sea above the ship, with
the funnels' two dark mouths cut off along its lower rim, and the smoke rising
out of bare cloud above it: a blue blob with two eyes. Now the hole stands
round the funnels and the deck under them, and the smoke rises out of their
mouths.

![Phone, the first free view at the house door: before, after](before-after-phone.png)

The same frames close on the ship, four times up:

![The funnels, four times up: before, after](before-after-close.png)

## What changed

- `harbourCloud.ts`: the ship's roof tease is a row lower, `{ x: 34, y: 48 }`,
  and her two smoke points sit in the funnels' mouths (`y: 48.7`, and a tenth
  of a tile left to centre each).
- `harbourCloudPaint.test.ts`: the cloud is clear over every pixel of both
  mouths and their rims, read off where the ship is moored
  (`HARBOUR_LANDMARKS`), and each smoke point is inside its mouth. It fails on
  the old hole.
- `docs/agents/harbour.md`: a roof's hole is centred on what it shows.

## How it was made

`?testmode=pixels` builds of `main` at d2dfda248 (before) and of this branch
(after). A probe copy of `tools/playtest/oaksTour.mjs --mission=2
--phone=iphone` plays the second homecoming on a cleared save to its last
frame, `their-own-again`; both views are the same, `[405, 338]` to
`[795, 798]`. The close pictures are world pixels 520 to 610 across and 735 to
798 down.
