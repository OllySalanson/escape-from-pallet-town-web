# AT STAKE's Pokémon rows are one shape

**The fault.** A raid result's AT STAKE column (`ExtractionScene.gamblePanel`) is narrow at every window size, about 150 game pixels. Each Pokémon row put its health bar on the name's line, and the line wraps. So the bar stood:
- under a long name, as CHARMANDER's did;
- beside a short one, as EEVEE's did.

On RAID LOST, the partner and the Pokémon THE LOCKER held were two rows of two shapes, their bars at different heights and different places.

THE LOCKER's own list had the same fault and leaves the bar out, since the health is in figures on the line below (`.secure-group` in `src/style.css`).

**The fix.** The same rule now covers AT STAKE (`.extraction-gamble`). Each row reads name, then level and HP, with SAFE beside them.

## Pictures

From test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`). `main` is on the left and this change on the right in each pair:
- `1280-close.png`: AT STAKE at 1280x720, close up.
- `1280-before.png` and `1280-after.png`: the whole of RAID LOST at 1280x720.
- `390x844.png`: RAID LOST on a 390x844 phone, shown at its CSS size.

How they were made:
1. The save is one after mission 7, with mission 8 in hand and both CHARMANDER and EEVEE put down to 1 HP.
2. The run jumps in at Mill Square and walks toward the WATERING CAN.
3. The MEOWTH guarding its hoard knocks them both out, and the run presses on to RAID LOST.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
EPTW_AI_BUILD=<dir> EPTW_DEVICE=iphone tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
```

On a phone, `EPTW_DEVICE` must be set on every `act` call, not only `start`: the screen override lasts only as long as the call that set it.
