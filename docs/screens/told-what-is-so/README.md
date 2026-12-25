# Told what is so (25 Dec 2026)

Nine lines told a player something the game does not do. Each was held against the code that would
have to make it true, and now says what happens. Nothing else about the game changes.

## Oak's wireless on THE GYM

MISTY and KOGA send two out together, and Oak looked only at the best Pokemon in the team. A lone
Charmander or Squirtle loses to MISTY at any level measured (`world/trainers.ts`). The save has one
starter at Lv 20 and nobody beside it.

- `oak-gym-before.png`: "Their best is Lv 12. Yours is Lv 20. You're ready!"
- `oak-gym-after.png`: "Their best is Lv 12. Bring two at Lv 12 or more."

## Bill's trades

Bill read out the item's own words, which are about what it opens, and took hard-won parts for a disc
that opens nothing on any map in play. He knew which maps those are and only his old list said so.

- `bill-surf-before.png`: "Teaches SURF, and carries you over deep water." `bill-surf-after.png`: "No crossing on any map you can raid asks for it yet."
- `bill-rock-smash-before.png`: "Teaches ROCK SMASH, and breaks cracked rocks in the field." `bill-rock-smash-after.png`: "No road you can raid is shut by a cracked rock yet."
- `bill-pickaxe-before.png`: "Digs out an exit buried under rubble." `bill-pickaxe-after.png`: "None of the maps you can raid has an exit fallen in under rubble yet, but it digs into cracked sand too."

## The rest, in words

| Where | It said | It says |
| --- | --- | --- |
| KOGA's gym guide, the sign and the HAUNTED WOOD's card | Fire and Flying hit without touching | EMBER and GUST hit without touching (FIRE PUNCH and WING ATTACK touch) |
| Six moves on a Pokemon's card | COVET steals an item, KNOCK OFF knocks one down, RAPID SPIN frees its user, DIG leaves dungeons, SWEET SCENT calls wild Pokemon, PAY DAY earns money | As much of FireRed's own line as is true here |
| The report after a wipe | The trainers at the gates carry your gear, and each has it once | What went down with the raid, and no more |
| A minigame that pays nothing more today | Beat today's best to win more | Nothing more: you did better earlier today |
| The BATTLE ARENA's welcome | Bouts here are for the fun of it | Wins in here pay out in TICKETS |
| The ranger's forecast, where a hunter keeps to each patch | A trail enters this area in about 40s, for the whole raid | Hunters come out in about 40s, then that they are out, then that they are all beaten |
| The charcoal boat on EMBER ISLE | At twenty past three | When your clock reads 1:40 |

## Made again

`billShelf.mjs` seeds a TRUSTED customer who has brought home what the trades ask for, and
`oakWireless.mjs` lands a team of one, both at 1280x720 in a `VITE_EPTW_TEST_MODE=pixels` build:

```
node tools/playtest/billShelf.mjs <url> out/surf --reads=barter-hm03 --holds=mooring-rope:2,lamp-oil:1
node tools/playtest/billShelf.mjs <url> out/smash --reads=barter-hm06,barter-pickaxe --holds=parts-crate:1,cable-coil:1,radio-valve:1
node tools/playtest/oakWireless.mjs <url> out/oak --window=1280x720 --level=20 --raids=3 --at=3
```

`node tools/playtest/filmOnline.mjs <those lines in a .sh> <out dir> --before` runs them on GitHub's
machines, before and after.
