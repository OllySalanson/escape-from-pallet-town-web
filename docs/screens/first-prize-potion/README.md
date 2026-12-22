# The first prize is a Potion

**The feeling:** a few steps past Joy's bag something glints, the player goes back for it, and on
the very next raid it is in their pack when somebody needs it. "I went back for that one."

A save's first two raids laid ₽75 past the mission's thing, or money off the way in. Nothing sells
to a player that new, so the five of 15 Dec brought it home to nothing. Now it is one Potion
(Olly's pick, 22 Dec 2026; `OPENING_STAKE` in `src/game/world/raidStake.ts`), and it packs itself
for the next raid.

| | Before | After |
|---|---|---|
| Past Joy's bag, raid one | ![before](before-glints.png) | ![after](after-glints.png) |
| Taking it | ![before](before-taken.png) | ![after](after-taken.png) |

Raid one packed 3 Potions. The next raid goes down with 4:

![the next raid's pack](after-next-pack.png)

On phones held upright, 412x915 and 375x667:

| 412x915 | 375x667 |
|---|---|
| ![after](after-phone.png) | ![after](after-small-phone.png) |

A Potion and not a Poké Ball: the next raid packs every Potion it can, up to half the pack, and
never more than three balls, so a ball won on raid one would have stayed on the shelf at home.
From raid three the prize is what it was before: money, a TM or supplies.

## How they were made

`node tools/playtest/firstPrize.mjs <url> <out> <name>`, and again with `--phone=portrait` and
`--phone=small`, against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build
--base=/`): `main`, and this branch.
