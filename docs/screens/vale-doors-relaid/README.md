# Greystone Vale's doors are laid again, not the whole vale built again

The game keeps one build of Greystone Vale (about 86 MB each), and three
things ask for it with different doors:
- the hall, with the save's doors;
- the standing board, with the same;
- a raid, with the portal's sandbags across every place still under the
  cloud, and the night door open after dark.

So JUMP IN built the whole vale again: on a phone at a quarter of a laptop's
speed (Chrome's CPU throttled 4x), 2.6 seconds inside one frame of nearly
five.

Every door on the vale but one only lays landmarks on ground it leaves as it
is: a keeper's sandbags, the cloud's sandbags and a Cut tree. Open or shut, the
map under them is the same map, and `buildMapLayers` lays every landmark last,
over whatever the ground drew. So a door like that can be laid again on the
last grid (`laysLandmarksOnly` and `composeMapFile` in
`src/game/world/mapAreas.ts`):
1. put back what was under it, kept from the build;
2. lay its landmarks for the new state;
3. make any doorway solid again, as composing does.

Rows no door touches are the last grid's own, so the two builds share nearly
everything. One build is still all that's kept.

The night door turns trees to sand, and wood is drawn from its neighbours, so
the night door still builds whole.

![Frame times after JUMP IN, before and after](jump-frames-390x844-cpu4x.svg)

| JUMP IN on a new save, 390x844, CPU 4x | Before (`main`) | After |
|---|---|---|
| The longest frame | 4,767 ms | 2,233 ms |
| Inside it: `HubScene.startRun` | 4,441 ms | 1,946 ms |
| Inside that: building the vale | 2,581 ms | under 50 ms |

At full speed in Node, building the vale whole takes about 800 ms and laying
its doors again 3 ms.

What is left in the jump:
- run generation (`startRun`);
- the raid's cloud being painted;
- `WorldScene.create`;
- the portal's mist, which #1751 cuts.

## The grid is the same, cell for cell

`src/game/world/composedDoors.test.ts` composes the vale through the door
states it is asked for:
- the hall's;
- a first raid's under the cloud;
- a night raid's, with and without the cloud;
- a keeper beaten and a tree cut;
- every keeper beaten and every tree cut;
- a raid under the cloud with one keeper beaten.

Each is held to `composeMapFileWhole`, which draws every door into the sketch
before building, as `main` did: every layer, the collision, the grass and the
ground, cell for cell. It also checks that each state was laid again where only
landmarks changed, and built whole where the night door changed. With the
put-back broken, it fails: a sandbag is left at 94,127.

## How it was measured

- A test-mode pixels build of `main` (3c9b75a57) and of this branch
  (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --sourcemap`), each
  served by `vite preview` in turn.
- One headless Chromium from `tools/playtest/browser.mjs` at 390x844, device
  pixel ratio 3, with touch, `?menumotion=1`.
- A new save, stepped through Oak to the first JUMP IN.
- Then the loop put back on the display's own frames at 60, with CPU
  throttled 4x (`Emulation.setCPUThrottlingRate`), and one tap on the pad's OK.
  A probe logged every `requestAnimationFrame`, and a CPU profile
  (`Profiler.start`) was read through each build's source maps.
- Stepped, test mode's clock runs ahead of real time. JUMP IN takes no press
  for half a second on that clock, so the tap was made only once the card read
  as armed.
- The machine was shared and busy (load 8 to 15 on 8 cores), and it draws
  WebGL in software, so frames between the bars are the machine's. The bar
  that matters is one frame of the game's own script, and the profile accounts
  for it.
