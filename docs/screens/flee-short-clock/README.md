# Running from a hunter costs a share of the raid's own clock

**The feeling:** LORELEI catches you with the key in your pack, you run, and there is still a raid
left to get home in.

An escape cost 40 seconds, then 60, and up to 120, all set for a five minute raid. A save's first
two raids go down with 2:30, so there one escape was over a quarter of the clock, and a new player
who ran once finished with nothing to spare (usability test, 22 Dec 2026). It is the same share of
whatever clock the raid went down with now (`src/game/run/fleePenalty.ts`):

| The raid's clock | 1st | 2nd | 3rd | 4th | 5th and on |
|---|---|---|---|---|---|
| 5:00, as before | 40s | 60s | 80s | 100s | 120s |
| 2:30, raids one and two | 20s | 30s | 40s | 50s | 60s |

FLEE's own label, the raid clock, the price that falls off it and the line on the full report all
read that one number.

| | Before | After |
|---|---|---|
| FLEE, 1280x720 | ![before](before-flee.png) | ![after](after-flee.png) |
| Back on the map, 1280x720 | ![before](before-clock.png) | ![after](after-clock.png) |
| 412x915 | ![before](before-phone.png) | ![after](after-phone.png) |
| 375x667 | ![before](before-small-phone.png) | ![after](after-small-phone.png) |

Raid two, THE BOLTHOLE KEY, played with one FLEE from LORELEI:

| | Before | After |
|---|---|---|
| Left at the gate, 1280x720 | 1:05 | 1:25 |
| Left at the gate, 412x915 | 1:05 | 1:20 |
| Left at the gate, 375x667 | 1:05 | 1:20 |

## How they were made

`node tools/playtest/keyRaid.mjs <url> <out> --flee --window=1280x720`, and again with
`--phone=portrait` and `--phone=small`, against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels
npx vite build --base=/`): `main` at 39921a4dc, and this change on it.
