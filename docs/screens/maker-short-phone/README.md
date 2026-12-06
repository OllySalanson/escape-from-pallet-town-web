# MAKE A MAP's tabs on a short phone stand clear of the map

The phone hunt, 6 Dec 2026. On a phone, MAKE A MAP's three columns are tabs, and an open tab's
column stands over the foot of the map, 72% of its height. On a 320-wide phone held upright the
menus are 254 high, and that column's top fell across the zoom steps: opened to YOUR DRAFTS (which
stand under the checks, so the column is scrolled down to them) it cut OVERVIEW in half, with one
stray line of the checks over it.

Now, on a phone whose menus are short (`data-short`), a tab's column stands the whole height of
the map, and the map under it is not drawn. The second half matters: a scrolled pane masks out a
row cut through at its top (`markTopCut`), and through that band the map's own title showed, cut
in half. PAINT, standing taller, shows one more row of its list. Taller phones are unchanged.

| Before (`main`, 320x568) | After |
| --- | --- |
| ![](before-drafts.png) | ![](after-drafts.png) |
| ![](before-paint.png) | ![](after-paint.png) |

## How it was made

A throwaway driver on a `VITE_EPTW_TEST_MODE=pixels` build, on a 320x568 phone (device pixel ratio
2, touch) added to `DEVICES` from `tools/playtest/phone.mjs`: MAKE A MAP from the title, then the
PAINT tab, DOES IT WORK, YOUR MAP and its DRAFTS, each tapped with a finger. The "before" is the
same driver against a build of `main`.
