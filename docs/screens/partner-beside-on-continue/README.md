# A small partner comes to the player's side, not onto their head

Pressing CONTINUE puts a returning player outside THE RAID ARENA, facing up. The partner arrived on the row above them, so a Bulbasaur was drawn half behind the player's head, its leaves showing over their hair like a hat.

| Before | After |
| --- | --- |
| ![Before: the Bulbasaur's head over the player's](before-continue.png) | ![After: the Bulbasaur at the player's side](after-continue.png) |

A big partner (Venusaur, Charizard, Blastoise) still comes round in front, where its picture is drawn whole behind the player. Beside the player, its picture, two tiles wide, would cover half of them.

Both pictures are from a test-mode build (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`).

- To make the save, `raid.mjs --fresh --stay --stepped --pixels --missions=14 --raids=16 --told=stakes` played one raid.
- Then the page was loaded again and SPACE pressed on the title. The picture was taken three seconds after the harbour was ready.
