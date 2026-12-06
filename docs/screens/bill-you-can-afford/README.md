# Bill's shelf says what you can afford

With the cursor on a thing on Bill's shelf, the help line read like a till receipt: **Buy 1 Poké Ball for ₽90. Your money covers 7.** Now it says **Buy a Poké Ball for ₽90. You can afford 7.** The other lines change with it:

| Where | Before | After |
|---|---|---|
| The card, one left in your money | That's all your money covers. | It's all you can afford. |
| The count's + | Buy 1 Potion for ₽120. | Buy a Potion for ₽120. |
| The count's + at its ceiling | 7 is what your ₽640 covers at ₽90 each. | Your ₽640 buys 7 at ₽90 each. |

More than one is still counted ("Buy 3 Poké Balls for ₽270."), and the ration's "Up to 2 till you raid." stands.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `bills-cottage-shop.png` from `node tools/playtest/menusAudit.mjs <url>?testmode=pixels <dir> --only=bills-cottage-shop`, run on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The audit reports 0 screens failed.
