# A full pack names the find as the find line does

**The fault.** With room in the pack, a find says "You found a POKé BALL!". With the pack full, the same thing said "No room for POKé BALL - it needs 1 square." That reads as a line with a word missing, and it is the box a newcomer meets most in their first hour: every full walk out stops on it once a raid.

**The fix.** `lootRefusalLine` in `src/game/world/loot.ts` names the find the way `foundLine` does:
- one thing takes its article: "a TM09 BULLET SEED", "an ORAN BERRY";
- an uncounted thing takes "some": "some LAMP OIL";
- a pile keeps its count: "3 POTIONS";
- money keeps its sum: "₽40".

## Pictures

From test-mode `pixels` builds, `main` above this change:
- `refusal-1280x720.png`: the refusal box at 1280x720. Each raid lays its own loot, so the item nearest the landing differs between the two.
- `before-1280x720.png` and `after-1280x720.png`: the whole screens.
- `after-390x844.png`: the refusal on a 390x844 phone after the change; the longer line still fits the box in two lines.

How they were made:
1. The save is one in free play after mission 14.
2. The player jumps in at THE RAID ARENA's pit.
3. Once landed, the pack is filled with Potions through the page's game handle: `getScene('world').bag.add('potion', 1)` until it says no.
4. The player walks onto the nearest single item laid on the ground.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
```
