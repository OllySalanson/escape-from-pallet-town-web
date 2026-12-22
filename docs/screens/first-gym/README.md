# Oak shows the first gym

**The feeling:** the last mission is done, Oak says "Now, to the telescope!", and the glass swings
over the whole vale by itself and stops on a gym. "So THAT's what's next."

After the fourteenth mission Oak said "I'll be in my lab!" and the goals went quiet: nothing
pointed at a gym (Olly, 22 Dec 2026: "Oak should take the player to the first or should point at
the first gym"). Now he walks the player on from the harbour's ending into THE RAID ARENA and up
to the telescope. It opens by itself, swings from the whole vale to CERULEAN GYM, and MISTY's
badge drops on to its roof (`src/game/base/firstGym.ts`).

| | Before | After |
|---|---|---|
| The hall, every mission done | ![before](before-hall.png) | ![after](after-1-on-the-mat.png) |
| The telescope | ![before](before-glass.png) | ![after](after-6-the-gym.png) |

The swing, a frame at a time:

![the swing](after-swing.png)

On phones held upright, 412x915 and 375x667:

| 412x915 | 375x667 |
|---|---|
| ![after](after-phone.png) | ![after](after-small-phone.png) |

- Any press ends the swing at once, and with less motion asked for there is none: the glass opens
  on the gym.
- The badge stays on the glass afterwards, on the next gym's door, until every gym is beaten. OK
  on it goes to the way in nearest it.
- A player who let go of Oak's walk finds him on the hall's mat the next time they walk in. One who
  reloaded on the way, or finished the missions before this was built, finds him beside them in the
  yard on CONTINUE, and he walks them there.
- The result screen's next card says the gym too, before any job.

## How they were made

`node tools/playtest/firstGym.mjs <url> <out> <name>`, and again with `--phone=portrait` and
`--phone=small`, against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build
--base=/`): `main` at 0ca5c3ee9 (with `--before`), and this branch. `node tools/playtest/oaksTour.mjs <url>
<out> --mission=14` plays the walk there from the last hand-over.
