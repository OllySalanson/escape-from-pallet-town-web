# A question never ends on a word alone

**The fault.** Oak walks a newcomer to Nurse Joy after mission 7. At 1280x720 her question read:

> Shall I heal CHARMANDER? It takes 0:35 off your next
> raid.

Its last word stood alone under a full row. The dialogue box already keeps a last word company (`withoutWidow`) and keeps a name's words on one row (`withNamesWhole`), both in `ui/dialogBoxes.ts`. A question's lines over YES / NOT NOW are drawn by `ui/ChoicePrompt.ts`, which wrapped with Phaser's own word wrap and asked neither.

**The fix.** `ChoicePrompt` sets each question line through the same two rules as the dialogue box, measured on its own text. So Joy's line reads "... off your / next raid.". Every yes-or-no question on the map, in the raid and at base, is a `ChoicePrompt`, among them Joy's, a keeper's favour, a trainer's challenge and Oak's TAKE EEVEE. A line that already ends on two words or more is left as it was.

## Pictures

Both pictures are at 1280x720, from test-mode `pixels` builds, played by the AI playtester's hands (`tools/playtest/ai-player/act`): `main` on top, this change under it. The question box is drawn in the game's canvas, the same size in game pixels at any window size.

- `before-after-close.png`: the top of the two frames, stacked.
- `before.png` and `after.png`: the two frames whole.

How the frames were made:
1. The save is one from after mission 7, with CHARMANDER put back to 7 HP, walked into the POKéMON CENTER and up to Joy's counter.
2. Played from this save, her heal came up free ("It's on the house!"), so it was declined.
3. The priced line was then asked through `BaseScene.askInBox`, the call her counter makes, with the words she said in the real homecoming. What the box draws is the same either way.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<a save with CHARMANDER hurt>
```
