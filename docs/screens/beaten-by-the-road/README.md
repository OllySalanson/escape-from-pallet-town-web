# Beaten by the road, and away for a raid

A wild Pokémon that stands by the road stays away for the whole of the raid after the one you beat it on, and is back the
raid after that (`src/game/world/stayingAway.ts`).

| | |
|---|---|
| The raid after you beat the PSYDUCK of THE CROSSING, laptop (1280x720): before, and after | ![The PSYDUCK is back at once, and the PSYDUCK is away](next-raid-laptop.png) |
| Three raids running, phone (412x915): beaten on this one, away on the next, back on the third | ![There, away, back](three-raids-phone.png) |
| The same three, small phone (375x667) | ![There, away, back on a small phone](three-raids-small.png) |

Made with `tools/playtest/roadsideAway.mjs <build url>?testmode=pixels <out dir>`, with `--phone=portrait` and
`--phone=small` for the phones. It plays the three raids, reads what the save keeps after each, and fails if the PSYDUCK
is where it should not be.
