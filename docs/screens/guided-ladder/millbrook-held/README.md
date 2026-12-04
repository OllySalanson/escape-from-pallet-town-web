# Millbrook held by the portal's cloud

Before: a new save's first raid dropped into MILLBROOK with the whole vale open
round it. Every road out of the mill town ran on into four hundred tiles of
places a newcomer had no reason to be in yet.

After: the portal's cloud lies over the vale the way it lies over the harbour's
shut places, and only a mission brought home lifts it. With no mission home a
raid is held to MILLBROOK; the first one home lifts THE CROSSING; the second
lifts the rest of the vale.

| Before | After, no mission home |
|---|---|
| ![](before-bridge.png) | ![](after-bridge.png) |
| ![](before-drove-road.png) | ![](after-drove-road.png) |
| ![](before-south-hedge.png) | ![](after-south-hedge.png) |

1. `after-bridge.png` - the bridge road east into THE CROSSING. The Toll Keeper
   stands at the cloud's edge ("Cloud's over my bridge. Professor Oak says
   nobody crosses till he says."); the road under the cloud is a shut door: walking
   into it makes the cloud give and settle, and pressing at it says "The
   portal's cloud lies over the road, thick as wool."
2. `after-drove-road.png` - the drove road north to HIGH MOOR, under the cloud.
3. `after-south-hedge.png` - MILLBROOK's south hedge. The cloud's edge laps over
   the trees as one bank: a tree at the edge goes into it whole.

After the first mission home:

4. `after-first-mission-bridge.png` - THE CROSSING is open and the Toll Keeper
   has gone home.
5. `after-first-mission-crossing.png` - THE CROSSING's east edge, the rest of
   the vale still under cloud.

Made with test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`)
of `main` and of this change, each served statically, and

    node tools/playtest/exitRides.mjs <url> <out> bridge:124:158 drove:94:131 south:100:189 --missions=0
    node tools/playtest/exitRides.mjs <url> <out> bridge:124:158 east:186:162 --missions=1

`--missions=N` sets how many missions the save has brought home (the playtest
drivers otherwise deploy with the whole vale open). The before shots were taken
with `main`'s own copy of the driver, which has no `--missions`.
