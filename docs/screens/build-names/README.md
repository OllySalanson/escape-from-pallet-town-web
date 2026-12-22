# A build is named as the parts it takes are

**The fault.** In Brock's workshop, the line under the cards says what the chosen build still needs: "Radio mast still needs 3 Radio Valves and 1 Mooring Rope." The parts were in Title Case and the build was not, in one sentence. HEALING II's said "Locked: built only after Healing machine I." It is the first line a new friend reads in the workshop, on the first card the cursor stands on.

**The fix.** A build's name follows the game's rule for an item's:
- **On a screen:** Title Case, as the parts beside it are: "Radio Mast", "Healing Machine I", "Healing Machine II", "The Ward" (`src/game/hub/workshop.ts`).
- **In Brock's box:** capitals, as the parts are there: "RADIO MAST. ... That takes 3 RADIO VALVES and a MOORING ROPE." (`src/game/hub/workshopTalk.ts`). The room's captions already said them so.

The cards along the bottom say them as before: RADIO MAST, HEALING I, HEALING II, WARD.

## Pictures

From test-mode `pixels` builds of the save after mission 14, in Brock's workshop with no parts:
- `help-line-1280x720.png`: the line under the cards at 1280x720, in this order: RADIO MAST before, after; HEALING II before, after.
- `before-1280x720.png` and `after-1280x720.png`: the whole screens on RADIO MAST.
- `390x844.png`: on a 390x844 phone, `main` on the left.

How they were made: from that save, the player walks to BROCK'S WORKSHOP's door, steps in and presses SPACE (and ArrowRight five times for HEALING II).

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
```
