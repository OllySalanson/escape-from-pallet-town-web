# One thing, one row

The captain, 3 Dec 2026: "In the crates, when you beat a trainer or something, there's often like a repel, a rare find, and then another repel right afterwards."

A search listed a thing once per unit. So when a bag's prize was a pair, the first one came to light as `LOCKPICK - RARE FIND` and the second as a plain `LOCKPICK`, which read as an everyday thing turning up after the prize. One rare find or treasure in four is a pair or three of something, and 24 of the 56 caches listed one thing twice. Now a thing is one row with how many, as a pile on the ground, FireRed's bag and a Tarkov stack say it, and its key or tap takes all of it.

| | before | after |
|---|---|---|
| A ledger bag searched: a Linen Roll, and two Lockpicks as its rare find | ![](before/1-bag-searched.png) the prize, then a plain copy of it | ![](after/1-bag-searched.png) `LOCKPICK x2 - RARE FIND` |
| Its prize row taken by its number key | ![](before/2-bag-row-taken.png) one Lockpick, the other still to take | ![](after/2-bag-row-taken.png) both |
| Two Repels and a Potion on one tile | ![](before/3-pile.png) `REPEL`, `POTION`, `REPEL` | ![](after/3-pile.png) `REPEL x2`, `POTION` |
| The Repels' row taken | ![](before/4-pile-row-taken.png) one Repel | ![](after/4-pile-row-taken.png) both |
| On a phone (412x915), the bag searched | ![](before/phone-bag-searched.png) | ![](after/phone-bag-searched.png) |
| On a phone, the prize row tapped | ![](before/phone-row-tapped.png) one Lockpick | ![](after/phone-row-tapped.png) both |

## How they were made

A test-mode build of `main` (before) and of this branch (after), each served under its Pages path on its own port:

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web --emptyOutDir
python3 -m http.server <port> --bind 127.0.0.1 --directory <dir>
node tools/playtest/stackedFinds.mjs http://127.0.0.1:<port>/escape-from-pallet-town-web/ <out dir> --device=desktop
node tools/playtest/stackedFinds.mjs http://127.0.0.1:<other port>/escape-from-pallet-town-web/ <out dir> --device=portrait
```

`stackedFinds.mjs` deploys a fresh save into the vale, lays a beaten ledger man's bag beside the landing (a Linen Roll, and two Lockpicks as its rare find) and, after it, two Repels and a Potion on one tile, through the raid's own session as a fight and the pack would have laid them. It takes the Lockpicks' row and the Repels' row with a number key on a desktop and a tap on a phone, and prints what the panel said and what the pack held at each picture.
