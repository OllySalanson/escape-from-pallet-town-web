# The two shut quarters on the telescope are storms, not boxes

**The feeling:** the glass swings past two banks of black cloud with a badge's shape in each.
"What's under THAT?"

THE COAST and THE MARSH are shut until MISTY and KOGA are beaten. The telescope laid a heavier
cloud over each, but filled in its districts' rectangles as they stand: two flat grey boxes, which
read as pictures that had not loaded once Oak began swinging the glass past them. Olly had said the
same of the harbour's cloud: "huge squares of smoke" (1 Dec 2026).

Now each is a storm that curls at its edge (`sealedBank` in `src/game/base/sealedQuarters.ts`),
drawn the way the harbour's cloud is. The badge pressed in it, what its card says and what opens it
are as they were.

| | Before | After |
|---|---|---|
| The whole vale, 1280x720 | ![before](before-whole.png) | ![after](after-whole.png) |
| On the first gym, 1280x720 | ![before](before-gym.png) | ![after](after-gym.png) |
| 412x915 | ![before](before-phone.png) | ![after](after-phone.png) |
| 375x667 | ![before](before-small-phone.png) | ![after](after-small-phone.png) |

A save that walked those quarters before there was a gym on them has nothing bare at the storm's
edge: the ordinary cloud lies round it there.

![a save that has walked every tile](after-old-save.png)

## How they were made

`node tools/playtest/firstGym.mjs <url> <out> <name>`, and again with `--phone=portrait` and
`--phone=small`, against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build
--base=/`): the first gym's own branch (#1903), and this one. The old save is the same driver with
every tile of the vale marked as walked.
