# A mission's find names its keeper as the game names people

From mission 3 on, finding a mission's thing in a raid says who gets it back. It named them by `errand.name`, in mixed case: "Walk out with it and Reader Maud gets it back.", "...and Brock gets it back.", "...and the Battle Arena gets it back." Everywhere else the game names them the FireRed way, in capitals: the speaker labels say READER: and BROCK:, and Oak's walk says "Now - the READER wants a word." So now the find says "...and the READER gets it back.", "...and BROCK gets it back.", and OAK for Oak's own parcel. Oak's walk and the find use the one helper, `errandKeeperSaid` in `hub/errands.ts`.

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the find's line, `shot-dialog-1.png` from `node tools/playtest/raid.mjs <url> --testmode --stepped --pixels --window=pixel --missions=11 --raids=12 --team=pidgey:12,rattata:12 --grab=champion-belt --shot=<dir>/shot.png --shot-dialogs`, on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this branch (after). The belt lies somewhere new every raid, so the two pictures are in different places. The after says "the RECEPTION" because THE BATTLE ARENA's keeper becomes the RECEPTIONIST in #1484, which had not merged when this was taken.
