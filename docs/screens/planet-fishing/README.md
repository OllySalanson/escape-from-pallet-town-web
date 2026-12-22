# TEAM PLANET go fishing

Mission 5 sends you to THE ANGLERS' STAGE for the ANGLER's TACKLE BOX, which TEAM PLANET ran off with. They have stopped to use it. MEOWTH has the rod. You come along, the float goes under, and whatever has it is as long as the three of them put together. They take hold of each other, and go with it.

![The float goes, a long shadow comes up, they take hold of each other and are towed off up the river](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

A picture at a time, at the size a laptop draws it:

![A "!" over MEOWTH, the shadow, PLUTO holds MEOWTH, VENUS holds PLUTO, and all three are gone but for their boots](going.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetFishing.mjs <build url> <out> --seed=5 [--phone=portrait|small]
    node tools/playtest/planetFishing.mjs <main's build url> <out> --seed=5 --before

`--way=leave|reload` plays the other ways it can go, and `--live` lets it run at real speed. The float and the boots are drawn by `scripts/draw-planet-fishing.mjs`; the rod, the shadow and the foam are drawn as it plays.
