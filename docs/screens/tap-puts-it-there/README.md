# A finger's tap puts the piece in hand where it taps

In the raid pack and THE CHEST a tap on a piece picks it up, and the next tap
is meant to put it down. A mouse has already brought the ghost under the
pointer by the time it clicks; a finger has no hover, so the second tap put the
piece down where the ghost still was - back where it had been picked up. By
finger, a piece could be moved only by dragging it, or by the pad's arrows and
OK.

A tap with a piece in hand now says where: the square of the piece it was held
by lands on the square tapped, as a drag's does (kept inside the piece if it
was turned in hand, and inside the container at its edge). Where something
already stands, the red ghost stands over it and the piece stays in hand.
ENTER, and the pad's OK, still put it down where the arrows carried it.

Each picture is the pack's squares on a 360x740 phone, three moments left to
right: the MEDICINE BAG picked up by a tap; a tap on the bottom row, second
from the right; then the bag picked up again and a Potion tapped.

- `before.png` - main: both taps put the bag back where it stood.
- `after.png` - this change: the bag stands with its foot on the square
  tapped; over the Potion it stays in hand, the ghost red.

Made on a `VITE_EPTW_TEST_MODE=pixels` build with a driver in Chrome's phone
emulation (`tools/playtest/phone.mjs`, `narrow`), every press a CDP touch.
