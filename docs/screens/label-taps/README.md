# A key drawn on the game is a button

The new-phone testers, 22 Dec 2026. In the first minute of a new game the rail of THE RAID ARENA says
`[OK] LOOK DOWN` in a white box. Jess tapped it. The tap went through to the floor behind and walked
Jess away down the carpet: four times out of four, up to nine steps.

Now a tap on a key the game draws, or on the words beside it, presses that key and goes no further. That is
every line of keys on the game's own picture: the harbour's hints, THE POINT's coin telescope, the
minigames and their cards, choosing a POKéMON in a fight. So do `BACK: STOP EVOLVING` and the ring a landing
is stuck with.

Each pair is the same new save, the same upright iPhone (390x844) and the same real touch, on `main` and
on this branch.

| The rail | `LOOK DOWN` tapped, before: walked away | After: looking down |
| --- | --- | --- |
| ![](rail.png) | ![](rail-before.png) | ![](rail-after.png) |

| POKéMON JUMP | "stop" tapped, before: a jump | After: stopped, and the card is up |
| --- | --- | --- |
| ![](jump.png) | ![](jump-before.png) | ![](jump-after.png) |

## Making them again

`node tools/playtest/labelTaps.mjs <test-mode pixels build url> <dir>` on this branch's build, and with
`--before` on `main`'s. It fails if a label does not do what it says.
