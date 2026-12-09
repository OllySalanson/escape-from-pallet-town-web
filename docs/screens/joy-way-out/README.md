# Out of JOY's Center, to Oak

**When** JOY hands back a healed partner with its LEFTOVERS, **the player feels** the job is done and the next thing is waiting outside, **and tells a friend** "she fixed Charmander up and I went straight back out to Oak".

## The problem

Home from raid 1, Oak walks the player to JOY with her MEDICINE BAG and waits outside on the step. JOY heals the team and gives the LEFTOVERS, and then the room went quiet. Oak was out of sight, nothing on screen moved, and nothing said there was anywhere to be. The real-speed first-hour tester stood at the counter (9 Dec 2026).

## The change

Once JOY's last line is read and Oak is waiting outside (`oakWaitsAtJoysDoor`), the yard's chevron, the one that shows a newcomer the way to THE RAID ARENA's door and to JOY's, stands over her mat (`BaseScene.showTheWayOutToOak`). There are no words, and it goes when the room does. A visit to JOY without Oak waiting shows nothing new.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |
| Healed, at the counter, with nothing to say where next. | The chevron over the mat. Oak is on the other side of it. |

## How it was made

`tools/playtest/firstRaid.mjs --catch --try-the-ride --home --shots` on a test-mode build of each side, frame `home-joy-done`: before is main at 82f3953cd, after is this branch. The driver now also reports whether the way out is shown at that moment.

## Not changed here

Coming out of the door, the partner appears only once the player takes their first step, as a follower does. Oak's "The POLICEMAN wants a word. This way!" is said before that step, so CHARMANDER is missing for that one line and is at heel by the POLICEMAN. That is how the partner is drawn, so it is not this lane's call.
