# From one raid to the next

A veteran timed it by hand, 22 Dec 2026: "Each is good. Together they took about 70 seconds, every time." On
mission 10 that was twice as long as the raid.

**When you climb out and BILL is already there, hands out for his amber, you feel "they could not wait", and tell
a friend "I was back in the pit before I had thought about it".**

![Mission 6, four times real speed: before on the left, now on the right](side-by-side.gif)

Mission 6, at four times real speed, nobody pressing anything to hurry it. `BEFORE` ends as they get back to the
rail; `NOW` they never left it.

| Seconds from out of one raid to ready for the next | Before | Now |
| --- | --- | --- |
| Mission 4, with BROCK's room | 48.8 | 20.1 |
| Mission 5 | 41.9 | 16.0 |
| Mission 6 | 46.5 | 15.3 |
| Mission 10 | 41.1 | 15.6 |

The film of the town coming home is 4.4 of those, before and now.

| Before | Now |
| --- | --- |
| ![](before-first-walk-1280x720.png) A walk behind OAK | ![](bill-waits-1280x720.png) BILL is at the rail |
| ![](before-second-walk-1280x720.png) A second one | ![](shopkeeper-next-1280x720.png) After the film, so is the SHOPKEEPER |
| ![](before-walk-back-1280x720.png) And the walk back on your own | ![](free-to-jump-1280x720.png) The ribbon comes down with you free to jump |

| 412x915 | 375x667 |
| --- | --- |
| ![](bill-waits-412x915.png) | ![](bill-waits-375x667.png) |
| ![](free-to-jump-412x915.png) | ![](free-to-jump-375x667.png) |

`MEET_AT_THE_RAIL` at the top of `src/game/base/railMeeting.ts` is the switch.

Made with `tools/playtest/wayHome.mjs <test-mode build> --missions=6 --only=untouched --to-the-edge --shots=<folder> --shot-every=200`,
which is also the stopwatch.
