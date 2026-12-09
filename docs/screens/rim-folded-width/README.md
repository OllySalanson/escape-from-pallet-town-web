# A narrow window's folded rim card has the window's width

**The fault.** With mission 6 in hand, the rim card on a 390x844 phone read "BILL'S OLD AM..." in its FOR row, in key and touch play alike. The folded card is held to 190 game pixels so that a small window keeps the pit in view beside it. On a phone held upright, though, the pit stands over the card, so the cap only halved the card, left the other half of the phone empty, and cut the ribbon. With DETAILS open, the same card already had the window's width (#1738), so pressing DETAILS also made the card jump from half width to full.

**The fix.** In a narrow window (`data-rim-narrow`: under 560 game pixels across, and the card not down the side), the folded card has the window's width (`width: auto`), as it has with DETAILS open. The ribbon is whole, and the card's sentence takes fewer lines, so the card is shorter: 165 pixels against 201 at 500x700, where the pit grows into the room it frees. Wider windows keep the 190 cap.

On a 360x740 phone in touch play the pit is drawn large behind the card, on `main` as here. The landing's mark stays in view above the card in both. The wider card also covers the player at the pit's lower rim, as the card with DETAILS open already does on `main`.

## Pictures

All are from test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`) from a save with mission 6 (BILL'S OLD AMBER) in hand, standing at the pit.

| File | Order, left to right |
|---|---|
| `390x844-before-after.png` | key play: `main`, then this change; touch play: `main`, then this change |
| `360x740-before-after.png` | touch play: `main`, then this change; key play: `main`, then this change |
| `500x700-before-after.png` | a 500x700 desktop window: `main`, then this change |

Measured in the page:

| Window | Ribbon's name | Card width, `main` | Card width, this change |
|---|---|---|---|
| 390x844 | 77 pixels of 77 (was 70 of 77) | 190 | 350, the DETAILS card's |
| 360x740 | 77 pixels of 77 (was 70 of 77) | 190 | 320, the DETAILS card's |

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_DEVICE=iphone tools/playtest/ai-player/act start --persona=newcomer --save=<save with mission 6 in hand>
# EPTW_DEVICE=narrow for 360x740, EPTW_WINDOW=500x700 for the desktop window; a tap on the empty top band switches to touch play
```
