# THE PRIZE WINDOW's things for raids and the rumour mill share a plank on a phone

**The fault.** On a 360x740 phone, the PRIZE WINDOW's wall (277 game pixels high) showed:
- HELD BERRIES;
- FOR RAIDS;
- RUMOUR MILL alone on a line of its own;
- then a dark empty band, 76 pixels deep, over "20 MORE".

FOR RAIDS (four things at 54 pixels, 216) and RUMOUR MILL (its plate makes it 102) share one row of the wall. With the 10-pixel gap between them they came to 328, and the phone's wall has 322, so RUMOUR MILL wrapped. That pushed the POKéMON shelf down until its first line would be cut by the foot of the wall. The MORE strip never cuts a row, so it covered that line whole, and the wall showed nothing where four Pokémon stand. Found by the phone tester.

**The fix.** In a small, narrow or shallow window, the things for raids and the rumour mill's stand 46 pixels wide, as the held berries above them already do. The two groups come to 296 and share their plank. At 360x740 the wall now shows the POKéMON shelf whole (ABRA, DRATINI, PORYGON and the gold MAGIKARP) over a 28-pixel strip reading "16 MORE".

## Pictures

All are from test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`) from a save with mission 6 in hand. The window was opened from the harbour with `BaseScene.openGameCorner('prizes')`, standing still with nothing on screen. Each picture is `main` on the left and this change on the right.

| File | Window | What it shows |
|---|---|---|
| `360x740-before-after.png` | 360x740 phone, touch play | The fault and the fix. |
| `390x844-before-after.png` | 390x844 phone, touch play | The whole wall fits either way. The raid things are now the berries' width, so their tickets line up under the berries'. |
| `800x600-before-after.png` | 800x600, keys | The same rows either way, the raid things narrower. |

At 800x600 the POKéMON shelf, 220 pixels with its Pokémon at twice the size, cannot fit the wall at all. The strip covers its top there, on `main` as here.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_DEVICE=narrow tools/playtest/ai-player/act start --persona=newcomer --save=<a save>
```
