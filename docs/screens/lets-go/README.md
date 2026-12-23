# One press of OK no longer leaves the room

A friend types the code, it works, and they press the big OK to go. The only button was LEAVE THE ROOM, already chosen: "You left the room." (Two friends on their first night, 23 Dec 2026: four times out of four, on the phone and on the laptop.)

LET'S GO stands first now, and OK is on it. In each pair: in the room, then after OK.

| | Before | After |
| --- | --- | --- |
| JO's phone, 412x915 | ![](portrait-before.png) | ![](portrait-after.png) |
| JO on a small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |
| SAM's laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |

Made on GitHub's machines by `tools/playtest/friendOk.mjs`, which fails if either press takes anybody out of the room.

The room is a place now (`docs/screens/friend-blocks/`), and the rule went with it: LET'S GO is the green button and ENTER's in every room, whoever made it and whether or not anybody else is in. It walks to the pit with the room still held.

| SAM, alone in the room | SAM, after ENTER | JO, just in | JO, after the green button |
| --- | --- | --- | --- |
| ![](blocks-sam-alone.png) | ![](blocks-sam-after.png) | ![](blocks-jo-in.png) | ![](blocks-jo-after.png) |

SAM is at a laptop, 1280x720, and JO on a phone, 375x667; the robot plays it at 412x915 as well.
