# The READER stops waiting on her book once it is back

The READER at the foot of THE GREAT LIBRARY's step gives mission 9: MAUD'S LIBRARY BOOK, forty years overdue from THE HERMIT'S GLADE. Once it was handed over, through Oak's short walk or by the player who went their own way, she thanked them and gave the MOON STONE. Spoken to again, she said "Forty years I have been waiting on one book." every time after.

Now `readerLines` in `base/harbourLife.ts` (beside the Safari Warden's `wardenLines`) gives her other words once `library-book` is completed. `BaseScene` picks them as it does the Warden's.

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

## How they were made

A new save with eight missions home, mission 9's book carried home (`library-book` started, in the stash) and THE GREAT LIBRARY woken. The player is stood on the library's step at (57,30), facing down at the READER, and SPACE is pressed through the hand-over and once more. The builds are `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change (after), driven by a scratch driver that seeds the save and starts the harbour there (`BaseScene` with `{ at }`).
