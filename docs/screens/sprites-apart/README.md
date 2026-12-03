# Sprites apart (first-hour playtest, 3 Dec 2026)

Finding 6 of the first-hour playtest of 3 Dec 2026 found four places where the
pictures stand on each other. Two were bugs and are fixed here. The other two
are FireRed's own way of drawing two people on neighbouring tiles. They are
left as they are, and the reasons are below.

## Fixed: the partner on the player's head at the landing

A player drops into a raid facing down. Before, the partner was stood on the
tile behind them, which is the row above. There, the player's head is drawn
over its feet, so a small partner looked like a hat. Now it lands at their
side, as it already did when coming back from a fight (`arrivalPlace`'s
`besideFirst`, in `WorldScene.createPartner`).

| | Before | After |
|---|---|---|
| Desktop | ![](before-landing-desktop.png) | ![](after-landing-desktop.png) |
| Phone | ![](before-landing-phone.png) | ![](after-landing-phone.png) |

## Fixed: the partner walking about while the whole team is fainted

On a raid, a fainted Pokemon has always stayed in its ball. In the harbour,
the partner was drawn green and lively at the player's heel with every
Pokemon fainted. The bar's grey icons were the only sign of the wipe. Now a
fainted partner is in its ball in the harbour too. It comes out beside the
player as soon as anything heals it (`BaseScene.partnerOutOfItsBall`), and at
Joy's shore it comes out to shine with her jingle.

| | Before | After |
|---|---|---|
| Desktop, fainted at the rim | ![](before-fainted-desktop.png) | ![](after-fainted-desktop.png) |
| Phone, fainted at the rim | ![](before-fainted-phone.png) | ![](after-fainted-phone.png) |

| Phone: healed at Joy's counter, out of its ball and following |
|---|
| ![](after-healed-phone.png) |

## Left as it is: BLUE "inside" the player, and Joy's group

Both pictures show one figure standing on the tile directly below another.
FireRed draws the lower figure in front, and its head covers the bottom few
pixels of the one above, because a figure is a little taller than its tile.
The code bears this out:
- BLUE is on his own tile, not on the player's. The chase heads for the four
  tiles next to the player and stops once it touches one
  (`findHunterPursuitPath`), so it never steps onto the player's tile.
- Joy's group is placed by `planEscort` (`oakEscort.test.ts`) as a tested
  line: the player before her, the partner beside them, Oak beyond.

Changing either would mean reshaping a fight's approach or an authored scene,
not fixing a fault.

| BLUE, from the playtest's `d07` | Joy's group, from `d11` |
|---|---|
| ![](unchanged-blue-zoom.png) | ![](unchanged-joy-zoom.png) |

## How these were made

Test-mode builds (`VITE_EPTW_TEST_MODE=1 npx vite build`) were driven by
`tools/playtest/ai-player/act` (`--persona=first-hour-critic`), at 1280x800,
and with `EPTW_DEVICE=portrait` for the phone. Phone pictures are at half size.

The before pictures come from a build without this change:
- the desktop landing (Mill Square, from the playtest's own save after its
  first raid);
- both pictures of the team fainted at the rim (the playtest's save after its
  third raid, a wipe).

The phone landing before is the playtest's own `m03-landing-strip`. The
zoomed crops are from the playtest's `d07-blue-overlap` and `d11-joy-crowd`.
