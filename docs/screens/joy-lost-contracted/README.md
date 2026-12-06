# Joy says what a lost bag means in her own speech

When a raid had JOY's MEDICINE BAG and lost it, she says so at her counter.
Her second line had every contraction spelled out, which `npm run vale` flags
as machine-written speech (`Tells.NoContraction`): **As long as you are safe.
It will be lying in MILLBROOK again.** Now **As long as you're safe. It'll be
lying in MILLBROOK again.**, as she says everything else ("It's lying out there
somewhere in the village."). `medicine-bag`'s `lost` in
`src/game/hub/errands.ts`.

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

Made with a one-off copy of `tools/playtest/errands.mjs` that writes Joy's
favour as found once and not brought home (`found: 1, lossesHeard: 0`, no bag
in the vault), walks into the Pokémon Center and speaks to her twice, on
`VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this change
(after).
