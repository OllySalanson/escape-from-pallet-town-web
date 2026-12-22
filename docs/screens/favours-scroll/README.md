# FAVOURS scrolls inside its window

FAVOURS' window was a plain block, so nothing stopped its list. Once a save had
done more favours than the window could show, the list ran on past the frame and
under the help line. The list then fitted its own box, so it was marked as
fitting (`data-flush`, overflow clipped) and never scrolled. On a 360x740 phone,
seven of the fourteen favours could not be read at all. The same happened on a
768x1024 tablet, on a phone held sideways, and at 1280x800 with the pad up.

The window now has the same rule as the lobby's windows (`.objectives-panel` and
the rest in `src/style.css`): a grid that stops at the screen, with the list as
the row that gives up room and scrolls, and the detail pane under it. A save with
few favours is unchanged: the window is as tall as its list.

- `before-after-360x740.png`: a save with all fourteen favours done. Before, then
  after at the top (8 MORE, the detail pane under the list), then after the d-pad
  went down to the last favour.
- `after-740x308.png`: the smallest phone held sideways (3 MORE).
- `before-after-768x1024.png`: a tablet held upright, before and after (6 MORE).
  The after picture is still scrolled from a d-pad run at another size.
- `before-after-1280x800-keys.png`: keyboard play at 1280x800. The spill used to
  make `fitSidePanel` give up the column for a whole-screen sheet in two columns.
  It now fits as the side panel it was designed as (`ui/sidePanel.ts`), a column
  beside the harbour that scrolls (9 MORE).
- `after-few-360x740.png`: a save with one favour in hand and four done, unchanged.
  The window hugs its list, and the harbour shows below.

A finger swipe on the list scrolls it, and the d-pad walks the cursor to the last
favour with the list following.

## How they were made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served by
`vite preview`, in Playwright's Chromium as `tools/playtest/phone.mjs`'s `narrow`,
`narrow-landscape` and `desktop` devices and a 768x1024 tablet (pixel ratio 2, touch
on). FAVOURS was opened from the pad's tray by touch, and by the O key in keyboard
play. The saves were the ones a phone run banked after mission 4 and after mission
14. The before pictures are the build of #1737's branch (`main` at 4d221a21e plus
the canvas answer rows, which change nothing on this screen).
