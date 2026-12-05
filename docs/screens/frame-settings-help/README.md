# SETTINGS and HELP in the frame, where the controls bar has no room

At 1280x720, 1366x768 and 2560x1440 the controls bar has no room, and no key opens SETTINGS or HELP, so a desktop player at those sizes could reach neither. The frame now stacks SETTINGS (the bar's gear) and HELP (a question mark) under its FULL SCREEN button, top right in the margin and above the FEEDBACK tab. The buttons' smallest size drops from 32 to 24 CSS pixels, the web's floor for a target (WCAG 2.5.8), so a 1280x720 window's margin holds them. FULL SCREEN appears there now too.

Each picture shows main on the left and the branch on the right, the top-right corner shown at 3x.

1280x720 (main had no buttons at all):

![](1280x720.png)

1366x768:

![](1366x768.png)

SETTINGS opened from its button at 1280x720:

![](settings-opened.png)

Made against `VITE_EPTW_TEST_MODE=pixels` builds of main and the branch: the title screen at each window size emulated at device scale 1, each frame button clicked, the screen it opens photographed, and ESC pressed to close it.
