# The portal's sign hangs on its ring

Home with a mission's thing, the pit rolls the portal's cloud back off the
vale and a sign says what opened: GREYSTONE VALE IS OPEN. The sign is the
place-name board, which rests in the top-left corner of the screen as
FireRed's does. On a wide window the portal fills the screen's height, so the
board lay across the ring's brass, off to one side of it, for the whole of
the moment the vale opens (the first session's look, 8 Dec 2026). No corner
of that screen has room for the board.

Now the board rests in its corner only where the corner is clear of the ring;
where it is not, it hangs centred on the ring's top, its middle on the kerb's,
like a nameplate on a frame (`signSeat` in `src/game/base/placeNameSign.ts`,
the ring from `ArenaPortalView.rimOnScreen`). It drops in from above the
screen to that seat as it always did. The close call's board, shown on the
same homecoming, follows the same rule.

## Pictures

- `before-after.png` - the whole screen at the stage's own size (400x256, one
  game pixel to a pixel), before on the left.
- `before-after-top.png` - the top of the screen at 3x, before above.

The pit's colours differ between the two because the hour differs between the
runs: the hall is lit by the player's clock.

## How they were made

`node tools/playtest/keyRaid.mjs <url>?testmode=pixels <out>` at 1200x768 (the
400x256 stage at 3x), which plays mission 2 from the rim to the vale opening,
against test-mode pixel builds of `main` (eb52df29b) and of this branch;
frame `12-the-cloud-starts-to-roll.png`. The pairs are joined with `ffmpeg`,
scaled nearest-neighbour.
