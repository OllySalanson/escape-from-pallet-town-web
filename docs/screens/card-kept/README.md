# The result card, still there after the game was closed

Mission 7's PATTERN BOOK carried home and the game closed on the ride (`home`), and mission 4 lost to a MEOWTH and closed on its card (`lost`): the first thing on screen after CONTINUE, on `main` (`before`) and with the change (`after`). Laptop (1280x720), a tall phone and a small one.

The storage was kept by `tools/playtest/closeEverywhere.mjs <build> <out> --missions=7 --segments=raid --only="ride home" --keep`, and `--missions=4 --segments=raid --lose=fight --only="went down" --keep`, and come back to with `tools/playtest/comeBack.mjs`, on GitHub's machines (`filmOnline.mjs --before`).
