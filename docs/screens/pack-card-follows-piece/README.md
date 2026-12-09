# The pack's card names the piece the cursor is on

The card under CARRIED in the raid pack says what a thing is, and the row the
cursor is on swaps it in. A piece in the squares never did: with the cursor on
one the card stayed on whatever it showed last - the Potion, first in the list.
On a phone that was the whole of a carry: pick the MEDICINE BAG up with a tap,
carry it onto the Potions with the pad, and the card read POTION, Restores 20
HP, 2 CARRIED, DROP ONE - about the thing under the ghost, not the thing in
hand. And its DROP ONE (X, the pad's DROP) did nothing at all from a piece.

Now each piece in the pack's squares owns its kind's card (`blockShowsDetail`
on `pixelGrid`), so the cursor on a piece shows what that piece is, the one in
hand included, and X drops one of the piece the cursor is on, as its card says.
While a piece is in hand X drops nothing and answers with the denied sound, as
R does on a thing that does not turn.

All three pictures are a 360x740 phone, the raid's first minute, PACK open:

- `before.png` - main (774630f35): the MEDICINE BAG picked up and carried onto
  the Potions by the pad; the card says POTION.
- `after.png` - this change, the same moment: the card says MEDICINE BAG.
- `after-drop-from-piece.png` - this change: the bag put back with BACK, the
  pad's right arrow onto a Potion's square, and DROP: one Potion dropped, the
  card on POTION, "Dropped Potion. 3/18 squares."

Made with a scratch driver over `tools/playtest/phone.mjs` (`--device=narrow`)
against a `?testmode=pixels` build: a touch tap on the bag's piece, the pad's
d-pad, DROP and BACK tapped as a finger would.
