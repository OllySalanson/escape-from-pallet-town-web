# Joy says what her healing cost in her own words

Spoken to after a heal that cost raid time, Joy said **Your next raid runs 4:00: 1:00 went on recovery.** That reads like a ledger entry, and "recovery" is the code's word, not hers. Now she says **Your next raid runs 4:00. The healing took 1:00 off it.**

Two lines that only come once the debt is at its cap changed with it. Both are pinned in `centerCounter.test.ts` but not pictured, because that state takes a long grind to reach:

- "Your next raid is already down to 2:30, as short as I will make it." is now **"Your next raid's already down to 2:30. I can't make it any shorter."**
- "The rest must wait for a raid." is now **"The rest will have to wait till you're back."**

All three are in `centerOffer`, in `src/game/hub/centerCounter.ts`.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures come from a one-off copy of `tools/playtest/errands.mjs`. It seeds a save with a fit team and a minute of healing on the next raid's clock, then talks to Joy at her counter. It ran on `VITE_EPTW_TEST_MODE=pixels` builds of an earlier `main` (before) and of this change (after).
