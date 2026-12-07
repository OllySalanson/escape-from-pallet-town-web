# Joy puts her LEFTOVERS on the partner

The first time home, Joy heals the team, and her bag lifts the first piece of the
harbour's cloud. That waking town is the one new thing the homecoming should show.
But the heal then ended on three more boxes: what LEFTOVERS do, the item jingle,
and a job to do in YOUR THINGS (B). That is a second new idea (held items) and some
homework, both before the second raid (first-session critic, 7 Dec 2026).

Now she heals them, then gives the LEFTOVERS in one box, already put on the partner
(`ErrandReward.putOnThePartner`). The next fight shows what they do, in FireRed's own
line: "CHARMANDER's LEFTOVERS restored its HP a little!" If the partner already
holds something, the LEFTOVERS go into the vault and are said the old way.

| Before | After |
| --- | --- |
| ![These LEFTOVERS heal a little each turn.](before-1-what-they-do.png) | ![Here - LEFTOVERS for CHARMANDER to hold!](after-on-the-partner.png) |
| ![You received LEFTOVERS.](before-2-received.png) | |
| ![Pick a holder in YOUR THINGS (B).](before-3-pick-a-holder.png) | |

## How they were made

`node tools/playtest/oaksTour.mjs <url> <dir> --mission=1`, run against
`VITE_EPTW_TEST_MODE=pixels` builds of the branch before the change (with
`--before`) and with it. The driver checks the lines in order, and now also checks
that the partner holds the LEFTOVERS once the tour is done.
