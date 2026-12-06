# What the raid clock is, said as a sentence

Pointing at the RAID clock on THE RIM's card, the help line gave a sum: **raid clock 4:15 (5:00 base − 0:45 recovery)**. Now it says **You have 4:15 for this raid: 5:00, less 0:45 for Joy's healing.** Every case:

| When | Before | After |
|---|---|---|
| Nothing owed | raid clock 5:00 | You have 5:00 for this raid. |
| Night | night raid clock 5:00 | You have 5:00 for this night raid. |
| Waiting for a darker sky | night raid clock 4:00 (5:00 base − 1:00 waiting) | You have 4:00 for this night raid: 5:00, less 1:00 waiting on the rim. |
| Joy's healing | raid clock 4:15 (5:00 base − 0:45 recovery) | You have 4:15 for this raid: 5:00, less 0:45 for Joy's healing. |
| Healing a raid was too short to pay | raid clock 4:15: Joy's healing is still unpaid - your last raid was under 1:00 | You have 4:15 for this raid. Joy's healing is still owed: your last raid was under 1:00, too short to pay it. |
| An explorer run | raid with no clock to beat: an explorer run lasts 8 hours | A raid with no clock to beat: an explorer run lasts 8 hours. |

What the line says was taken off is now clamped the way the clock clamps it (`clampPendingRecoveryMs`, at most 1:00). Before, a save holding more than the cap could read "5:00 base − 1:30" over a clock of 4:00.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures come from a one-off copy of `tools/playtest/menuShots.mjs`, not committed. On THE RIM it gives the save 0:45 of Joy's healing to pay, redraws the card and moves the pointer onto the clock (CDP `Input.dispatchMouseEvent`). It ran on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The red banner differs because #1443 merged in between.
