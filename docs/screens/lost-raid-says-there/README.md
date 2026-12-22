# A lost raid says where it fell once

**The fault.** A raid that went down opens its summary "The raid ended where you fell." The next sentence named the place again: "A TM28 Dig and IVY's WATERING CAN wait where you fell, for one raid." Two sentences in a row said "where you fell", on the first screen a newcomer meets after losing a raid with a mission's thing in the pack.

**The fix.** After that opening, what waits there "waits there for one raid". `waitingLine` in `src/game/run/extractionReport.ts` takes the choice as its second argument.

A raid that ran out of time opens on the clock instead ("The clock ran out with you still inside."), so it keeps "where you fell". The defeat sequence's own line has no opening before it, so it keeps it too.

## Pictures

From test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`). `main` is on the left of each pair:
- `1280.png`: the whole RAID LOST screen at 1280x720, with `1280-before.png` and `1280-after.png` full size.
- `390x844.png`: the top of the same screen on a 390x844 phone, shown at its CSS size.

What the raid found before it fell differs between runs (a TM28 Dig, a Cable Coil, ₽10); only the sentence is the change.

How they were made:
1. The save is one after mission 7, with mission 8 (IVY's WATERING CAN) in hand.
2. The run jumps in at Mill Square, beats MEOWTH's hoard, walks to the can and picks it up.
3. Both Pokémon are set to 1 HP through the page's game handle, and the run walks on until a wild Pokémon knocks them out.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<a save with mission 8 in hand>
```
