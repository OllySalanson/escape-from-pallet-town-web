# The harbour cloud driver's second breath waits for the POLICEMAN

`tools/playtest/harbourCloud.mjs` stage 4 claimed THE BOLTHOLE's cloud lifts by
itself, with no grey to wait on, as soon as the save has earned it. Since Oak
began walking the player round after the first two missions, the house's cloud
waits for its key handed to the POLICEMAN at its shore, as the square's waits
for Joy (`BaseScene`, `tourKeeperWaits`; `base/oakEscort.ts`). The game was
right and the driver was stale.

Stage 4 now plays it: the house waits with the POLICEMAN at its shore, the
player walks to his open side and speaks to him, and the house wakes.

| At his shore, the house under cloud | Spoken to, THE BOLTHOLE awake |
|---|---|
| ![the policeman](policeman-at-the-shore.png) | ![awake](bolthole-awake.png) |

Made by the driver itself, on a `VITE_EPTW_TEST_MODE=1` build served with
`vite preview` at its default window.
