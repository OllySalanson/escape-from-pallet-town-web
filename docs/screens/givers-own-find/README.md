# A giver's own thing is found without "the", and RAID LOST's sentences are evened out

**The faults.**
- **Stray "the":** finding mission 4's crate said "You found the BROCK'S CRATE!", and mission 3 said "You found the OAK'S PARCEL!". The hand-over already dropped the "the" for a name that says whose it is ("You handed over BROCK'S CRATE."), but the find never asked the same question.
- **Lone word:** at 1280x720, RAID LOST's sentences on the white plate ran on to "Potions." alone under a full line. On a 390x844 phone the same sentences split "THE / LOCKER" across two lines.

**The fix.**
- **The "the":** `isTheGiversOwn()` in `hub/errands.ts` is the one question, and the hand-over and the find both ask it. A ship's thing keeps its "the": "You found the SHIP'S BELL!", a dock worker's errand.
- **The plate:** the raid result's verdict plate evens its sentences out over their lines (`text-wrap: balance` on `.extraction-verdict > .px-wrap`), so no line ends on a scrap.

## Pictures

All are from test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`) from a save with mission 4 (BROCK'S CRATE) in hand.

- `found-before.png` and `found-after.png` show the find at 1280x720:
  - Left: `main`.
  - Right: this change.
  - The crate lies somewhere new each raid, so the place behind the line differs.
- `raid-lost-1280-before.png` and `raid-lost-1280-after.png` show RAID LOST at 1280x720.
- `raid-lost-phone-before.png` and `raid-lost-phone-after.png` show RAID LOST on a 390x844 phone, cropped to the report and shown at half size.

Each RAID LOST pair is one report, from one lost raid on this branch's build, shot twice:
- **After:** as built.
- **Before:** after a style tag on the same page put the plate back to plain wrapping, which is what `main`'s stylesheet does there.

So the only thing that differs between the two pictures is the wrapping. An earlier lost raid on `main` itself, at 1280x720, ended its plate on "Potions." the same way.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<save with mission 4 in hand>
# or EPTW_DEVICE=iphone for the phone
```
