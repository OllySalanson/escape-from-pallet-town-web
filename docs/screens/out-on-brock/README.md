# Out of BROCK's door, and back where he took you from

BROCK's crate home, he takes you from the pit's rail to see what he builds. Turn round and walk straight out, and you were put out in the street by yourself: an arrow pointed off to the ANGLER, and you could walk past it, go back to the pit and jump without ever hearing what the ANGLER wants. Now his door leads back to the rail, and the ANGLER is there with the TACKLE BOX to ask for.

Walked out on, he does not take you in a second time when you come back to the game.

Today's game is on the left, this change on the right.

![Today's game on the left and this change on the right: the player walks straight out of BROCK's workshop. On the left they stand alone in the street. On the right they are back at the pit, and the ANGLER asks for the TACKLE BOX](door.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](portrait-before.png) | ![](portrait-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

## How these were made

A test-mode build of the game before and after, a step at a time, on GitHub's machines (`tools/playtest/filmOnline.mjs`):

    node tools/playtest/feel/clip.mjs <build> <out> --moment=outOnBrock [--window=1280x720|--device=portrait|small]

It fails unless the ANGLER has asked.
