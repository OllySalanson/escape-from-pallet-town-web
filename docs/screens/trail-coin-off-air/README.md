# The first coin on the way to a stake puts nobody on air

**The fault.** ON AIR (`world/onAir.ts`) is the captain's decision 6 from the first-hour plan: "When Sam lifts the parcel, the pit's beam comes down on Sam, and the stands are heard on the radio". Before the lift, nobody is watching.

The money on the way to a raid's stake (`raidStake.ts`, `stake-money-1` and `stake-money-2`) is laid as a prize, with `chance: 1`, so it keeps a prize's light and chip. `WorldScene.collectLootHere` put the raid on air for any prize. The first coin, ₽10, is laid in sight of the landing. So on mission 8 the raid went on air seven steps after landing in Mill Square:
- the stands said "Ooooooh!" for ten Pokédollars;
- the beam followed the player for the rest of the raid, long before IVY'S WATERING CAN.

**The fix.** Picking up trail money no longer calls `goOnAir` (`isStakeMoney`); the trail money still shows a prize's light and chip. The beam first comes down at the stake itself, a real prize, a secret's find or the thing somebody at home is waiting on.

## Pictures

`before-after.png` shows mission 8's raid at 1280x720, from test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`). `main` is on the left and this change on the right:
- **Top:** the moment the ₽10 is picked up. On `main`, the stands' chip says "Ooooooh!" and the beam is coming down.
- **Bottom:** three seconds later. On `main`, the beam stays on the player; with this change, nothing is watching yet.

How they were made:
1. The save is one after mission 7, with mission 8 (IVY'S WATERING CAN) in hand.
2. The run jumps in at Mill Square and walks onto the coin at 101,159.
3. It reads the box and waits three seconds.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<a save after mission 7>
```
