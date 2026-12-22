# BROCK says who took his crate, and the first words on landing say why

From the non-gamer playtest of 22 Dec 2026.

| | Before | After |
|---|---|---|
| BROCK asks for his crate | ![](brock-before.png) | ![](brock-after.png) |
| The first box of the first raid | ![](landing-before.png) | ![](landing-after.png) |

OAK's signposts came in the box after BROCK's. They wait now until the crate is home and the workshop is open (`base/oakEscort.ts` `oakGoodbye`).

BROCK was taken by `tools/playtest/oaksTour.mjs --mission=3`, before on `main` and after on a build that also held #1932 and #1937, which change nothing in that picture. The landing was taken by a few lines on `tools/playtest/deploy.mjs`, once its first box was said in full, filmed with `tools/playtest/filmOnline.mjs --before`. All at 1280x720.
