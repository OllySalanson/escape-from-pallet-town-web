# JUMP IN takes the rim card's row when it stands alone

The rim card's buttons stand in one row: DETAILS and JUMP IN where the card
folds its tiles away behind DETAILS, and JUMP IN alone where the card has room
to show them. The row was two fixed columns, so a lone JUMP IN stood in the
left half with a hole beside it where DETAILS would have been - the card every
raid starts from, at 1200x768 with no job chosen (the first session's look,
9 Dec 2026).

Now the row's buttons share it evenly, and a button the card does not draw
takes no share (`.rim-actions` in `src/style.css`, held by `style.test.ts`):
JUMP IN alone spans the row, and DETAILS and JUMP IN still split it in two.

## Pictures

- `before-after-no-details.png` - the card with no job chosen, its tiles
  shown and DETAILS not drawn: `main` on the left.
- `before-after-with-details.png` - the card with OAK'S PARCEL on the FOR row,
  DETAILS drawn: unchanged.
- `before-after-window.png` - the whole window, no job chosen.

## How they were made

`tools/playtest/freePlay.mjs` on test-mode pixels builds
(`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of `main` (`dd740df2a`)
and of this branch, frames `the-mission-on-the-rim` and `nothing`, in its
1200x768 window. `--phone=iphone` was played on the branch too: the phone's
card draws DETAILS beside JUMP IN, as before.
