# Paid every time, and BRYN's fight

The PATTERN BOOK paid ₽1,000 and the three missions after it paid no money at all. It is ₽400 now, and ₽200 with each of
the next three (`src/game/hub/errands.ts`). NETTER BRYN's two are a level 5 and a level 6, from 7 and 8
(`theCrossing.ts` in `tools/mapcraft/worlds/greystoneVale/`). Before on the left, after on the right.

| | |
|---|---|
| The PATTERN BOOK handed over, laptop (1280x720) | ![₽1,000, and ₽400](pattern-book-laptop.png) |
| The WATERING CAN handed over, laptop | ![Three SITRUS BERRIES, and three SITRUS BERRIES and ₽200](watering-can-laptop.png) |
| The WATERING CAN, phone (412x915) | ![The same on a phone](watering-can-phone.png) |
| The WATERING CAN, small phone (375x667) | ![The same on a small phone](watering-can-small.png) |
| BRYN's SHELLDER, laptop: level 7, and level 5 | ![SHELLDER, level 7 and level 5](bryn-laptop.png) |
| BRYN's SHELLDER, phone | ![SHELLDER on a phone](bryn-phone.png) |
| BRYN's SHELLDER, small phone | ![SHELLDER on a small phone](bryn-small.png) |

Made with `tools/playtest/cameHome.mjs --missions=7,8 --reward` and
`tools/playtest/fightLength.mjs --trainers="NETTER BRYN" --starter=Squirtle --level=9 --only=1 --shoot-moves`, with
`--phone=` and `--device=` for each screen. The second without the last two says how long the fight is.
