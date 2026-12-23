# Two friends land side by side

Two friends on their first night, 23 Dec 2026: SAM and JO jumped together and came down on one and the same square. Each of them saw one person, with "JO BESIDE YOU" in the corner.

Now each has a square of their own beside the landing, their Pokémon on the outsides, and a friend turns to you with a hand up as you land. Today's game is on the left of each picture, this change on the right.

![Today's game on the left and this change on the right, SAM's laptop and JO's phone in each: on the left the two come down on one square; on the right side by side, each with a hand up](together.gif)

| | Before, and after |
| --- | --- |
| SAM's laptop, 1280x720 | ![](laptop.png) |
| JO's phone, 412x915 | ![](portrait.png) |
| JO on a small phone, 375x667 | ![](small.png) |

## How these were made

A test-mode build of `main` and one of this change on GitHub's machines (`tools/playtest/filmOnline.mjs`), two tabs of one browser with a save each, stepped a frame of each in turn:

    node tools/playtest/friendLanding.mjs <url> <out> --jo=portrait|small [--apart] [--film]

It fails if the two share a square, if either is out of the other's picture the moment both are down, if neither puts a hand up, or if anybody's Pokémon stands on somebody.
