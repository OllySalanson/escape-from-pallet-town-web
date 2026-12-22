# Somebody hears you pick it up

Lift JOY's MEDICINE BAG or the BOLTHOLE KEY and a hunter has always come running. From OAK's PARCEL on nobody did. Now
somebody does on every one, and never the same way twice running (`src/game/world/liftChase.ts`).

The same raid, eight steps after the pick-up. Before on the left, after on the right:

| | |
|---|---|
| OAK's PARCEL, laptop (1280x720): BLUE, from behind | ![Nobody, and BLUE](parcel-laptop.png) |
| BROCK's CRATE, laptop: LORELEI, from the side | ![Nobody, and LORELEI](crate-laptop.png) |
| COVE's TACKLE BOX, laptop: LANCE, over the bridge | ![Nobody, and LANCE](tackle-box-laptop.png) |
| OAK's PARCEL, phone (412x915) | ![Nobody, and BLUE, on a phone](parcel-phone.png) |
| The first look at LANCE, phone | ![Nobody, and LANCE close up](tackle-box-phone.png) |
| OAK's PARCEL, small phone (375x667) | ![Nobody, and BLUE, on a small phone](parcel-small.png) |

| | Who comes |
|---|---|
| OAK's PARCEL | From right across the screen, behind you |
| BROCK's CRATE | Out from the side |
| COVE's TACKLE BOX | Right on your heels |
| BILL's OLD AMBER | Heard before they are seen |

The eight missions from OAK's PARCEL on, played by somebody who goes straight for the thing and straight home:

| | Before | After |
|---|---|---|
| Raids in which a hunter came after a player who stops to look about, and runs when chased | not counted | 75 of 75 |
| Raids in which that player was caught | not counted | 39 of 75 |
| Raids in which a player who strolls the whole way was caught | 1 of 67 | 57 of 75 |
| Raids in which a player who never stops was caught | 0 of 109 | 0 of 107 |
| Raids lost | 0 of 67 | 0 of 75 |

So running works, stopping costs, and nobody loses the thing to it.

Made with `tools/playtest/huntedMission.mjs --lifted` from a save out for each of them: the laptop at 1280x720,
`--device=portrait` for the phone (412x915) and `--device=small` for the small one (375x667).
