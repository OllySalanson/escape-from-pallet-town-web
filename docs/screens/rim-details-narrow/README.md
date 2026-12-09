# The rim card's DETAILS in a narrow window

**The fault.** On a phone held upright, and at 800x600, the rim card stands along the foot with LAND, FOR, SKY and the clock, and DETAILS for the four tiles. Opened, DETAILS laid the tiles beside the rows, which kept 150 pixels, and FOR's ribbon read **BROC...** - whole a press before (the phone tester, 360x740, mission 4; the same on a 390x844 iPhone and at 800x600). The tiles were squeezed too: on the phone each had 78 pixels, and HUNTERS broke `Lv 2-4 ·` from `YOURS Lv 5`. The second raid's short card did the same with MORE open: **OAK'S...**.

**The fix.** A card down the side that cannot stand whole already folds this way (`foldRimCard`): DETAILS shows the tiles where the rows were. A narrow card along the foot now does too. What gives way is what each button's own help line says it leaves behind:

- **DETAILS** ("Who comes, what a wipe takes, who hunts and what the job pays.") shows the four tiles alone, over HIDE DETAILS and JUMP IN, at the card's whole width. HIDE DETAILS brings the rows back.
- The second raid's **MORE** ("The sky, the clock, who hunts, what a wipe takes and what the job pays.") shows SKY, the clock and the tiles; LESS ("Back to where, what for and who comes.") brings LAND and FOR back.

The ribbon is whole whenever it is on screen, the tiles have twice the room, and the card is shorter, so on the phone the pit and the landing's mark stand whole above it. Wider windows, and cards down the side, are unchanged. It is two rules in `src/style.css`; `style.test.ts` pins them and the row ids they name.

## Pictures

Test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`) from the real save with mission 4 (BROCK'S CRATE) in hand: walked to the rim, pressed SPACE, then DETAILS. Before is `main` at c7b9a7c81.

- `phones-before-after.png` - left to right: 360x740 before, after; 390x844 before, after.
- `800x600-before-after.png` - 800x600, before and after.
- `second-raid-more-before-after.png` - 360x740, the second raid's card with MORE open, before and after. A layout check only: drawn from the mission-3 save with its raid count set back to one, so the card is the second raid's short one with OAK'S PARCEL in hand (a newcomer's real second raid is for THE BOLTHOLE KEY).

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_DEVICE=narrow tools/playtest/ai-player/act start --persona=newcomer --save=<save with mission 4 in hand>
tools/playtest/ai-player/act walk RAID ARENA && tools/playtest/ai-player/act walk 35 53 && tools/playtest/ai-player/act press Space
tools/playtest/ai-player/act choose DETAILS && tools/playtest/ai-player/act shot
```
