# Decorating, the player is read through

Decorating THE BOLTHOLE starts the cursor on the tile the player faces, and the
player standing below it covers that tile. A SMALL DESK taken out of the box and
put down there was hidden behind their head: the box's count went from 79 to
78 and nothing else on screen changed.

While decorating, the player, the mark over their head and the partner are now
drawn faint, as the partner already is under a caption (`PARTNER_VEILED_ALPHA`),
and come back at full strength when decorating ends.

| Before: the desk is down, behind the player | After: the desk is seen through them | After decorating: back to full |
|---|---|---|
| ![before](before.png) | ![after](after.png) | ![after, stepped aside](after-stepped-aside.png) |

Made at 1280x720 with `tools/playtest/ai-player/act` on a test-mode build:
EXPLORE, THE BOLTHOLE, H, E, SPACE (then H and a step left).
