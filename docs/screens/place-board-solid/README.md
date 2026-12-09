# The raid's place board is solid over a figure

A raid names the district just walked into on the harbour's map-name board
(`ui/placeBoard.ts`), dropping in at the top left for three and a half
seconds. Like the HUD's chips, its plank faded to half over a figure, so a
person and the flowers under it showed through its name: THE WEST BANK over a
townswoman's hat and a lily read as a glitch, not a sign (the first session's
look, 9 Dec 2026, mission 2's walk to MEOWTH'S HOARD).

FireRed's map-name popup is solid wherever it hangs, and the harbour's board
already was. Now the raid's is too (`RaidHud.placeBoard`); the clock and the
chips that stay on screen still fade over a figure, because they are there
the whole raid. `RaidHud.test.ts` holds the board solid and the clock beside
it faded over the same figure.

## Pictures

- `before-after-board.png` - the board as THE WEST BANK comes up, 3x, before
  on the left.
- `before-after-frame.png` - the same moment, the whole 1200x768 frame at half
  size.

## How they were made

`tools/playtest/keyRaid.mjs` on test-mode pixels builds
(`VITE_EPTW_TEST_MODE=pixels vite build --base=/`) of `main` and of this
branch, its `03-the-hoard-from-the-lane.png` frame; the townsfolk walk on
their own beat, so who stands under the board differs a little between the
two runs.
