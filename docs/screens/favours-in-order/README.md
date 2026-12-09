# FAVOURS lists its missions in their order

**The fault.** After mission 7, FAVOURS (O anywhere at base) listed what was done in the catalogue's order, `ERRANDS` in `hub/errands.ts`. Each row's red ribbon carries its mission number, so DONE read 3, 1, 4, 6, 2, 7, 5: a numbered list that looked shuffled.

**The fix.** `favourEntries()` in `hub/favourList.ts` still groups by where a favour stands (home, in hand, wants a word, done). Within each heading, missions now stand by their number. Every favour that is not a mission comes after them, still in the catalogue's order. DONE reads 1 to 7.

## Pictures

`before-after.png` shows the FAVOURS panel at 1280x720, four panels side by side, left to right:
1. `main`, the list's top.
2. This change, the list's top.
3. `main`, scrolled to its last row.
4. This change, scrolled to its last row.

How the pictures were made:
- From test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`).
- The save is one after mission 7, with mission 8 (IVY'S WATERING CAN) in hand, standing on FOSSIL AVENUE.
- O opens FAVOURS; eight presses of the down arrow move the cursor to the last row.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<a save after mission 7>
```
