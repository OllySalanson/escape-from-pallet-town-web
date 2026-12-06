# A find, said as FireRed says it

The first-missions hunt (6 Dec 2026), a new save's first raid: the very first
thing picked up said **Found Poké Ball hidden here!**, a Great Ball said **Found
Great Ball hidden here!**, and the mission's own thing said **Found Medicine
bag!**. Those were the only mixed-case item names a raid ever said - a battle
throws a POKé BALL, the rail hands over a MEDICINE BAG, the pack's refusal says
there is no room for MOORING ROPE - and "hidden here" told the player where they
were standing.

Now a find is said as FireRed's item ball says it, in the names every other
line uses (`foundLine` in `src/game/world/loot.ts`):

- **You found a GREAT BALL!** - one thing, with its article (an ORAN BERRY,
  some LEFTOVERS);
- **You found 3 POTIONS!**, **You found ₽40!** - a pile counted, money summed;
- **You found the MEDICINE BAG!** - somebody's own lost thing is *the* one;
- **You picked up the POTION again.** - a thing put down and taken back.

| Before | After |
|---|---|
| ![](before-a-find.png) | ![](after-a-find.png) |
| ![](before-the-mission.png) | ![](after-the-mission.png) |

The raids are two different runs of the same new save, so the find beside the
road is a different thing in each.

Made with `tools/playtest/firstRaid.mjs <url> <dir> --shots --catch
--window=1280x800` on a `VITE_EPTW_TEST_MODE=pixels` build of `main` at
b33b41243 (before) and of this change (after), at `?testmode=pixels`.
