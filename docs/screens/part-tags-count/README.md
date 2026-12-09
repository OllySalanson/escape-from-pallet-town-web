# A part you are short of says "0 of 3", in the card on the right as on the cards

**The fault.** Brock's cards say a part the base is short of as a red chip of what is spare against what it takes: "0 of 3". The cynic's row 22 changed them to that, because a drawn cross before the icon and "×3" after it read as a multiply twice.

The card on the right of the same screen, BUILDS WITH, still drew each short part the old way: a cross, the icon, "×3". So the one screen said the same thing two ways, one of them two multiply signs in one tag. It is the first thing on the right when a new friend opens the workshop with no parts.

**The fix.** `partTag` in `src/game/ui/shopCard.ts` draws a short part as the cards do:
- the icon, and "0 of 3" on a red chip;
- `.part-tag.is-short` shares `.workshop-cost.is-short`'s rule in `src/style.css`;
- the words say short without the red, so no cross is needed beside them.

The same function draws the parts on Bill's trades for parts and in his card on the right, so those say "1 of 2" the same way. A part that is covered keeps its green tag and "×3".

## Pictures

From test-mode `pixels` builds of the save after mission 14, in Brock's workshop with no parts:
- `card-on-the-right-1280x720.png`: the card on the right at 1280x720, twice its size, `main` on the left.
- `before-1280x720.png` and `after-1280x720.png`: the whole screens.
- `390x844.png`: on a 390x844 phone, `main` on the left.

How they were made: from that save, the player walks to BROCK'S WORKSHOP's door, steps in and presses SPACE.

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
```
