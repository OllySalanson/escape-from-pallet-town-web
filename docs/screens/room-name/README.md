# A room says its name on the way in

The cynic's row 31: inside, the Pokémon Center and Oak's Lab were a small room
in a large black field with no name shown. FireRed does this too, which is why
it was the report's lowest row.

Walking into a room through its door, or up or down its stairs, now drops in
FireRed's map-name board at the top left with the room's own name (the name over
its door, `BaseRoom.name`), as the harbour drops in THE HARBOUR and the names of
its parts. Put back in a room after a screen or a fight, it says nothing again.

| Before | After |
| --- | --- |
| ![](1280x800-before.png) | ![](pokemon-centre-1280x800-after.png) |

![OAK'S LAB](oaks-lab-1280x800-after.png) ![BROCK'S WORKSHOP at 800x600](brocks-workshop-800x600-after.png)

The before is the cynic's own shot. The afters were made with the new
`node tools/playtest/roomName.mjs <test-mode build> <out> --window=<size>`,
which walks through each keeper's door and fails if the board does not say the
room's name. It fails on the old build, where the board says nothing.
