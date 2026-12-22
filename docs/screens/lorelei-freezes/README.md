# LORELEI freezes the field

She used to stand on the field for two seconds and slide off it. Now she steps back, puts a finger to her glasses, and the grass freezes. Every hit of hers sends the ice further towards you. Every hit of yours cracks it.

![Before on the left and this change on the right, the same fight blow for blow. On the left SHELLDER is alone on the grass. On the right LORELEI stands behind it and ice runs out over the field, comes nearer with her hits, cracks with yours, and shatters all at once at the last one as she sneezes](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**She is standing on it too.** Your hit puts you in front, and she is cold. The next ones make it worse. The last one is a sneeze.

![Six moments of LORELEI: surprised with a red mark over her, hugging herself, her mouth open about to sneeze, sneezing her glasses off, reaching for them with her eyes screwed up, and with them back on crooked](moments.png)

**The last hit breaks all of it,** whether you had worked out what the ice was for or not.

![The whole field of ice in pieces in the air on a laptop at dusk, LORELEI sneezing behind it](shatters.png)

**And when she is winning,** it closes over the ground your partner is stood on.

![Ice over the whole field on a small phone at noon, and LORELEI not cold at all](losing.png)

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url> <out> --hunter=lorelei --level=5 --film [--device=phone|small]

The losing one is `--foes=shellder:9 --potions=0`. `TZ=` in front of it names the hour, such as `TZ=Etc/GMT-3`. The dice are seeded, so both builds fight the same fight. LORELEI is drawn by `scripts/draw-lorelei-freezing.mjs`, and the ice by the game itself (`src/game/feel/iceField.ts`).
