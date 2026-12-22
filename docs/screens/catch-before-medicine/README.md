# A catch is kept safe before medicine is

**The feeling:** the raid is lost, the card comes up, and the PIDGEY is standing there beside the
partner. "At least I kept my PIDGEY."

Tilly (15 Dec 2026) caught a first PIDGEY, lost the raid, and came home with three Potions and
no PIDGEY. It waited where they fell for one raid, and was gone after it. THE LOCKER had filled
itself with the Potions at the door, and nothing asked it again once somebody needed the room. Now
a Pokémon caught on a raid takes a free Pokémon's place in it the moment it is caught, and medicine
gives up only the squares it needs (Olly's pick, 22 Dec 2026; `src/game/run/catchKeptSafe.ts`).

| Before | After |
|---|---|
| ![before](before.png) | ![after](after.png) |

On phones held upright, 412x915 and 375x667:

| 412x915 | 375x667 |
|---|---|
| ![after](after-phone.png) | ![after](after-small-phone.png) |

Nothing is ever put out of the locker for it but medicine: a Pokémon, a find or a piece of gear the
player put there stays. So it keeps the first catch of a raid, and a second is at risk as before.

## How they were made

`node tools/playtest/catchKeptSafe.mjs <url> <out> <name>`, and again with `--phone=portrait` and
`--phone=small`, against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build
--base=/`): `main` (with `--before`), and this branch. It catches a PIDGEY in the real fight on a
new save's first raid and stands still until the raid is lost.
