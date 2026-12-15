# The usability re-test of 15 Dec 2026: the screens and the words

Nine things five first-hour players stumbled on in the re-test (section 11 of
its report, items 4, 6, 7, 8, 9, 11, 12, 13 and 14), each put right where they
met it. **Before** is the players' own pictures from the re-test, in `before/`.
**After** is the game played to the same moment on a test-mode build, at a
laptop's 1280x720 in `laptop/` and a small phone's 375x667 (portrait for Oak's
tours) in `phone/`. A picture that moves is an animated PNG, one stepped frame
at a time.

| | Before | After |
|---|---|---|
| **4. THE CHEST and THE RACK open on the chest and the pack.** Five cards and a keys line of eight keys was 61 words every player read as a wall. The team strip is drawn only while one of the team is at risk, the pack worn is the pack's heading picture, the locker stands shut (padlock and count) until it keeps a Pokémon or room for a find, and the keys line names only the keys the card offers where the cursor is. | `before/x3-chest.webp` | `04-chest-opens.png`, `04-chest-on-the-shut-locker.png`, `04-chest-meowth-kept.png`, `04-chest-meowth-let-go.png` |
| **6. The POLICEMAN says where the key is.** Two of five read "It took the key to THE CROSSING." as the key *of* THE CROSSING, which the pit had just said was open. Now: "It's in THE CROSSING with the key." (The report's "It ran off to THE CROSSING with the key." is ten words with his name, over the eight every first-hour box holds.) | `before/n-key.webp` | `06-policeman.png` |
| **7. Oak's own ask says it is Oak.** His parcel line was the one Oak line without "OAK:". | `before/x5-parcel.webp` | `07-oak-parcel.png` |
| **8. The town map board names only what is out of the cloud,** and never cuts "S.S. ANNE." at its dots. | `before/x7-board.webp`, `before/x7-board2.webp` | `08-board-first-hour.png`, `08-board-ss-anne.png` |
| **9. Oak's key in the frame leads with its O keycap,** then OAK, then the mast. Mo read the old one as OAK over a 0. | `before/c-oak0.webp` | `09-frame-oak-key.png`, `09-frame-oak-key-close.png` (laptop only: a phone has no frame) |
| **11. The three partner cards each say what they beat.** "The quickest" beside "Beats water types" beside "Hardest to knock down" were three kinds of fact. | `before/x6-card.webp` | `11-rail-charmander.png` |
| **12. THE BOLTHOLE's drawn stairs are climbed by walking into them,** on both floors. Up into them did nothing for two of five. | `before/x8-stairs.webp` | `12-stairs-at-the-foot.png`, `12-stairs-upstairs.png`, `12-stairs-down-again.png` |
| **13. A find flies off the player's head into a picture of the pack, which fills like a jar,** and a catch goes in the same way as the world comes back from the fight. The make-room list opens on the first kind that makes room and ends on KEEP THE PACK, so a steady press no longer calls the catch off. | `before/n6-toast.webp`, `before/n6-catch.webp` | `13-jar-a-find.png`, `13-catch-into-the-pack.png`, `13-room-make-room.png` |
| **14. BLUE's starter's face flies off him to the clock** as his line closes, and its plate comes up as it lands. One player in five tied the face that was simply there to him. | `before/n1-blue-line.webp`, `before/n1-face.webp` | `14-ace-blue-line.png`, `14-ace-to-the-clock.png` |

## How they were made

The after pictures, from a test-mode build served on its own port (see
`tools/playtest/README.md`, "Memory: photograph a build, not the dev server"):

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir "$SCRATCH/build"
node_modules/.bin/vite preview --outDir "$SCRATCH/build" --port "$PORT" --strictPort --base=/ &

# items 4, 8, 9, 11, 12, 13 and 14
node tools/playtest/retest15Fixes.mjs "http://localhost:$PORT/" "$SCRATCH/laptop" --window=1280x720
node tools/playtest/retest15Fixes.mjs "http://localhost:$PORT/" "$SCRATCH/phone" --phone=small

# items 6 and 7: Oak's tours after the first and second missions
node tools/playtest/oaksTour.mjs "http://localhost:$PORT/" "$SCRATCH/tour1" --mission=1 --window=1280x720
node tools/playtest/oaksTour.mjs "http://localhost:$PORT/" "$SCRATCH/tour2" --mission=2 --window=1280x720
node tools/playtest/oaksTour.mjs "http://localhost:$PORT/" "$SCRATCH/tour1-phone" --mission=1 --phone=portrait
node tools/playtest/oaksTour.mjs "http://localhost:$PORT/" "$SCRATCH/tour2-phone" --mission=2 --phone=portrait
```

`retest15Fixes.mjs` fails on any of the nine that came back; it passed every
check at both sizes (18 at the laptop, 17 on the phone, which has no frame).
The tours' pictures are their `17-said-11.png` (the POLICEMAN) and
`20-said-at-the-lab-1.png` (Oak's parcel).
