# A raid names its district on the harbour's board

The first session names places in two places: the harbour names its parts and
rooms on FireRed's map-name board, a cream plank in a wood frame with a pale rule
a pixel inside it, in the dialogue's size of letter, dropping in at the top left.
A raid named the district just walked into on a small cream chip with a dark
line, in the chips' smaller letter. It stood in the same corner and had the same
job, so it looked like two games. A new player sees both in their first ten
minutes: MILLBROOK as they land, THE HARBOUR when they come home.

![1280x720, the raid is yours: before, the cream chip; after, the board](before-after-1280x720.png)

Close, at 1.5x: the raid before, the raid after, and the harbour's own board in
Oak's Lab from the same build.

![Close: MILLBROOK on the chip, MILLBROOK on the board, OAK'S LAB on the board](before-after-close.png)

## What changed

- `src/game/ui/placeBoard.ts` is the one board: its wood, its rule, its padding
  and its drop. `base/placeNameSign.ts` (the harbour) and `ui/RaidHud.ts` (a raid)
  both draw it. The rule is now drawn as four one-pixel fills, not a stroked
  rectangle on half pixels. The harbour's boards are byte-identical before and
  after: `roomName.mjs`'s four rooms, compared over the top-left 500x120.
- In a raid the board keeps the plate's seat in the left column, under the
  weather if any. It drops in from above the screen, behind any chip that stays
  above it (it is drawn just under them), rests, and goes back up within the
  plate's `PLACE_PLATE_MS`. Its seat is kept while it moves, so the chips under
  it never move. Over a figure its plank fades, as every chip's paper does.
- The plate's time stops while a box is up, as before. The board now waits above
  the screen while Oak's opening box is up, and drops in as the box goes, where
  the chip used to sit under the box. FireRed takes its board away for a message
  box in the same way.

![Landing, Oak's box up: before, the chip under it; after, nothing until the box goes](before-after-landing.png)

## Phone (390x844)

![Phone, the raid is yours](before-after-phone.png)

![Phone, close: both faded over a figure behind them, the HUD's rule](before-after-phone-close.png)

## How it was made

`?testmode=pixels` builds: before is `main` at 19d5c4499 (the HUD's place chip
is unchanged on `main` since), after is this branch. `tools/playtest/firstRaid.mjs
--shots` on a cleared save at `--window=1280x720` and `--phone=iphone`, frames
`landed` and `the-raid-is-yours`. `tools/playtest/roomName.mjs` at 1280x720 on
both builds for the harbour's boards.
