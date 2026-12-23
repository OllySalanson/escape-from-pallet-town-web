# THE PATTERN BOOK, with somebody after you

THE LAST HOUSE has a way out of its own, MERE PATH, six to twelve steps from where the PATTERN BOOK lies. Somebody was
sent after you in nearly every raid and met you in one of twelve, because you were home before they got to you. On that
raid the bike is now two and a half minutes behind the rest (`src/game/world/lateRides.ts`), and the compass takes you
to the next way out, about eighty steps off. Before on the left, after on the right: the same raid, the same step.

| | |
|---|---|
| The book is in the bag, laptop (1280x720): the bike to the west is in, and the bike is faint | ![The compass points at the bike, and the compass points north](got-laptop.png) |
| Two seconds later, laptop: AGATHA has six steps to catch you in, and eighty | ![AGATHA behind you on the way to the bike, and AGATHA behind you on the road north](chased-laptop.png) |
| The book is in the bag, phone (412x915) | ![The same two on a phone](got-phone.png) |
| Two seconds later, phone | ![The same chase on a phone](chased-phone.png) |
| Two seconds later, small phone (375x667) | ![The same chase on a small phone](chased-small.png) |

Made with `tools/playtest/huntedMission.mjs --save=<a save with the TACKLE BOX and OLD AMBER home> --lifted --got`, on a
page with `?testmode=pixels`: nothing more for the laptop, `--device=portrait` and `--device=small` for the phones, and
`--seed=N` for which raid it is.
