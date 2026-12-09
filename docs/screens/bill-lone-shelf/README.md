# Bill's one shelf takes its whole column

**The fault.** Until the player brings home something Bill trades for, his cottage has one shelf: FOR MONEY, with a POKé BALL and a POTION on it. That is every visit in a new friend's first hour.

The shelf stood two cards tall at the top of its column, and the rest of the column was bare black. Beside it, Bill's card and his room ran to the foot of the screen. At 1280x720 the void was 890x360, over half the screen; on a phone it was the whole left column under two small cards.

The shelf for parts was stretched to fill the column when it is there (the cynic's row 22). The shelf for money, standing alone, was not.

**The fix.** In `src/style.css`, a shelf for money that is the column's only shelf spans both of its rows and stretches: `.trader-goods > .trader-shelf:only-child`. Its cards stay at the top, on the shelf's boards, and the two columns end on one line.

With something to trade for parts, both shelves are there and nothing changes.

## Pictures

From test-mode `pixels` builds:
- `before-1280x720.png` and `after-1280x720.png`: at 1280x720.
- `390x844.png`: on a 390x844 phone, `main` on the left.

How they were made:
1. The save is one in free play after mission 14, with no parts at home.
2. The player walks to BILL'S COTTAGE's door on the quay, presses SPACE at the counter and answers YES to "See my whole list?".

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=newcomer --save=<that save>
```
