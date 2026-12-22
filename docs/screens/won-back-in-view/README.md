# The place you won back, in the picture

A new phone player, 22 Dec 2026: you bring a mission's thing home, the cloud
rolls off a building, and on an upright phone that building was off the edge.
Now the camera slides to it while it sparkles, holds, and comes back to you.

- `fourteen-portrait.png`: all fourteen on a 412x915 phone, a moment into the
  sparkle. The top two rows are before, the bottom two are now.
- `fourteen-small.png`: the same on a 375x667 phone.
- `the-slide-phone.png`: OAK'S LAB, which was right out of sight: the film ends, the
  camera slides, holds and comes home, a quarter of a second between pictures.

| Phone | Whole in the picture before | now | Whole for at least |
| --- | --- | --- | --- |
| 412x915 | 3 of 14 | 14 of 14 | 1.5 seconds |
| 375x667 | 0 of 14 | 14 of 14 | 1.6 seconds |

Where the place is in the picture already the camera does not move. It waits,
though, if a film is next: TEAM PLANET's used to be up 0.8 of a second after
BROCK'S WORKSHOP began to sparkle, on a laptop too.

Made by `tools/playtest/cameHome.mjs` through `tools/playtest/filmOnline.mjs`: a
save for each mission with its thing in the chest, CONTINUE, OAK's walk and every
box on it pressed through, the homecoming film skipped, and the camera read every
50ms until the player has it back. It fails if a place is ever not whole for
seven tenths of a second, or if the camera does not come back.
