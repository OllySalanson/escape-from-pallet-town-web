# What somebody asked you for stays in your bag

With the BOLTHOLE KEY in the bag, one press of X put it on the ground. The arrow went on pointing home, nobody said a word, and the bike took the player back without it. The next mission was the BOLTHOLE KEY again.

Now what somebody has asked for cannot be put down until it is home. There is no **Drop** along the foot, X shakes it and it stays, a mouse cannot let it go on the ground, and a full bag in a fight does not offer it. Once it is home it is a thing like any other.

Today's game is on the left, this change on the right.

![Today's game on the left and this change on the right: X is pressed on the BOLTHOLE KEY. On the left it goes on the ground. On the right it shakes and stays in the bag](key.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](portrait-before.png) | ![](portrait-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

## How these were made

A test-mode build of the game before and after, a step at a time, on GitHub's machines (`tools/playtest/filmOnline.mjs`):

    node tools/playtest/feel/clip.mjs <build> <out> --moment=dropTheKey [--window=1280x720|--device=portrait|small]

It fails unless they still have the key.
