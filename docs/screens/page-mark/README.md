# The bag in a fight marks its page as the battle's other list does

With more than four medicines packed, the bag in a fight runs to a second page, and the line under the cards said "Page 1 of 2 - more with Up and Down." That told the player which keys to press, and on the last page it still said "more". The make-room list in the same fight already marked its pages "1/2 ▼" and "2/2 ▲". Now the bag and the balls mark theirs the same way (`rowListPageNote` in `battlePresentation.ts`, sharing `pageMark` with `makeRoomPageNote`).

| Before | After |
|---|---|
| ![](before-1.png) | ![](after-1.png) |
| ![](before-2.png) | ![](after-2.png) |

Each is a wild Rattata met on a fresh save's first raid, with two Potions, a Super Potion, an Antidote, two Oran Berries, a Pecha Berry, a Cheri Berry and three Poké Balls packed. ITEM is opened (top), then Down is pressed until the cursor is on the fifth card (bottom). The pictures were taken at 1280x800 on `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after), stepped a frame at a time.
