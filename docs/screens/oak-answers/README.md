# Oak has something to say, and hearing it stops nothing

Two new players tried the first hour on a phone (22 Dec 2026). OAK's button turned
yellow and nothing said why. One opened it once, found it stopped the walk, shut it
and never touched it again. The other found it a minute late and loved it: "Why did
nobody tell me I had this?"

Now Oak himself comes up. As he rings, his face pops up in the bottom corner of the
game, shakes, and ducks down again. The key that answers him wears the same face and
gives a small nod every few seconds until it is pressed. Nothing on either is a word.
With no news, no face is up, and the key is as it always was and does not move.

Press the key, or O, or tap his face, and he says his one line beside it. You keep
walking and the clock keeps running. The line goes by itself, or on another press.
The line is the one his wireless would have opened on, word for word. The whole
wireless is still there on O whenever he is not ringing, and opens on what he said.

| | Before | After |
|---|---|---|
| Laptop, 1280x720, he rings | ![](laptop-ring-before.png) | ![](laptop-ring-after.png) |
| Laptop, answered | ![](laptop-answered-before.png) | ![](laptop-answered-after.png) |
| Phone, 412x915, he rings | ![](phone-ring-before.png) | ![](phone-ring-after.png) |
| Phone, answered | ![](phone-answered-before.png) | ![](phone-answered-after.png) |

A small phone (375x667): `small-phone-ring-after.png`, `small-phone-answered-after.png`.

Made with test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build --base=/`) of the
game before and after, each served by `vite preview`:

    node tools/playtest/oakWireless.mjs <build url> <out> --window=1280x720 --raids=4 --at=3 --hunter=9 --ring-only
    node tools/playtest/oakWireless.mjs <build url> <out> --phone=portrait --raids=4 --at=3 --hunter=9 --ring-only
    node tools/playtest/oakWireless.mjs <build url> <out> --phone=small --raids=4 --at=3 --hunter=9 --ring-only --tap-face

`-ring` is `t3-ringing.png` and `-answered` is `t3-ring-answered.png`. The driver holds a
direction down while it answers and fails if the player stopped or the clock did.
