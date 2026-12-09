# No spark on KABUTOPS's crest

**The fault.** At the head of FOSSIL AVENUE, two pixels of orange sat on the tip of the stone KABUTOPS's crest, the first thing in view as a raid comes home to THE RAID ARENA's forecourt. They looked like a spark or a stray mark.

They were the top row of the amber cut into the east AERODACTYL's plinth behind it. KABUTOPS stands a row higher than OMASTAR does on the west, so its crest covered all of that amber but those two pixels.

**The fix.** `scripts/draw-raid-arena.mjs` carves the east AERODACTYL's plinth bare: KABUTOPS's crest now plainly stands in front of plain stone. The west AERODACTYL's amber, in plain view, is unchanged.

Re-running the script changed exactly two pixels of `public/assets/raid-arena.png`: (359, 284) and (360, 284), amber to the plinth's stone. Nothing else in the sheet or its generated table moved.

## Pictures

At 1280x720 on test-mode `pixels` builds, `main` on the left:
- `crest-tip.png`: the tip of the crest, four times its size.
- `fossil-avenue-east.png`: the east half of the forecourt.
- `before-1280x720.png` and `after-1280x720.png`: the whole screen.

The sheet is the same picture at every window size, so the phone shows the same two pixels gone.

How they were made:
1. The save is one in free play after mission 14.
2. It opens on the forecourt, home from the raid.
3. The homecoming is pressed through until the yard's keys line is back.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
```
