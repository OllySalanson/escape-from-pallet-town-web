# Bill's FOR PARTS cards whole on a short, wide window

At 800x600 and 1024x600 each of Bill's two shelves has half the height (136 pixels of list). Three cards to a row, HM04 STRENGTH and HM06 ROCK SMASH took two lines, and ROCK SMASH's three part tags (193 pixels) took two more on its 143-pixel card. That card was 138 pixels tall, so the MORE strip cut the row's part tags through.

On a short, wide window the FOR PARTS shelf now has two wider columns. Each name and its parts take one line, every card is 100 pixels tall, and the row stands whole over its MORE strip. FOR MONEY, and every larger window, are unchanged.

Main is on the left and the branch on the right, at 800x600:

![](before-after.png)

Made with `tools/playtest/menusAudit.mjs --only=bills-cottage-shop --window=800x600` against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch, with each shelf's pane, card heights and tag rows measured in the page.
