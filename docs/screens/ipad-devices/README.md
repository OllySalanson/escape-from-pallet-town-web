# The playtest drivers know a 1024x768 iPad

`tools/playtest/phone.mjs` names `ipad` (768x1024, held upright) and `ipad-landscape` (1024x768, on its side), at a pixel ratio of 2, touch: the iPad of the 1024x768 kind (9th generation and the minis before it). Beside `tablet` (an 820x1180 iPad Air), these are the sizes a friend's older iPad shows the game at.

`firstRaid.mjs <url> <dir> --phone=ipad-landscape --touch --shots --catch --home --again` plays a new game by thumb on one, and `EPTW_DEVICE=ipad-landscape` plays the AI player on one. These pictures are the second raid's card, played that way on `main` at e9ddf58dd, the screen's own CSS pixels:

| On its side (1024x768) | Upright (768x1024) |
| --- | --- |
| ![](ipad-landscape-rim.png) | ![](ipad-rim.png) |
