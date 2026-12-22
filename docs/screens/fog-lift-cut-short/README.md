# A lift cut short takes the rest of the cloud off the portal too

Coming home from a raid that walked new ground, the cloud rolls back off the hall's pit a step at a time, and any key cuts it short. Cut short, the pit lost its old cloud at once, but the portal over the pit was never told. It went on showing the old cloud over the very ground the raid had just walked, for as long as the player stayed in the hall. Found by the mid-range phone hunt, 9 Dec 2026, while measuring #1769.

Now the lift's last call takes whatever cloud is left (`ArenaView.liftTheRest`) and lays it on the portal's floor as a step does (`ArenaPortalView.refreshFloor`).

## Before and after

Each picture is the portal's own floor canvas, taken in the game at 390x844 straight after a skip six steps into the lift (raid 1's homecoming, Millbrook walked). Left: the portal as it was shown. Middle: the same floor read afresh. Right: the pixels that differ, in magenta.

Before (`main`): 157 pixels of the portal still showed old cloud over Millbrook.

![The portal after a skip, before the fix](portal-after-a-skip-before.png)

After: none.

![The portal after a skip, after the fix](portal-after-a-skip-after.png)

The phone after a skip by a tap on the pad's OK, live, with this change: Millbrook's walked ground shows in the portal.

![The phone at 390x844 after skipping the lift](phone-after-a-skip-390x844.png)

## How it was made

A test-mode pixels build served by `vite preview`, and one headless Chromium as a 390x844 phone at device scale 3. A new save played raid 1 out by Westward Road, stepped. Home, it stepped until the lift had taken 6 of its 28 steps and pressed Escape. Then it saved the portal's floor canvas (`floorCanvas.canvas.toDataURL()`), read the floor afresh with `refreshFloor(false)`, and saved it again. The phone picture is a second run, at real speed: OK tapped on the pad 11 steps into the lift. Both builds were the same but for this change.
