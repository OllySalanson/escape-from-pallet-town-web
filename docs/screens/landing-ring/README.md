# The landing ring is a ring

Out of the pit, a ring closes on the tile the player is falling to. A press as
it shuts sticks the landing. It should read as a ring closing in, on the cloud
the fall comes through and on the ground it lands on.

![The ring at twice size: big over the cloud, then small on Mill Square; before left, after right](before-after-close.png)

![1280x720, the same two moments, before left and after right](before-after-1280x720.png)

![A phone, 390x844: before and after over the cloud, then before and after on the square](before-after-phone.png)

Before, the ring was a dot every few pixels in cream with a dark dot under
each. The cream was lost on the white cloud and on the pale square, so all
that showed was a dotted dark line: an editor's selection marquee.

After, it is one unbroken pixel line in the same cream, gold while a press
would stick it, as before. It is outlined one pixel inside and out in its dark
shade, as a FireRed sprite is outlined, so it holds on cloud and stone alike.
Its timing, its widths and what a press does are unchanged.

## What changed

- `world/raidArrival.ts` `ringPixels(across)`: the ring at a width as whole
  pixels, by the midpoint ellipse rule at the view's slant, mirrored about the
  tile. `ringOutline` is the one-pixel outline round it, sharing no pixel.
- `WorldScene.drawLandingRing` draws the outline in the ring's shade, then the
  ring in its ink.
- `base/arenaDive.test.ts`: at every width the ring closes through, it is
  closed (every pixel touches two others), mirrored both ways, as wide as it
  says, and walled in by its outline on all four sides.

## How it was made

`?testmode=pixels` builds of `main` at 19d5c4499 (before) and this branch
(after). `tools/playtest/firstRaid.mjs --shots` on a cleared save, once at
`--window=1280x720` and once with `--phone=iphone`: the first raid's landing on
Mill Square. The phone frames are paired by moment, because the two runs caught
the fall a frame apart.
