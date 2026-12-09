# The raid pack draws its cursor on a piece

The pad's d-pad walks the cursor off the CARRIED tiles and onto the pack's
squares, and there it disappeared. Every piece in the raid pack is a lit plate
already, and only THE CHEST drew a ring and an arrow on the piece under the
cursor. So on a phone the arrows moved a cursor nobody could see, and OK picked
up a piece the player could not tell apart from the next one.

Now every container the player arranges draws the piece under the cursor the
same way. The red arrow from THE CHEST bobs over it, and it gets a ring: red on
the raid pack, the edge its own CARRIED tiles take under the cursor, and gold on
THE CHEST's raised plates, as before. A piece in hand gets no arrow on the
square it came from, because the ghost shows where it is going and is the
cursor while it is carried.

All pictures are the raid's first minute with PACK open. The cursor is on the
first Potion's square, reached by the pad's right arrow from the MEDICINE BAG.

- `before.png`, `before-grid.png` - main (82f3953cd), 360x740: the Potion under
  the cursor looks the same as the one beside it.
- `after.png`, `after-grid.png` - this change: a red edge and the red arrow.
- `after-grid-carrying.png` - this change, the bag in hand over the Potions:
  the red ghost is the cursor, and the bag's own square has no arrow.
- `after-sideways.png` - this change, 740x308 sideways: the arrow clears the
  PACK heading.

THE CHEST is unchanged: its gold ring on a focused piece was checked on the same
builds.

Made with a scratch driver over `tools/playtest/phone.mjs` (`--device=narrow`
and `--device=narrow-landscape`) against a `?testmode=pixels` build: a touch tap
on the bag's piece, then the pad's d-pad and BACK tapped as a finger would. The
`-grid` pictures are the pack window cut out at twice the size.
