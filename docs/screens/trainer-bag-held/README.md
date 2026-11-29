# A trainer's bag, walked onto with the arrow held

In Cerulean Gym, Misty beaten, Swimmer Luis beaten and his beach bag dropped
beside him. The player walks onto the bag holding the arrow key down, as a
player walks, and lets go a moment after.

- `before.png`: the search opened on the step onto the bag (the blue flash) and
  the still-held arrow closed it on the next frame and walked on: the player is
  two tiles past the bag, with no panel, and the bag says `OPENED` so a passing
  step will not open it again.
- `after.png`: the arrow that walked onto the bag is spent when the search
  opens, so the player stops on it and the panel stays up, searching.
- `after-found.png`: a moment later, the piece has come to light and can be
  taken with its number, SPACE, or dragged to the PACK tile.

Made with two test-mode builds (`VITE_EPTW_TEST_MODE=1 npx vite build`), the
before one without the fix, each served under its Pages subpath:

```
node tools/playtest/raid.mjs <build url> --pixels --window=pixel --seed=7 \
  --insertion=greystone-vale-the-strand --beaten=vale-gym-misty --level=60 \
  '--moves=Razor Leaf|Vine Whip' --steps=into:179:216:up --rob=1 --held \
  --skip-contract --shot=<dir>/before.png
```

`--held` is the walk onto the bag with the key held down; without it the
driver taps once a tile, which never showed the fault.
