# MAKE A MAP on a phone: the map fills the screen, and the columns are tabs

The phone hunt, 6 Dec 2026. MAKE A MAP is three columns side by side: PAINT, the map, and DOES IT
WORK, with YOUR MAP's bar under all three. In a phone's width that left the map a sliver about 40
CSS pixels wide upright at 360x740, with its overview corner covering most of it. On its side at
915x360 the sliver was about 95 pixels wide. Firstmate picked the drawing-app answer.

On a phone (touch play, in a window the menus call `tight`):

- the map fills the screen, and its zoom steps stand in one row;
- PAINT, DOES IT WORK (with how many checks pass) and YOUR MAP are tabs along its foot;
- a tab slides its column up over the foot of the map, with the map still showing above it, and
  the same tab again puts it away; so does BACK;
- choosing a brush, a tool or a thing to put down from PAINT goes straight back to the map to
  draw it, as a drawing app's brush picker closes;
- DRAFTS under YOUR MAP opens in the DOES IT WORK tab, where the drafts list stands.

Desktop and every other window keep the three columns. The tabs are not drawn there, and
`after-1280x800-unchanged.png` shows it.

| | Before | After |
| --- | --- | --- |
| 360x740 | ![](before-360x740.png) | ![](after-360x740-map.png) |
| 915x360 | ![](before-915x360.png) | ![](after-915x360-map.png) |

The tabs open at 360x740: `after-360x740-paint.png`, `after-360x740-does-it-work.png` and
`after-360x740-your-map.png`. On its side a tab covers the map whole, where upright it stands over
the map's foot: at 915x360 the map left showing above a column was only its zoom steps, and PAINT
had room for one ground. PAINT and DOES IT WORK on its side are `after-915x360-paint.png` and
`after-915x360-does-it-work.png`. The tabs are a fingertip tall (40 CSS pixels or more, as the rim's
choices are), where a menu button at a phone's game pixel is about 14.

Made against a `VITE_EPTW_TEST_MODE=pixels` build on phones emulated by `tools/playtest/phone.mjs`
(`DEVICES.narrow`, `DEVICES.landscape`), with a throwaway driver that opened the maker on a new
map and tapped each tab, a brush, DRAFTS and BACK. The "before" is #1353 (two fingers move the
map) without this change. Two fingers and a pinch still pass `tools/playtest/makerFingers.mjs`
upright and on its side.
