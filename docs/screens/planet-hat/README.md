# The SUN HAT gets up and runs

The last raid of all was the one with nobody on it. The little girl's hat lay in the grass, you picked it up, and that was the run up to the end of the story.

Now it lies beside a picnic, and there is a tail sticking out of the back. Go near it and it gets up. There are two eyes under it. It drops down over them, and TEAM PLANET's MEOWTH is off round the rug as fast as it can go, in a hat it cannot see out of.

Chase it and it is always just round the corner. **Turn round, and it runs into you.**

![The hat gets up, runs round the picnic rug, laps the player and runs into the back of them, and the hat goes from its head to theirs](whole.gif)

| | Before: a hat on the ground | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

There is no getting it wrong. Chase it and it laps you, and has you in the back of the legs. Stand still and it finds you. In a hurry, press OK as it goes by and the hat is yours. Walk off, and after four times round it is giddy and the hat falls off.

![MEOWTH sat down with stars round its head, and then off home with the sandwich](sees-stars.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetHat.mjs <build url> <out> [--way=turn|chase|stand|tap|leave|reload] [--phone=portrait|small] [--still]
    node tools/playtest/planetHat.mjs <build url of main> <out> --before
