# FEEDBACK's picture row whole on a short, wide window

At 800x600 and 1024x600 FEEDBACK is laid out as a sheet, and its SENT WITH IT list was 68 pixels tall. The picture row is 72 and the MORE strip sits under it, so the row was cut through its second line: "Attached. Press to remove" showed only the tops of its letters.

On a tight sheet, the message box is now two lines tall (26 game pixels, was 36) and the picture row's thumbnail is 24 game pixels tall, as tall as the other rows. The list is 88 pixels and holds a whole row over its MORE strip. Other window sizes are unchanged.

Main is on the left and the branch on the right, at 800x600:

![](before-after.png)

Two lines typed into the shorter box:

![](two-lines.png)

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch: the title screen at 800x600 emulated at device scale 1, F pressed, and the list's pane and rows measured in the page.
