# BLUE stays for his fight

The hunter arrives like a film, and then it was most of a minute of pressing one button at a field that could have been anybody's. BLUE used to stand on it for two seconds and slide off. Now he only steps back. He is so sure of this one that he does not look at you: he has his nose in his POKéDEX and its finder round your partner. Then you start winning.

![Today's game on the left and this change on the right, the same fight blow for blow. On the left EEVEE stands alone. On the right BLUE stands behind it reading his POKéDEX, looks up at the first hit, fumbles it at the third and drops it at the last](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**What he makes of it, in order.** The last is him saying he was "just warming up".

![Six moments: BLUE reading, looking up with a red mark over him, juggling his POKéDEX, checking his own EEVEE, with his hands in his hair and the POKéDEX on the ground, and pretending with a bead of sweat](moments.png)

**And when he is the one winning,** he puts it away. He has seen enough.

![BLUE with the POKéDEX put away and his cocky grin, on a small phone at noon](winning.png)

## How these were made

A test-mode build of `main` and one of this change, walked with real keys a step at a time, on one seed so both lay the same raid:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url> <out> --hunter=blue --level=5 --film [--phone=portrait|small]
    node tools/playtest/fightLength.mjs <build url> <out> --hunter=blue --level=5 --film --before

`TZ=` in front of it names the hour, such as `TZ=Etc/GMT-3`. The dice are seeded, so both builds fight the same fight. BLUE himself is drawn by `scripts/draw-blue-watching.mjs`.
