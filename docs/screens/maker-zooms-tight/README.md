# The map maker's zoom buttons, three to a row in a tight window

At 800x600 the map maker's middle column is about 200 pixels wide, and its seven zoom buttons (1/8, 1/4, 1/2, 1X, 2X, FIT, OVERVIEW) wrapped a button or two a row onto four rows. The map being drawn was left about forty pixels tall.

In a tight window they now stand three to a row, close together, with OVERVIEW across the third. The map is several times taller. Each button keeps its drawn tick's room, so choosing one still moves nothing along its row. Larger windows (1280x720 and up) keep the single row.

800x600, the middle column at 2x, main on the left and the branch on the right (the map's name is drawn afresh each time):

![](800x600.png)

The whole screen, before and after: `800x600-before-whole.png`, `800x600-after-whole.png`.

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch at 800x600 and 1280x720, emulated at device scale 1: MAKE A MAP picked on the title with the keys, then the screen photographed.
