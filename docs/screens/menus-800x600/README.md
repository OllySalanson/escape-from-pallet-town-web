# Three menus made whole again at 800x600

At 800x600 three menus had something standing out of its card, and YOUR
THINGS had its keys line cut short:

- **YOUR THINGS**: the locker's squares had been pushed under ROOM FOR A FIND,
  which made the team's row tall. The pack's third row stood out of its card's
  foot, and the keys line ended "ESC ...". The locker now stands its squares
  beside the button and the count, the team's row is closed up, and a keycap in
  the keys line is padded a pixel a side with no margin as well as the space.
- **BROCK'S WORKSHOP**: BUILD IT stood 22px out of the card beside the room.
  The picture of what a build does is a one-line strip there, and the tally
  goes, as it already did at 1920x1080.
- **DAY-CARE**: LEAVE SQUIRTLE stood 6px under the paddock's foot, over the
  list. The card over the paddock closes up.

`menusAudit.mjs --fit` now also counts a grid of squares that stands out of
its card's foot, which is how the pack's third row got past it.

| Before | After |
| --- | --- |
| ![YOUR THINGS before](your-things-before.png) | ![YOUR THINGS after](your-things-after.png) |
| ![BROCK'S WORKSHOP before](brocks-workshop-before.png) | ![BROCK'S WORKSHOP after](brocks-workshop-after.png) |
| ![DAY-CARE before](day-care-before.png) | ![DAY-CARE after](day-care-after.png) |

Made with `node tools/playtest/menusAudit.mjs <test-mode build> <out>
--window=800x600 --fit` against a test-mode build (`VITE_EPTW_TEST_MODE=1`),
before on `main` and after on this branch.
