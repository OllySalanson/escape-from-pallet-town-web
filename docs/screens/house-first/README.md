# The house first, then the next raid

**When** the BOLTHOLE's door goes up at the end of the opening, **the player feels** it is theirs - in they go, and their partner finds its cushion - **and tells a friend** "you get your own house, and then Oak's already sending you back out".

Home with the BOLTHOLE KEY, the door went up, and before the player could take a step Oak said his own want - "Wait! My PARCEL's lost on HIGH MOOR." - and MISSION 3's ribbon came down over the door he had just opened. Then "In you go - it's yours!". The next raid was said in the middle of the house's reveal, and the room walked into next said nothing of it. The round 3 fresh-eyes player (a gamer who quits anything slow) would have closed the tab inside that room: "nothing says what the next raid is".

Now the house is had whole: the door goes up, "In you go - it's yours!", and Oak waits beside the door. When the player comes back out - or steps off the doorstep without going in, or speaks to him - he calls "Wait! My PARCEL's lost on HIGH MOOR.", the ribbon comes down, he walks off to his lab's cloud, and the chevron to THE RAID ARENA comes up. The opening's last beat is the pull to the next jump, at the moment the player is free. Every line and the ribbon are kept; only their order moved.

**Before** (`main` d2d0490ae): the door up, Oak's parcel, its ribbon over the open door, then "In you go".

![](before.png)

**After**: "In you go", the house, out again to Oak's parcel, and its ribbon.

![](after.png)

Made with `tools/playtest/oaksTour.mjs --mission=2` on `VITE_EPTW_TEST_MODE=pixels` builds of `main` and this change, at the driver's 1200x768, each frame shrunk to a third. The driver now walks into the house and back out, and checks the parcel is said after it (it fails those checks on `main`, which is the before).

Benchmarks for the shape: Hades hands you the House after your first death and lets you walk it before anybody gives you the next job; Stardew Valley's first day ends with your own farmhouse, and the pull is tomorrow. Both give the place first and the next errand once you step back out.

Rejected: keeping the order and shortening the ribbon (the reveal is still interrupted); Oak saying the parcel on the radio later (a box over play, and nobody walks you to it); the parcel said inside the house (Oak in the player's own house before they have looked round it).
