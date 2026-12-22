# YOUR THINGS under FEEDBACK says nothing of what it hides

The 10 Dec playtest's fault 5: after a lost raid the chest was empty and the
Satchel held three Poké Balls, so YOUR THINGS (B) opened with the cursor on the
pack's first Poké Ball. FEEDBACK (F) then stood down the right of the screen,
over the team, the pack and the locker, and the card under the empty chest went
on saying POKÉ BALL, 1 square, for a ball nobody could see.

- `before.png`: main at a5fc68bed. The empty chest, and the card describing the
  hidden Poké Ball.
- `after.png`: this change. The card is empty while FEEDBACK covers the thing
  the cursor is on; ESC on FEEDBACK puts the Poké Ball's card back.

Both at 1280x800 in the machine's headless Chromium (`tools/playtest/browser.mjs`)
against the dev server at `?testmode=pixels`: a new game with Charmander, the
save's stash set to `{ satchel: 1, 'poke-ball': 3 }` (the starter kit a lost raid
leaves, all of it packed), B in THE BOLTHOLE, then F.
