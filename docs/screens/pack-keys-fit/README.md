# The pack's keys line fits at 1280x720

Four of five first-hour players (12 Dec 2026) read the pack's keys line as
"ARROWS move · ENTER use · X drop · R turn · ESC ..." and never saw the word for
ESC. A first raid carries JOY's MEDICINE BAG, which stands two squares tall and
so turns, and the line named R wherever the cursor was because *something* in
the pack turned. The five keys took 458 pixels of a 440-pixel strip.

Now the line names a letter key only where it works on the thing under the
cursor, and is rewritten in place as the cursor moves, as YOUR TEAM's L is:

- on a Potion or a Poké Ball: `ARROWS move · ENTER use · X drop · ESC back`
- on the MEDICINE BAG, its piece in the squares, or a piece that turns in
  hand: `ARROWS move · ENTER use · R turn · ESC back` - the card beside it
  keeps its own DROP ONE button (X), and nothing else turns a piece by finger
- with a square piece in hand, where X is refused: no letter at all

The tile's help names the same letter: "Carry it home to JOY. R turns it." on
the bag, "Use Potion on a Pokémon. X drops one Potion." on a Potion. The touch
pad reads its tray keys off the line, so a phone gets DROP on a Potion and TURN
on the bag, never a key that does nothing there.

| | laptop, 1280x720 | phone, 360x740 |
|---|---|---|
| before, cursor on a Potion / Poké Ball | `before-laptop-on-potion.png` (cut at ESC ...) | `before-narrow-on-ball.png` (DROP and TURN both on the pad) |
| after, cursor on a Potion / Poké Ball | `after-laptop-on-potion.png` | `after-narrow-on-ball.png` (DROP only) |
| before, cursor on the bag | `before-laptop-on-bag.png` (cut) | `before-narrow-on-bag.png` |
| after, cursor on the bag | `after-laptop-on-bag.png` | `after-narrow-on-bag.png` (TURN only, "[TURN] turns it.") |
| before / after, bag in hand | `before-laptop-bag-in-hand.png` / `after-laptop-bag-in-hand.png` | |

Made with `tools/playtest/packKeysFit.mjs` against `VITE_EPTW_TEST_MODE=pixels`
builds of `main` and of this change (`npx vite build --base=/`, served
statically): a first raid with two Potions packed and the MEDICINE BAG taken as
a find. The driver measures the strip (`scrollWidth` against `clientWidth`) and
fails a line that is cut; `--device=narrow` points by real touches.
