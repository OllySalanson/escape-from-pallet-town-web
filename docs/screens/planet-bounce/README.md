# TEAM PLANET go into orbit on purpose

Mission 13 sends you to THE HONESTY BOX for the Game Corner's COIN CASE. TEAM PLANET have pegged their net out for a trampoline. VENUS lands too hard, and PLUTO is gone. She cannot get high enough to go after him, so MEOWTH gets on and helps.

![Two of them on a trampoline, one flung to a star, the other left behind until MEOWTH jumps on the end of it](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**What they leave behind.** The net stays, and says whose it was. The honesty box has a new note in it: "2 apples. Sorry. P."

![The player reads the net, which is still pegged out on the path with nobody on it](left-behind.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetBounce.mjs <build url> <out> --seed=4 --level=24 [--phone=portrait|small]
    node tools/playtest/planetBounce.mjs <build url> <out> --seed=4 --level=24 --before

`--way=leave|reload|late` plays the other ways it can go, and `--live` lets it run at real speed. The net is mission 11's, drawn by `scripts/draw-planet-net.mjs`.
