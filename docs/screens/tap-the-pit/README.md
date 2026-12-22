# Tap the pit and you go to it

A new phone player, 22 Dec 2026, in THE RAID ARENA for the first time, tapped the big Poké Ball gate at the top
of the red carpet. They walked up to it, turned right, and went on for 35 steps round the dark side of the pit.
"Where am I going? I pressed the door."

A tap anywhere in the pit used to mean the nearest place to land, however far off, and the walk was to the rail
over that. The gate counted as the pit.

Now a tap on the gate goes to the gate. A tap on the pit goes to the rail nearest you. A tap right on the light
of a place to land still goes round to it.

| The tap, on a phone | Before: 55 steps, far round the side | After: 20 steps, straight up the carpet |
| --- | --- | --- |
| ![](tapped-412x915.png) | ![](before-412x915.png) | ![](after-412x915.png) |

| 1280x720, the tap | Before | After |
| --- | --- | --- |
| ![](tapped-1280x720.png) | ![](before-1280x720.png) | ![](after-1280x720.png) |

| 375x667, the tap | Before | After |
| --- | --- | --- |
| ![](tapped-375x667.png) | ![](before-375x667.png) | ![](after-375x667.png) |

The Before and After are each after BACK, to show where in the hall the tap left them.

`node tools/playtest/tapThePit.mjs <test-mode build url> <out> --device=portrait|small|desktop` makes them, and
prints how far each tap walked.
