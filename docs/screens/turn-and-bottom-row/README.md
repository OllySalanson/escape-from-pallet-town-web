# A turned thing lies down, and the chest keeps every row

The captain, playing on 12 Dec 2026: "when I rotate the pickaxe, it does rotate
to two squares side by side instead of on top of one another, but the image
stays upright instead of rotating with the squares. Also, if I drag something
to the bottom row of squares, the bottom row of squares disappear until I
scroll down one and then the bottom row of squares reappear with another row
below it as well. But then when I scroll up, they disappear again."

## Turning

Both screens had it. In the raid's pack (B in a raid) the Pickaxe in hand
turned to an empty two-wide box, with the Pickaxe itself left standing upright
where it was picked up. In YOUR THINGS, R on a thing carried over the other
container redrew the whole screen: the ghost over the pack went, and a red one
stood back over the chest. A thing turned where it stood in THE CHEST turned
its squares and kept its picture upright.

Now the ghost of the piece in hand carries its own picture, count and size, and
lies down with it when it turns; R (or TURN on a phone, or a wheel notch) on a
piece over the other container turns its ghost there, about the square under
the pointer; and the chest draws a turned thing lying down, as the pack did.

- `before-raid-pack-turned.png` / `after-raid-pack-turned.png` - the raid pack,
  the Pickaxe in hand and turned. `after-raid-pack-landed.png` - put down, it
  lies in the two squares it went in.
- `before-phone-raid-pack-turned.png` / `after-phone-raid-pack-turned.png` -
  the same on a phone held upright, turned with the pad's TURN.
- `before-things-turned-over-pack.png` / `after-things-turned-over-pack.png` -
  YOUR THINGS, the Pickaxe dragged from the chest over the raid pack and turned
  there.
- `before-chest-rod-turned.png` / `after-chest-rod-turned.png` - the Old Rod
  turned where it stands in THE CHEST.

## The bottom row

This was YOUR THINGS's chest, not the raid pack (which never scrolls). The
chest keeps a spare row under the lowest thing in it, so a thing let go on its
last row grows it by one, and the chest no longer fits its pane. The pane's
MORE strip was then raised over the whole row it cut, which was the row the
thing had just landed in, and a scrolled pane masks out the row its top edge
cuts. So scrolled down, the top row vanished; scrolled back up, the bottom row
went under MORE. It predates #1838, which only made it easier to reach.

Now nothing is laid over a square. The chest's MORE strip is drawn under the
pane rather than over it, with its room always kept, so the pane is one height
however full the chest is; a redraw (a thing let go) keeps the chest where it
was scrolled to; and a drag held near the pane's top or foot scrolls it a
little every frame, with the ghost following the square under the pointer.

- `before-chest-scrolled-down.png` / `after-chest-scrolled-down.png` - the Old
  Rod let go on the last row, then the chest scrolled down: before, the top row
  is masked out; after, it is cut by the pane's edge and still drawn.
- `before-chest-scrolled-back-up.png` / `after-chest-scrolled-back-up.png` -
  scrolled back up: before, the last row is under MORE.
- `before-phone-rod-at-the-foot.png` / `after-phone-rod-at-the-foot.png` - the
  same drop on a phone held upright: before, the chest jumped and its top row
  was masked out.
- `after-edge-scroll-strip.png` - four frames of a Poké Ball held at the
  chest's foot: the chest scrolls under it a little at a time (the largest
  step measured was a quarter of a square), and the ghost stays on the square
  under the pointer.

## How they were made

`tools/playtest/turnAndBottomRow.mjs`, against `VITE_EPTW_TEST_MODE=pixels`
builds of `main` (before) and this branch (after), served by `vite preview`:
1280x720 with Chrome's own mouse, and `--device=portrait` (412x915) with its
own touch. `--raid` deploys a raid with a Pickaxe in the pack for the raid
pack's shots, and `--strip` keeps the scroll's frames, which ffmpeg cropped to
the chest and set side by side. The driver checks everything it photographs
(every square in the chest's pane is checked drawn by `elementFromPoint`, and
the scroll is recorded off the animation frame) and fails the before build
where these pictures show it failing.
