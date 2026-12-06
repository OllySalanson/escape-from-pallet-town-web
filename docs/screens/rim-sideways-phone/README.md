# The Raid Arena rim on a phone held sideways

At 915x360 the rim's card stood along the foot of the menu layer, which round
the touch pad is taller than the game. Its touch rows made it 314 pixels tall
in a game 293 tall, so it hung past the game's frame top and bottom. It also
stood over the pit's left side, and the portal - the pit seen whole - was never
drawn, because the card was read as covering the whole game.

Now a phone held sideways stands the card down the game's right, as a wide
window does, inside the game's own box. The pit and its lights are seen whole
on the left. The card's sentence and its four tiles are behind DETAILS; there
the tiles scroll under their MORE strip between JUMP IN and the sentence.

- `before.png`: the card at the foot, past the frame.
- `after.png`: the card down the side, the pit beside it.
- `after-details.png`: DETAILS.

Made with `node tools/playtest/menusAudit.mjs <test-mode build url> <out> --phone=landscape --only=hall-rim --veteran --fit`
(and a copy of it that also presses DETAILS). The same audit at 1280x800,
800x600, 1024x768 and on a phone held upright is unchanged.
