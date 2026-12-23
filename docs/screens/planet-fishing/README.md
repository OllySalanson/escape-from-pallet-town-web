# THE TACKLE BOX is open behind them

Mission 5 sends you to THE ANGLERS' STAGE for the ANGLER's TACKLE BOX, which TEAM PLANET ran off with. They have stopped to use it.

They used to be towed off as soon as they saw you, and the box was lying in the grass a little way away. Now they never look round. They sit in a row with their feet over the edge and the box open behind MEOWTH, so you walk up behind them and take it.

**Then MEOWTH wants another lure.** Its paw comes back for one, pats about where the box was, and finds your head. It stops. All three turn round, and the float goes under.

![The three of them fishing, the box taken from behind MEOWTH, its paw on your head, all three turning round, and the great fish towing them off](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

The fish is still pulling as THE COVE comes home: it tows them in past the boats, round the rock and off again.

![THE COVE coming home, with TEAM PLANET towed round the rock on the end of the line](homecoming.gif)

It stays. From then on something long goes round the bay under the water with a red float behind it, and now and then it goes back down.

![The shadow and the float going round the rock in THE COVE](bay.gif)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/planetFishing.mjs <build url> <out> --seed=5 [--way=take|tap|poke|reload] [--phone=portrait|small]
    node tools/playtest/planetFishing.mjs <main's build url> <out> --seed=5 --before [--way=tap]
    node tools/playtest/bayShadow.mjs <build url> <out> [--every=200] [--phone=portrait|small]
    npx vite-node tools/film/frames.mts -- homecoming --told='{"bank":4}' --loop=20 --size=400x240 --out=<dir>

`--live` lets it run at real speed. The float and the boots are drawn by `scripts/draw-planet-fishing.mjs`; the rod, the paw, the shadow and the foam are drawn as it plays.
