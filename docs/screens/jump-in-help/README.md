# What JUMP IN says, said plainly

Pointing at JUMP IN on THE RIM's card, the help line said **Down into the pit: there is no way back from here, and the raid starts.** That's a colon-list line, uncontracted, with the thing that happens put last. Now it says **Jump, and the raid starts. Once you're down, there's no way back.** When something is pressing (a hurt team, a Pokémon a wipe would lose, a job longer than the clock), the line says it first. That version's ending, "Once down, there is no way back.", becomes **Once you're down, there's no way back.** to match.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both pictures come from a one-off copy of `tools/playtest/menuShots.mjs`, not committed. After its `rim` picture, it sends JUMP IN a `mouseover` (pointing answers with the help line, `MenuOverlay`) and takes another. It ran on `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The red banner over the card is a separate line, changed in #1443. The before build had that change and the after build did not, so the banner differs between the two pictures.
