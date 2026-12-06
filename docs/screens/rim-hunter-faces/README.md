# The pack's faces stand on a line of their own

THE RIM's HUNTERS tile, behind MORE, on mission 2 of a new save. A raid
alone meets a hunter in every district, and the tile draws the others as a
row of faces after a "+". The row stood in the words' column beside the
lead hunter's figure, and on a phone (iPhone, 390x844) four faces ran 7 px
past the tile: the last was cut in half.

- `before.png` - phone, before this change: the fourth face cut by the tile's edge.
- `after.png` - phone, this change: the faces on their own line under the hunter, all whole.
- `after-desktop.png` - 1280x720, this change: the same line under the hunter, on the side card.

Made with `tools/playtest/ai-player/act` (`EPTW_DEVICE=iphone`, then a
1280x720 viewport) against a `?testmode=pixels` build, from a new save played
through mission 1, and cropped with ffmpeg.
