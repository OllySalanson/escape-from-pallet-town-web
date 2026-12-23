# RUFUS will not have it that he lost

The fight for the CHAMPION BELT was one hit and four boxes of talk. SORE LOSER RUFUS said it was his, his MANKEY fell over, he said that one did not count either, and he told you to take it.

Now it is a match. Wild Pokémon stop to watch, and more come running with every hit. His MANKEY goes down. "That one didn't count!" So up it gets. It goes down again, and that one does not count either, and **his own MANKEY has had enough**. It takes the belt off him, and it gives it to you.

![The fight: the crowd grows, MANKEY goes down and gets up again, goes down for good, and takes the belt off RUFUS](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

Back on the moor it throws you the belt. He goes off and has his tantrum, and then it goes and sits on him.

![MANKEY beside RUFUS with the belt over its head, throwing it, and sitting on him as he drums his fists](moor.gif)

## How these were made

A test-mode build of `main` and one of this change, walked and fought with real keys a step at a time:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/rufus.mjs <build url> <out> [--way=read|tap|reload] [--phone=portrait|small] [--still]
    node tools/playtest/rufus.mjs <build url of main> <out> --before

RUFUS is drawn by `scripts/draw-rufus.mjs`.
