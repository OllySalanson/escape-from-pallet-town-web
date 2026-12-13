# The first catch's hint promises nothing the odds do not give

Pat, a non-gamer in the usability test of 12 Dec 2026, heard Oak say "Weak enough! BALL it before it faints!" and then threw two balls that broke free ("Aargh! Almost had it!", "Oh, no! The POKéMON broke free!"). Pat took "weak enough" as a promise and felt misled.

It was a promise the dice do not keep. Oak speaks once the square's Lv 2 PIDGEY is at two thirds of its HP or under (`CATCH_LESSON_SHARE`). That is one Scratch from full. A Poké Ball then holds it about three times in five (62%, FireRed's own odds, `getCatchChance`). Two misses in a row happen about one first catch in seven.

Now Oak says **"OAK: BALL it now! It may break free."** It is seven words, inside the first hour's eight-word box. It has FireRed's own words for a failed throw in it, so when the ball does break free, the game says back what Oak said. The cursor still comes back on BALL, as the report's "What worked" #3 asked, and the ball list still shows the chance.

| | Laptop, 1280x720 | Phone, portrait |
|---|---|---|
| Before | ![before](before-laptop.png) | ![before](before-phone.png) |
| After | ![after](after-laptop.png) | ![after](after-phone.png) |

After the line, the menu is back on BALL: ![cursor on BALL](after-laptop-cursor-on-ball.png)

## How these were made

Two `VITE_EPTW_TEST_MODE=pixels` builds (`--base=/`), one at this change and one with `battleFlow.ts` as it was before. Each was served on its own port and played by `tools/playtest/firstRaid.mjs <url> <dir> --shots --catch`, at `--window=1280x720` and again at `--phone=portrait`. The pictures are its `lesson` shots. The before runs used the driver as it was before this change, because the driver now spots the new line rather than the old one.
