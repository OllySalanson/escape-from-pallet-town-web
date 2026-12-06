# POKéMON JUMP's score plate stands over the vine

The phone hunt, 6 Dec 2026. At the top of every swing, the vine in the Game Corner's POKéMON JUMP
ran straight through the SCORE and JUMPS plate in the top corner. The plate and the keys line
under the jump had been put in the same container as the backdrop, at depth 0, and a child's
depth only sorts against the other children of its container, so the vine (depth 2), the jumpers
and the worn patch's lip were all drawn over them. It shows on every screen size, not just phones.

Now the backdrop and Venusaur are one container, and the plate and the keys line are another,
standing over the whole field (`JUMP_LAYERS` in `src/game/scenes/pokemonJumpLayers.ts`).

| Before (`main`) | After |
| --- | --- |
| ![](before-360x740.png) | ![](after-360x740.png) |

## How it was made

A throwaway driver on a `VITE_EPTW_TEST_MODE=pixels` build, on `DEVICES.narrow` (360x740) from
`tools/playtest/phone.mjs`: a new save takes CHARMANDER, the harbour opens POKéMON JUMP
(`openGameCorner('jump')`), and OK on the touch pad starts the game and jumps; the picture is the
seventh jump. The "before" is the same driver against a build of `main`.
