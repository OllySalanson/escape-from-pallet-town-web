# The raid pack turns a thing by finger

JOY's MEDICINE BAG stands two squares tall in the pack, and OAK'S PARCEL lies
two wide. With a piece in hand the help said "R turns it", and on a phone
nothing on the glass is R: the touch pad offers a screen's letter keys off its
keys line, and the pack's named none. Nothing but TIDY turned a piece by
finger, and TIDY throws the player's own layout away.

The pack's keys line now names `R turn` while anything in it turns, so the pad
has a TURN key beside DROP. It turns the piece in hand; with the cursor on a
piece in the pack, that piece; and with the cursor on a CARRIED tile, that
thing's own piece - the MEDICINE BAG's tile and TURN lays the bag on its side.
A square piece's help no longer offers to turn it, and R on one is the refused
sound only, where before it was told "No room to turn it there."

- `before-in-hand.png` - main: the bag picked up by a tap, "R turns it" in the
  help, and no TURN on the pad.
- `after-in-hand.png` - this change: "[TURN] turns it", TURN on the pad, and
  the bag in hand turned on its side by it.
- `after-turned-from-its-tile.png` - this change: the cursor on the MEDICINE
  BAG's CARRIED tile and TURN tapped, the bag lying on its side in the pack.

Made on a `VITE_EPTW_TEST_MODE=pixels` build with a driver in Chrome's phone
emulation (`tools/playtest/phone.mjs`, `narrow`, 360x740): a raid deployed with
two Potions, the MEDICINE BAG put in the pack as a find (`Bag.takeFind`), the
pack opened by the pad's PACK, and every press a CDP touch.
