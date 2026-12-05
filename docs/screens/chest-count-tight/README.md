# A count on a tight square says just the number

In a tight window, YOUR THINGS' squares are 16 game pixels (`--sq: 16`), and a stack's "×2" was drawn in the menu's one text size over nearly all of the square. On a phone held upright the chest's Poké Balls were a count with no ball. At 800x600 the Great Balls and Poké Balls were "×2" and "×3" on dark plates with only a sliver of the ball showing.

In a tight window the count is now the number alone, in the square's corner, as the raid's pack already has it. The text size does not change: the font has only whole steps. The "×" is its own span (`things-times`), hidden there. Every other window is unchanged: at 1280x720 the screen is pixel-identical to main.

Upright phone (412x915), main on the left and the branch on the right:

![](phone.png)

800x600, shown at 2x:

![](800x600.png)

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch: `tools/playtest/phoneTour.mjs --device=portrait` for the phone, and `tools/playtest/menusAudit.mjs --only=your-things` at 800x600 and 1280x720.
