# The favours list names the room it is opened in

The first mission sends a newcomer to THE RAID ARENA's rail. O opens the favours list there, and its title said **THE HARBOUR > FAVOURS** while the player stood indoors in the arena. Every other screen opened in a room names that room (OAK'S LAB > THE BOARD). The list now takes the name over the room's door (`base/rooms.ts`), so at the rail it reads **RAID ARENA > FAVOURS**. Opened out in the yard it still says THE HARBOUR.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures are `after-favours.png` from `node tools/playtest/missionWords.mjs <url> <dir>`. The before was run on a build without this change and the after on a build of this change. Every one of its checks passes on both.
