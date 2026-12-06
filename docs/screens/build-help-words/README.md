# What ENTER on a build does, as the player hears it

With the cursor on a build Brock's Workshop can pay for, the help line said **Build Radio mast: you are asked once more, then pick where it stands in the yard.** That is the screen talking about itself, in the passive. The question it means is "Spend the parts for good?", with NOT NOW and BUILD IT.

Now it says **Build Radio mast, then pick its spot in the yard. Nothing is spent until you say yes.** A build that stays where it is says **Build ... Nothing is spent until you say yes.**, and a built one that can be moved says **Move ... to another spot in the yard. It costs nothing.** A name that starts with "The" (THE WARD's is "The ward") is said "the ward" mid-sentence.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `brocks-workshop.png` from `node tools/playtest/menusAudit.mjs <url>?testmode=pixels <dir>`, run on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The audit reports 0 screens failed on both.
