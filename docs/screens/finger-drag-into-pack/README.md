# A finger drags a thing from THE CHEST into the pack

On a phone, YOUR THINGS took a tap on a thing and a tap on the pack, but a drag with a finger from the chest to the pack never got there. The browser holds a touch to the square it pressed (implicit pointer capture), so every move of the drag was sent to the chest, read there as the chest's edge square. The pack never lit, and on letting go the thing was put down at the chest's right edge.

Each move is now read against the container under the finger (`GridArranging.gridUnder`), as a mouse's moves already were. The pack lights gold while the finger is over it, and letting go there puts the thing in. The piece taken is still the one pressed, even when the first move is already over the other container. A drag between the pack and the locker is read the same way.

`drag-360x740.png`: a 360x740 phone played by touch. Top is before, bottom is this change. Left is the finger over the pack's bottom-right square, right is just after letting go. Before, the two Poké Balls land at the chest's edge and the pack stays 12/18. After, one Poké Ball is in the pack at 13/18, with one left in the chest.

Made against test-mode builds (`VITE_EPTW_TEST_MODE=pixels`, `--base=/`) with a driver in Chrome's phone emulation (`tools/playtest/phone.mjs`, `narrow`). It starts a new game with Charmander, adds three Great Balls, two Super Potions, two Oran Berries and an Escape Rope to the stash, and taps THINGS on the tray. Then it drags the chest's Poké Balls to the pack's bottom-right square with CDP `Input.dispatchTouchEvent`, in twelve moves of 30ms.
