# A finger goes back on the rim card

On the rim card a value row is `FOR < BROCK'S CRATE 1/4 >`: its left arrow steps
back, and anywhere else on the row steps on. On a 360x740 phone that arrow is 3
CSS pixels across (59 to 62 on the FOR row). A tap meant for it lands on the row's
name or the value beside it, so it stepped on. The phone hunt of 9 Dec 2026 tapped
the left end of the FOR row on 3/4 and got 4/4. Going back one job meant going
round the whole list.

Now a tap from a finger steps back anywhere left of a fingertip's reach past the
arrow: its centre plus 22 pixels, half of a 44-pixel target (`rimPressStepsBack`
in `hub/rimCard.ts`). That is the shaded box in `back-zone-360x740.png`. The
value's middle and the right arrow still step on. A mouse keeps the arrow itself,
and a key (SPACE on JOB) still steps on.

The taps, in order, on the FOR row of a phone's card:

| | taps | job |
|---|---|---|
| before (`main`, mission 4's card) | value, right end, right end, then the left end at x=34 | 1/4, 2/4, 3/4, then **4/4** |
| after (this branch, mission 5's card) | value, value, then x=72 (a fingertip right of the arrow), then x=40 (the row's name) | 2/4, 3/4, then **2/4**, then **1/4** |

## How it was made

A test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`), served by
`vite preview`, in Playwright's Chromium as `tools/playtest/phone.mjs`'s `narrow`
device (360x740 at a pixel ratio of 3, touch on). Every press was a CDP touch:
CONTINUE, the pad walking into THE RAID ARENA and up to the rim, OK, then the
taps above. The save was the one a phone run banked after mission 4. The box was
drawn over the page for the picture only, from the row's left edge to the
arrow's centre plus `FINGERTIP_HALF_PX`. The before column is `main` at
0172636a1, which stepped on wherever the arrow itself was missed.
