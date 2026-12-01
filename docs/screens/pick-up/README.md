# Picking things up on a phone

The captain, 1 Dec 2026, playing on a phone:

1. A search's rows said 1, 2, 3 to take each thing, and a phone has no number keys.
2. Off a beaten trainer's bag and back on to it, nothing offered to pick anything up.
3. A Great Ball the full pack refused, and the Poké Ball put down to make room for it, lay on one tile, and stepping back picked up what fitted under the one picture on top.

Every picture is a Pixel 7a-sized phone held upright (412x915 at 2.625x), played by touch after the deploy: the d-pad tapped to walk, OK and the rows tapped where they are drawn.

| | before | after |
|---|---|---|
| A bag searched: the Great Ball's row tapped | ![](before/2-row-tapped.png) nothing taken | ![](after/2-row-tapped.png) taken, and the footer says TAP ONE TO TAKE |
| Off the bag and back on | ![](before/3-back-on-the-bag.png) nothing | ![](after/3-back-on-the-bag.png) the search, where it was left |
| The Great Ball and the dropped Poké Ball on one tile | ![](before/5-pile-underfoot.png) both under the player's feet, and nothing on screen says what is there | ![](after/5-pile-underfoot.png) ON THE GROUND, each a row with its own picture |
| Taking from it | ![](before/6-pile-taken.png) OK picked up the Great Ball and refused the Poké Ball in one line | ![](after/6-pile-taken.png) the Great Ball's row tapped, the Poké Ball left to choose |

`before/1-bag-searched.png` and `after/1-bag-searched.png` are the bag as the search opens on it.

## How they were made

A test-mode build of `main` (before) and of this branch (after), each served under its Pages path:

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web --emptyOutDir
python3 -m http.server <port> --bind 127.0.0.1 --directory <dir>
node tools/playtest/pickUp.mjs http://127.0.0.1:<port>/escape-from-pallet-town-web/ <out dir>
```

`pickUp.mjs` deploys a fresh save into the vale, lays a HIKER'S BAG one step from the landing and, after the bag, a Great Ball one step the other way with the pack filled round it, through the raid's own session as a fight and the pack would have laid them, and prints what the search, the box and the pack said at each picture.
