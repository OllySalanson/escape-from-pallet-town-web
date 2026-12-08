# The mission's ribbon is set into the rim card's row

From mission 2 on, every jump starts at the rim card, and its FOR row holds the
mission on Oak's red ribbon. The ribbon did not fit the row. It stood a game
pixel high, so its dark trim hid the row's top line. Its forked tails hung
5 game pixels down from its top, so they stuck out under the row, over the gap
to the SKY row. It read as a sticker slapped across the card rather than a
thing in it. The first session's look found it re-shooting the opening on
8 Dec 2026, and ranked it first: it is on screen for the whole of every choice
from mission 2 on.

Now the ribbon is set into the row. The row is 18 game pixels tall, and the
ribbon's body is 14 with 2 of trim round it, so with 2 of room each side its
trim stands on the row's own top and bottom lines. Its tails are as tall as its
body, a banner's forked ends on the row rather than streamers under it. Its
art, its coin and its size are untouched.

The FOR row, nine times the game's size: before above, after below.

![The FOR row zoomed: before, the ribbon over the row's top line and its tails under the row; after, set into it](before-after-row-zoom.png)

The rim card at 1200x768 (free play's first jump, OAK'S PARCEL): before, after.

![The rim card on desktop: before, after](before-after-desktop.png)

On a phone the rows are a fingertip tall, so the ribbon was always inside the
row; it stood a pixel high there too, with its tails hung low. Now it is
centred, its tails level with it. Before, after:

![The rim card on a 390x844 phone: before, after](before-after-phone.png)

## What changed

- `src/style.css`: in a rim card's row (`.rim-choice-value`), the ribbon has
  2u of room above and below, and its tails stand at its top.
- `src/style.test.ts`: pins the row's 18u, the ribbon body's 12u line, the 2u
  room and the tails at the top. It fails without the change.

## How it was made

`?testmode=pixels` builds served by `vite preview`: before is `main` at
eb52df29b, after is this branch on it. `tools/playtest/freePlay.mjs` on a
cleared save, at 1200x768 and with `--phone=iphone`. The pictures are its
first shot, the rim with OAK'S PARCEL in hand, cropped and scaled by whole
numbers with nearest-neighbour.
