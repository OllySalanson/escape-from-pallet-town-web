# The tab reads feedback plz

The captain, 10 Dec 2026: "I meant instead of the label saying feedback, it should say \"feedback plz\"". The tab on the window's edge now reads exactly that, lower case as he wrote it. Only the tab changes: the feedback panel's title and the SETTINGS row still say Feedback, and the tab's screen-reader label is still "Send feedback (F)".

The tab grows only as much as the words need. Measured in Orange Kid, "feedback plz" is 102 pixels long at the tab's 25px and 51 at the smallest corner's 12.5px.

| Where | Before | After |
|---|---|---|
| The window's edge, and under a menu on an upright phone | 112 long | 120: it fitted at 112, its last letter on the border; 120 leaves seven pixels at each end (`FEEDBACK_TAB_LENGTH`) |
| 640x480, the corner of a menu's keys line | 96 wide | 112: at 96 the words wrapped onto two lines; 112 keeps the four-pixel ends FEEDBACK had there |
| 480x360, the window's corner | 50 wide | 58: the three-pixel ends FEEDBACK had there |

| Before (main `f5f8f1812`) | After |
|---|---|
| ![1280x720 before](before-1280x720.png) | ![1280x720 after](after-1280x720.png) |
| ![600x800 before](before-600x800.png) | ![600x800 after](after-600x800.png) |
| ![480x360 before](before-480x360.png) | ![480x360 after](after-480x360.png) |

## YOUR THINGS at 640x480

A window with room on no edge puts the tab in the corner of a menu's keys line. YOUR THINGS' keys line is the longest, and on main it already ran on under the tab, "P Pokémon" cut in half there. A longer tab would have covered more of it. Now a screen's keys line stops four pixels short of the corner tab and ends in its own ellipsis. The line never fitted this window whole: even with no tab, "ESC back" is past its end.

| Before | After |
|---|---|
| ![640x480 YOUR THINGS before](before-640x480-things.png) | ![640x480 YOUR THINGS after](after-640x480-things.png) |

## How these were made

From test-mode builds (`VITE_EPTW_TEST_MODE=pixels`) of main and of this branch:

```
node tools/playtest/tabClear.mjs "<build url>?testmode=pixels" <out dir> --windows=1280x720,600x800,640x480,480x360
```

`tabClear.mjs` now also measures the tab over YOUR TEAM, FAVOURS and YOUR THINGS, where the small windows' corner tabs stand. It fails where the tab's words run past its ends or wrap, or where the tab stands on a part of a screen's words that shows.
