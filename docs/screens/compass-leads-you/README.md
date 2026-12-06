# The compass leads you to it

Pointing at the FOR row on THE RIM, with a mission chosen, the help line said **Joy wants JOY'S MEDICINE BAG brought home from MILLBROOK. The compass follows it.** "Follows it" reads as the compass tagging along behind the thing. Now it says **The compass will lead you to it.** With the thing already in hand, "Every ride home waits until it is in your pack." contracts to **until it's in your pack.**

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures come from a one-off copy of `tools/playtest/menuShots.mjs`, not committed. On THE RIM it moves the pointer onto the FOR row (CDP `Input.dispatchMouseEvent`). It ran on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). `tools/playtest/freePlay.mjs` checks the row's words, and its check moves with them.
