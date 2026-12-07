# One more, or the ride? The stake past Joy's bag

**The feeling:** Joy's bag is in the pack, the compass has swung to the ride, and a few steps the other way something glints. The player feels greed, takes it or doesn't, and tells a friend "I went back for the money and BLUE came round the corner".

Round 2 of the first-session critic ranked this first: there was no greed in a greed game. Since the portal's cloud came in, a new save's first raid is MILLBROOK alone. That ground has no seat for the raid's stake, which needs to be 90 steps out and 60 from a way out (`stakeGround` in `src/game/world/raidStake.ts`). So on all 40 seeds measured, the first raid laid none of its three prizes: not the stake, and not the ₽10 and ₽25 on the way to it. Between the bag and the ride there was nothing to stop for. The lift's chase (#1597) is built to catch whoever stops, and it had nothing to catch them with.

`layStakePastTheThing` lays the raid's stake, ₽75 on a new save's first raid, a few steps past the bag:

- 5 to 10 steps on from it, and in sight of it on the smallest screen;
- past it from the landing, so the walk in reaches the bag first;
- at least 4 steps further from every open way out than the bag is. That is the side the lift's hunter comes from (`HunterPack.comeFor` sends it from the far side of the ways out).

The compass stays on the ride Oak has just named; only the glint asks. It is laid on 31 of 40 first raids. On the other nine the bag lies in a pocket that only opens towards the ride, so there is no tile the wrong way, and the raid is as it was. Every raid whose ground has a seat for a stake lays its trail as before, mission 2 included.

## Pictures

| | |
|---|---|
| `bag-found.png` | Main on the left, this change on the right, at the moment the bag is found on a first raid at 1280x720. On the right the ₽75 glints six steps east, the way BLUE will come. |
| `four-raids.png` | Four first raids (plan seeds 3, 12, 16 and 21), drawn from the vale's own tiles around the bag (white). The dotted walk to the ride is green; the ₽75 (gold) is 6 to 10 steps the other way. Main lays nothing on any of them. |
| `the-chase.png` | The greedy run: the ₽75 taken with BLUE already coming, then BLUE catching up on the walk out. |

## What a greedy first raid did

`tools/playtest/firstRaid.mjs --catch --greedy`, on a test-mode build of this change at 1280x720, game seconds:

| | |
|---|---|
| 83.2s | "You found the MEDICINE BAG!" at 97,132, and Oak calls the bike to WESTWARD ROAD. By the time the boxes are read, BLUE is already coming. |
| 84.1s to 85.3s | Six steps east to the ₽75 at 103,132. BLUE is out at 113,136, the same side. |
| 98.2s | On the 65-step walk out, BLUE catches up: "Whatever you found, loser, it's mine!" |
| 104.5s to 114.0s | The fight with BLUE's EEVEE, won. |
| 126.6s | Out by WESTWARD ROAD with ₽107: the stake and BLUE's ₽32. |

An honest note on what it did not show. Where the ride is far, BLUE catches up whether or not the money is taken. Another run, dealt no stake, walked 69 steps straight out and BLUE caught it too. So on a far ride the ₽75 costs a couple of seconds, not the fight. The fight is what the clock and the ride's distance decide, and the critic's open needs-decision about a shorter clock for the guided missions is the lever for that.

## Directions not taken

- **Put the bag in a cache with more inside**, as mission 2's MEOWTH's hoard is: greed would be staying to search. That is mission 2's moment already, and raid 1 doing the same would spend it before mission 2 arrives.
- **Lay the ₽10 and ₽25 trail as well**, with shorter floors so MILLBROOK fits: that is money on the way, with nothing risked for it, and one more thing to learn in the raid's first seconds.
- **Have the compass offer it** (OUT · OR ₽75, as free play's does after a mission's thing): the compass is never turned towards a hunter, and the lift's hunter is already after the player by then. A compass that sent a newcomer at it would be the game's fault; a glint they choose to walk to is theirs.

## How they were made

Test-mode builds made with `VITE_EPTW_TEST_MODE=pixels npx vite build`, one of main and one of this change, each served on a port of its own.

- `bag-found.png` and `the-chase.png` are frames from `node tools/playtest/firstRaid.mjs <url> <dir> --window=1280x720 --shots --catch`, run on main's build, and with `--greedy` on this change's. A first raid's seed is random, so the greedy run was started again until it was dealt a stake (the driver names the stake as the raid opens).
- `four-raids.png` is drawn by `tools/tileset/mapPicture.mts`'s `drawWorldMap` around the bag of `generateRunPlan` for each seed, with the walks read off `stepDistances`.
