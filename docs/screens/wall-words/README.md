# Oak's wall map says what's known in the game's own voice

THE WALL MAP in OAK'S LAB, a map close up (`HubScene.wallMapInspectView`, `hub/dropIn.ts`):

| Where | Before | After |
|---|---|---|
| Worth going for, none walked | Rare things are found on this map, but not in any place you have walked. | There's rare stuff on this map, but not anywhere you've walked. |
| Doors, ways out | 9 doors to find. Each is named here once you have walked to it. | 9 doors to find. Walk to one, and it's named here. (Walk to it, for one) |
| Wildlife, none walked | You have walked none of this map. Whatever lives here, nobody at base can tell you. | You haven't walked any of this map. Nobody at base can say what lives here. |
| A prize, pointed at | ... You will see it from a distance, and you lose it if you don't make it out. | ... You'll spot it from a way off, and lose it if you don't make it out. |
| Wildlife, pointed at, by night | ... Met there in the wild, and it is night: some of it only comes out after dark. | ... Met there in the wild. It's night, and some of it only comes out after dark. |

The doors line said "Each" of one door as well.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

A new save, read down with PG DN. Taken by a scratch copy of `tools/playtest/wallMapShots.mjs` that reads on once after each close-up, against `VITE_EPTW_TEST_MODE=pixels` builds of main (before) and of this change (after). The two pointed-at lines are the help line under a row, pinned by no picture here.
