# ENTER gives the thing in hand

YOUR THINGS at 1280x720, home from mission 1 on a new save: JOY says to give
her LEFTOVERS in YOUR THINGS (B), and U GIVE opens the POKéMON tab with them in
hand. The screen asked "LEFTOVERS: to which POKÉMON?", while CHARMANDER's card
said ENTER NEXT RAID and the keys line said ENTER team. ENTER did give them,
but nothing on screen said so, and a tap on the card's key (touch play) put
the Pokémon on the team instead.

- `before.png` - before this change: the question, and keys that answer another.
- `after.png` - this change: the card's one key is ENTER GIVE LEFTOVERS, and the
  keys line is ARROWS choose · ENTER give it · ESC put it back.
- `after-given.png` - this change, after ENTER and YES: CHARMANDER holds them,
  and the card and the keys line are the tab's own again.

Made with `tools/playtest/ai-player/act` (`EPTW_WINDOW=1280x720`) against a
`?testmode=pixels` build.
