# A mission's find is said first, and what was put down for it after

Somebody's lost thing is never refused for room: the pack puts something down to fit it. The box said that first and the find last. Mission 1's payoff read "You put down the MOORING ROPE to make room for the MEDICINE BAG. It's on the ground here. You found the MEDICINE BAG!", and "It's" could mean either thing. Mission 2's key, taken from MEOWTH'S HOARD, had a whole box about a LINEN ROLL in front of "You found the BOLTHOLE KEY!". Now the find comes first, with what made room for it straight after, in the same box.

| | Before (`main`) | After |
|---|---|---|
| Mission 1, the MEDICINE BAG on the ground | ![](before-medicine-bag.png) | "You found the MEDICINE BAG! You put down the LAMP OIL here to make room for it." (`lootUnderfoot.test.ts`, through the real `errandThingFound`) |
| Mission 2, the BOLTHOLE KEY from MEOWTH'S HOARD | ![](before-bolthole-key.png) | ![](after-bolthole-key.png) |

All of these come from `tools/playtest/ai-player/act` on `VITE_EPTW_TEST_MODE=pixels` builds at 1280x800. "Before" is a brand-new save on `main`, played through missions 1 and 2. In mission 1 the pack filled from what the walk picked up. In mission 2 the pack was filled from the console before the hoard was searched. "After" is this change, from a save with mission 1 done and mission 2 started, with the pack filled the same way until the key would not go in.
