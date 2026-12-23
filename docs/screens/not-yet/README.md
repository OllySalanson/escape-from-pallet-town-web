# Turned back at the doors, and told what comes first

Two friends on their first night, 23 Dec 2026: SAM was waiting in a room, and JO set off out of THE RAID ARENA to find them, first in MISSION 1 and again in MISSION 2. Both times OAK ran down and said "Not that way! The pit's over here!", and nobody said what JO had to do before the doors would open.

Now he names it. Today's game is on the left of each picture, this change on the right.

| | MISSION 1 | MISSION 2 |
| --- | --- | --- |
| Laptop, 1280x720 | ![](mission-1-laptop.png) | ![](mission-2-laptop.png) |
| Phone, 412x915 | ![](mission-1-portrait.png) | ![](mission-2-portrait.png) |
| Small phone, 375x667 | ![](mission-1-small.png) | ![](mission-2-small.png) |

## How these were made

A test-mode build of `main` and one of this change, a step at a time, on GitHub's machines (`tools/playtest/filmOnline.mjs`):

    node tools/playtest/feel/clip.mjs <build> <out> --moment=outTooSoon,outBeforeHerBag [--window=1280x720|--device=portrait|small]

Each fails if the player is let out, if OAK does not walk them back, or if he does not say what comes first.
