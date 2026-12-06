# A thing said to be at a place lies under that place's plate

Mission 12's keeper says "It's up at THE GREY STONES." A piece that names a district used to be seated anywhere inside that district's rectangles. Districts overlap, though, and the plate names the first one listed (`districtAt`). THE LITTLE STONES overlaps the top of THE GREY STONES, so the CHAMPION BELT could lie at (102,76) and be found under THE LITTLE STONES' plate. Now a piece that names a district lies on ground whose plate names it, whether it's a prize or a mission's thing. It lies anywhere in its rectangles only if none of that ground is named for it.

| before | after |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the find's line, `shot-dialog-1.png` from `node tools/playtest/raid.mjs <url> --testmode --stepped --pixels --window=pixel --missions=11 --raids=12 --team=pidgey:12,rattata:12 --grab=champion-belt --shot=<dir>/shot.png --shot-dialogs`, on `VITE_EPTW_TEST_MODE=pixels` builds of `main` (before) and of this branch (after). Every raid lays the belt somewhere new. Before, it lay at (102,76) under THE LITTLE STONES; after, it lies at (98,86) under THE GREY STONES. The words in the box are #1494's to change.
