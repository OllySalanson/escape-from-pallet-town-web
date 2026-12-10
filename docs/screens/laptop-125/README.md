# A laptop at 125%

The commonest Windows laptop is a 1920x1080 screen at Windows' default 125%: the browser counts 1.25 of the screen's own pixels to each page pixel, and leaves a page of about 1536x730. The stage chose its zoom in page pixels there, as at 100%: 3x, which is 3.75 of the screen's pixels, so every fourth column of the art came out a pixel narrower than the rest and shimmered as the camera scrolled. The menus' 2x was 2.5 of them, the same fault in the lettering.

Now a screen whose ratio is not whole draws the world, the menus and the controls bar in whole screen pixels, as a phone already did. At 1536x730 the game is 3 screen pixels to a game pixel, 1200x768 of them: crisp, a fifth smaller than before, and the same picture a 1080p monitor shows at 100%. The menus take the world's own 3, in the 400x256 room an 800x600 window gets. A screen at a whole ratio is drawn exactly as it was.

| | Before (`main`) | After |
|---|---|---|
| The harbour, 1536x730 at 125% (the screen's 1920x913) | ![](harbour-before.png) | ![](harbour-after.png) |
| YOUR THINGS, the same | ![](things-before.png) | ![](things-after.png) |

The player on the RAID ARENA's carpet at four times, before on the left and after on the right; the carpet's diamonds and the hair step unevenly before:

![](close-up.png)

## Measured

Lengths of same-coloured runs along three rows of the game, in the screen's own pixels:

- Before, at 125%: runs of 3, 4, 7, 8, 11, 12 and 15. A game pixel is 3 or 4 screen pixels wide.
- After, at 125%: every run a multiple of 3, apart from the one each row's crop starts part-way into.
- At 1366x643 and 100%: before and after are the same picture, 0 of 878,338 pixels different ([harbour-1366x643-unchanged.png](harbour-1366x643-unchanged.png)).

## How they were made

Test-mode pixels builds (`VITE_EPTW_TEST_MODE=pixels`) of `main` and of this branch, each played by the AI player from a save home from mission 5, with `EPTW_WINDOW=1536x730 EPTW_DPR=1.25` (the ratio held from the page's load, as a real screen's is) and `EPTW_WINDOW=1366x643` at ratio 1. Shots were taken at the screen's own resolution with CDP `Page.captureScreenshot` while the ratio was held, after stepping the paused loop a few frames. YOUR THINGS was opened with B.

## The first session on a 1366x768 laptop at 125%

`firstRaid.mjs <url> <dir> --window=1093x490 --dpr=1.25 --shots --catch --home --again` plays a new game to the second jump on the page such a laptop's browser leaves, the ratio held for the whole run. Its card before the second jump, with the keys line that says ENTER JUMP IN (#1805):

![](first-session-1366x768-at-125.png)
