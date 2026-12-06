# Brock's builds fit their cards on a phone

On a 360x740 phone the seven builds of BROCK'S WORKSHOP share a row about 330 pixels wide, and every card was given an equal seventh of it.

- A part the base is short of is a red chip, "0 of 4". It broke across two lines, as "0 of" over a lone "4".
- LOCKER II's card says it waits for LOCKER I, and the "I" stood on a line of its own under NEEDS LOCKER. HEALING II did the same, on the 390x844 iPhone too.
- HEALING II's own name was 1.5 pixels wider than its card and stood over the card's right edge.

Now:

- A count is never broken: where the card is too narrow for it beside its picture, it stands whole under the picture.
- A build's numeral is held to the word before it, so a narrow card breaks before LOCKER.
- A card is never narrower than its longest word. The cards with short names (WARD, BEACON) have the room to give.

Measured on a pixels build, no element of any card stands outside it at 360x740, 390x844, 844x390, 800x600, 1280x800 or 1920x1080. Every size but 360x740 keeps the card widths it had.

| | |
|-|-|
| `before-row-360x740.png` | main, the row of builds |
| `after-row-360x740.png` | the same, with this change |
| `before-and-after-360x740.png` | the whole screen, main left and this change right |

These were made with `tools/playtest/menusAudit.mjs --phone=narrow --veteran --only=brocks-workshop` against a test-mode build (`VITE_EPTW_TEST_MODE=pixels`). A copy of it also printed each card's bounds and anything outside them.
