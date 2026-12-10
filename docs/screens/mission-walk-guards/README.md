# A fight on a mission's own walk is one a friend's team wins

The mid-game look (10 Dec 2026) played missions 6 to 9 from a save after
mission 5, with the team a friend has by then - CHARMANDER Lv 6, PIDGEY Lv 2,
EEVEE Lv 5-6 from mission 7 - and two of the four raids lost the pack to a Lv 9
Pokémon: mission 6 to PINE HOLLOW's VENONAT, mission 8 to the DODUO at THE
APPLE CART on the way out with the WATERING CAN.

Missions 4 to 10 were then measured as a friend plays them: walked as the
compass leads, from each landing a straight friend holds, fighting everything
met, over the real battle engine with experience and one Potion a raid. A raid
that lost the pack is played again, so a mission with losses has more than 40
raids. `tools/missions/walks.mts` is the measurement, and
`src/game/world/missionWalkGuards.test.ts` holds the answer to it.

## What a friend meets

Packs lost per raids played, 40 friends a starter, `main` → this branch. Each
cell is from the front door, then from the nearest way in they hold (from
mission 3 that is the STEPPING STONES mission 2 landed them at).

| Mission | What the walk met on `main` | CHARMANDER | BULBASAUR | SQUIRTLE |
| --- | --- | --- | --- | --- |
| 4, BROCK'S CRATE, GREYSTONE PEAKS | the ONIX Lv 11 at THE POWDER STORE on 1-2 raids in 40, won 0%; grass Lv 2-5 | 1/41, 1/41 → 0/40, 0/40 | 3/43, 3/43 → 0/40, 0/40 | 1/41, 1/41 → 0/40, 0/40 |
| 5, ANGLER NED's tackle, THE ANGLERS' STAGE | grass Lv 4-5 | 0/40, 0/40 → 0/40, 0/40 | 0/40, 0/40 → 1/41, 0/40 | 0/40, 0/40 → 1/41, 0/40 |
| 6, BILL'S OLD AMBER, PINE HOLLOW | woodland grass Lv 6-9; from the STEPPING STONES the WEEDLE Lv 4 at HIVE ROW, won 100%; beside the walk, the VENONAT Lv 9 (now Lv 4) for a friend who speaks to it | 2/42, 2/42 → 1/41, 1/41 | 3/43, 3/43 → 2/42, 2/42 | 4/44, 5/45 → 2/42, 2/42 |
| 7, the Boutique's pattern book, THE LAST HOUSE | nothing that took a pack | 0/40, 0/40 → 0/40, 0/40 | the same | the same |
| 8, IVY'S WATERING CAN, THE KITCHEN GARDEN | the DODUO Lv 9 at THE APPLE CART on every raid, won 33-60% | 28/68, 27/67 → 0/40, 0/40 | 83/123, 79/119 → 0/40, 0/40 | 31/71, 32/72 → 0/40, 0/40 |
| 9 and 10, READER MAUD's book and the Day-Care Man's feed | from the STEPPING STONES the WEEDLE Lv 4, won 100% | 0/40 throughout | the same | the same |

On the branch no walk meets a guard above Lv 6. Missions 6, 9 and 10 from the
STEPPING STONES pass the WEEDLE Lv 4 at HIVE ROW again, as on `main` (on 7, 10
and 60 of 60 raids laid): a gentle guard is left on the road to teach the rule,
and each starter's team beats it 99.5-100% of the time (`trainerWinRate`, 200
fights, as the sweep in `missionWalkGuards.test.ts` asks it). The branch cells
of those three rows were measured while the compass walked round every guard,
the WEEDLE too. Mission 5's and 6's losses are tall grass, a roll either way.
The compass walk never meets mission 6's VENONAT, so its column does not count
it; a friend who speaks to it, as the mid-game look did, now wins (below).

What decided each loss:

- **Mission 8, the DODUO at THE APPLE CART.** Two equally short lanes run from
  THE KITCHEN GARDEN to PICKERS' PATH. Where two ways tie, the walk the compass
  reports ahead (`next`, which the playtester walks) keeps straight on, and on
  `main` that took the lane under the DODUO on every raid; the needle's own
  tie-break, chosen afresh from each tile, happened to point up the other. At
  Lv 9 a friend's team won against the DODUO only 33-60% of the time. Two
  changes: the compass now leads round a guard above Lv 6 wherever there is a
  way round (`WorldScene.routeCosts` prices the tile and reach of a standing
  guard above Lv 6 as it already priced the shimmering patch), so neither the
  needle nor the walk ahead can be sent under it by a tie; and the DODUO is
  Lv 7, which the same team beats 91-100% of the time, for a friend who takes
  its lane anyway (`tools/mapcraft/worlds/greystoneVale/orchardTerraces.ts`).
- **Mission 4, the ONIX at THE POWDER STORE.** BROCK'S CRATE could be laid at
  185,80, in a pocket shut by a trainer standing in its mouth and the ONIX Lv
  11's reach; and laid in the open north of the store, the needle itself led
  from the front door through that reach (182-184,79). One to three raids in
  forty, and a starter at 5 with PIDGEY at 2 won that fight 0% of the time. A
  mission's thing is now laid only where its landing walks to it without
  stepping into a guard's reach (`unguardedReach` in
  `src/game/run/runGeneration.ts`), and the compass goes round, four steps
  longer. The test lays it 60 times from each landing and walks the compass
  there and out: no guard is met. The ONIX stays Lv 11: it guards THE POWDER
  STORE, which no mission needs.
- **Mission 6, PINE HOLLOW's VENONAT, Lv 9 → Lv 4.** It is never on the
  compass's walk: it waits to be spoken to and fights nobody who walks past.
  But it stands in PINE HOLLOW, where the OLD AMBER lies anywhere, and the
  mid-game look spoke to it and lost the pack, so it is held to the level the
  team a friend arrives with beats, as THE APPLE CART's DODUO is. That team at
  its weakest, a starter at 5 and PIDGEY at 2, won 2-8% of the time at Lv 9 and
  still only 2-24% at Lv 7; at Lv 5 a BULBASAUR's won 60%. At Lv 4 BULBASAUR's
  wins 99.5%, CHARMANDER's and SQUIRTLE's 100%
  (`tools/mapcraft/worlds/greystoneVale/pineHollow.ts`; `missionWalkGuards.test.ts`
  asks it of each starter).
- **Mission 6, the woods' tall grass.** What costs the pack on the walk itself
  is PINE HOLLOW's and TANGLEWOOD's grass (CATERPIE, WEEDLE and PIDGEY Lv 6-9),
  on 1-5 raids in 40. Unchanged here: it is the woods' wild levels, which is
  wider balance (follow-ups below).

The team a friend has on arrival, from the same ladders (CHARMANDER's; the
other starters are the same within a level):

| Mission | Team on arrival |
| --- | --- |
| 4, 5, 6 | CHARMANDER 5-7, PIDGEY 2-3 |
| 7, 8 | CHARMANDER 5-8, PIDGEY 2, EEVEE 5 |
| 9, 10 | CHARMANDER 5-8, PIDGEY 2, EEVEE 5-6 |

## Played in the game

Whole 1280x720 screens, the same seed and team on `main` and on the branch.
`raid.mjs` walks its own shortest way rather than the needle's, so its mission
8 walk takes the DODUO's lane on both builds, which is what a friend who takes
that lane meets.

| | before (`main`) | after (branch) |
| --- | --- | --- |
| Mission 8, CHARMANDER Lv 6, PIDGEY Lv 2, EEVEE Lv 5 | `mission8-before-doduo-lv9.png`: the DODUO Lv 9 on the way out; `mission8-before-raid-lost.png`: RAID LOST, "DODUO hit for about 10 a turn, you for about 5" | `mission8-after-doduo-lv7.png`: the DODUO Lv 7, met in the same place; `mission8-after-home.png`: home by PICKERS' PATH with the WATERING CAN |
| Mission 8, the needle at the fork with the WATERING CAN in hand (201,204, outside the garden gate, where the two lanes part) | `mission8-needle-before.png` | `mission8-needle-after.png`: the same point, north-east, up the lane clear of the DODUO. The needle did not change here: its tie-break already pointed that way, and now the price does |
| Mission 6, CHARMANDER Lv 6, PIDGEY Lv 2 | `mission6-before-pidgey-lv7.png`, `mission6-before-home.png` | `mission6-after-pidgey-lv7.png`, `mission6-after-home.png`: the same raid on both builds - the walk is unchanged. The VENONAT in that wood fights only when spoken to and is not on this walk; it drops from Lv 9 to Lv 4, which the mission-6 team test in `src/game/world/missionWalkGuards.test.ts` proves, not pictured here |
| Mission 4, CHARMANDER Lv 5, PIDGEY Lv 2 | (the crate past the ONIX is one roll in twenty to forty, and a driver cannot choose a raid's roll, so no replay shows it; `missionWalkGuards.test.ts` walks the compass to a crate there on both pricings) | `mission4-after-crate.png`: the crate on the open peak beside the road; `mission4-after-home.png`: home by GOAT TRACK, no fight on the way |

Made with `?testmode=pixels` builds (`VITE_EPTW_TEST_MODE=pixels npx vite build
--base=/`): the branch, and the branch with `main`'s `runGeneration.ts`,
`greystoneVale.json` and compass put back as the before. Each was served on its
own port and played by `tools/playtest/raid.mjs <url> --stepped
--window=1280x720 --seed=1 --missions=N-1 --starter=Charmander --level=6
--team=pidgey:2[,eevee:5] --grab=<the mission's thing> --fight --shot=...
--shot-battles` in one headless browser, closed between builds; the needle
pair adds `--carry-to=201:204` and is the `-carried.png` shot. The table is
`npx vite-node tools/missions/walks.mts -- --friends=40 --from=4 --to=10
--starter=<starter> --landing=<nearest|front> --potions=1`, on `main` and on
the branch.

## Not done here

- The woods' wild levels against a fresh team (mission 6's 1-5 lost packs in
  40). A friend who leaves the compass's road crosses far more grass: the
  phone playtest's BULBASAUR Lv 5 and PIDGEY Lv 3 walked about 150 tiles of it
  from MILL SQUARE and lost. Holding a mission's thing and its road to the
  board's own rule (no grass above the team's level plus one,
  `NEAR_JOB_TOP_WILD_LEVEL`) is the candidate fix.
- The needle and the walk ahead it reports break ties differently
  (`raidCompass.aheadAlongWalk` against `raidStake.aheadOnWalk`), so the
  playtester can walk a lane the needle does not point down.
- Optional fights stay as they are, PINE HOLLOW's VENONAT apart: the other
  Pokémon that wait to be spoken to beside a walk, and every guard off it.
- Level curves after mission 10.
