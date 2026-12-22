# The clock that grows

**The feeling:** when the third raid lands, the player sees their clock wind itself up from 2:30
to 5:00, feels trusted with a longer raid, and tells a friend "the third time, they doubled my
clock".

A save's first two raids now run on 2:30 and every raid after on 5:00 (Olly, 22 Dec 2026). The
five new players of 15 Dec took between 1:15 and 2:02 over those two raids, so on five minutes
the clock was never part of the game: "neither raid has scared me yet". Half a minute more than
the slowest of them, so nobody loses to it.

The change to 5:00 is seen, not told. Once the third raid is the player's to walk, "+2:30" pops up
over their head, flies into the clock as a find flies into the pack, and the clock takes it in ten
clicks, its digits green and its window jumping, up to 5:00 with a small bell. A second and a
half, once ever, over a player who can already walk, and it says no words. With less motion asked
for, the "+2:30" stands still and the clock reads 5:00 at once.

| | Before | After |
|---|---|---|
| Raid two | ![before](before-raid-2.png) | ![after](after-raid-2.png) |
| Raid three, just landed | ![before](before-raid-3.png) | ![after](after-raid-3-up.png) |
| A second later | the same | ![after](after-raid-3-winding.png) |

On phones held upright, 412x915 and 375x667:

| 412x915, before | 412x915, after | 375x667, after |
|---|---|---|
| ![before](before-phone.png) | ![after](after-phone.png) | ![after](after-small-phone.png) |

What goes with the shorter clock, so it is fair:

- Nothing is ever taken off it. Joy brings a fainted Pokémon round for nothing before either raid,
  and the rim offers no waiting for dusk or full dark, which costs a minute.
- On those raids the ride home waits until the mission's thing is found, and at a minute left Oak
  says to leave it and calls the ride anyway. A minute left of 2:30 is only a minute and a half
  in, just as the five players were reaching the thing, so on the short clock he calls it at 0:30.
- Oak's wireless no longer says "Two minutes left. Head for home!" half a minute into a raid.

## How they were made

`node tools/playtest/clockGrows.mjs <url> <out> <name>`, and again with `--phone=portrait` and
`--phone=small`, against two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build
--base=/`): `main` at 6c4839f47, and this branch. It plays the landing of raids two and three and
steps the third a twentieth of a second at a time, so each picture is of a known moment.
