# THE CROSSING, as young as the roads through it

The roads to the BOLTHOLE KEY and to BROCK's CRATE both start at THE CROSSING, and what stood beside them was older than
the partner who walks them (`src/game/world/roadsideBruisers.test.ts`). Before on the left, after on the right.

| | |
|---|---|
| The PSYDUCK of THE WIDE WATER, laptop (1280x720): level 8, and level 5 | ![PSYDUCK, level 8 and level 5](psyduck-laptop.png) |
| The BEEDRILL of THE BEE GARDEN after one press of OK, laptop: a fight, and its cry | ![The BEEDRILL fights, and the BEEDRILL says its name](beedrill-laptop.png) |
| The PSYDUCK, phone (412x915) | ![PSYDUCK on a phone](psyduck-phone.png) |
| The BEEDRILL, phone | ![The BEEDRILL on a phone](beedrill-phone.png) |
| The BEEDRILL, small phone (375x667) | ![The BEEDRILL on a small phone](beedrill-small.png) |

Made with `tools/playtest/standingFight.mjs --species=psyduck --at=161,171 --level=5` and
`--species=beedrill --at=182,170`: `--window=1280x720` on the laptop, `--phone=portrait` and `--phone=small`. The second
says FAIL and exits 1, which is right: it asks for a fight, and this one no longer gives it.
