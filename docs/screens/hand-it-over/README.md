# Hand it over, or fight

Caught by a hunter, and asked for one thing (`src/game/world/handItOver.ts`).

| | |
|---|---|
| Laptop (1280x720): before, the fight whatever you say. After, the question | ![LANCE would like to battle, and Fight LANCE for your POTION?](laptop.png) |
| Handed over: on its way across, and LANCE off with it | ![The POTION on its way, and LANCE running off](handed-laptop.png) |
| Phone (412x915): before, the question, across, off | ![BLUE on a phone](phone.png) |
| Small phone (375x667) | ![BLUE on a small phone](small.png) |
| Home again, FULL REPORT before | ![You used a POTION](home-before.png) |
| And after | ![You handed over a POTION](home-after.png) |

Made with `tools/playtest/handItOver.mjs --save=docs/screens/hunted-mission-compass/rim-save.json`: `--seed=9` on the
laptop, and `--seed=6` with `--device=portrait` and `--device=small` for the phones. The build before has nobody to ask, so
the driver photographs the fight instead.

The two of FULL REPORT are the same raid with `--home`, on GitHub's machine.
