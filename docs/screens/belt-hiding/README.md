# The receptionist says where the belt is in one row

The CHAMPION BELT's ask said "ran" twice and broke the place's name over the box's two rows: "A sore loser ran off with our CHAMPION BELT!", then "He ran it all the way up to THE / GREY STONES!". The second line is now "He's hiding at THE GREY STONES!", on one row.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Taken with `node tools/playtest/oaksTour.mjs <url> <dir> --mission=11`, whose last beat walks to the next keeper, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after).
