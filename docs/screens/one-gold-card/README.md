# One gold card: the cursor's

The raid PACK at 1280x720, on a new save's first raid: Oak says to give PIDGEY
a POTION, and USE POTION ON lists the team. The lead's card was washed gold, and
the card under the cursor is lit gold, the same colour (#ffd766 on the wood
floor). With the cursor on PIDGEY both cards were gold, and only the help line
said which one ENTER would give the POTION to.

- `before.png` - before this change: cursor on PIDGEY, CHARMANDER and PIDGEY both gold.
- `after.png` - this change: cursor on PIDGEY, CHARMANDER a raised tan plate.
- `after-on-lead.png` - this change: cursor on CHARMANDER, the lead lit gold as before.
- `after-party.png` - this change: the raid PARTY (P), cursor on PIDGEY.

Made with `tools/playtest/ai-player/act` (`EPTW_WINDOW=1280x720`) against a
`?testmode=pixels` build, on a new save's first raid.
