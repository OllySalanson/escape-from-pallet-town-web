# AGATHA never moves in her fight, and her shadow never stops

She used to stand on the field for two seconds and slide off it. Now she stands behind her Pokémon the whole fight with both hands on her stick, as still as anything, and her shadow does all of it for her.

![Before on the left and this change on the right, the same fight. On the left ZUBAT is alone on the grass. On the right AGATHA stands behind it and never moves, and her shadow lies on the grass until two red eyes open in it. It shoots out across the field and grins as ZUBAT bites, hides behind her when ZUBAT is nearly beaten, throws its hands up at the last hit, and tiptoes off the field without her, looking back at you](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720, as she says goodbye | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915, at night | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**She never moves. Watch the shadow.** It opens its eyes. It comes out over the grass to grin at you when you are bitten. It does not like it when you are in front, and when you have nearly done it, it is behind her. At the last hit it throws its hands up, and then it goes home on tiptoe and leaves her there.

![Six moments of AGATHA's shadow: two red eyes in it as it lies on the grass, a great white grin over the field, worried eyes, peeping round from behind her, both hands in the air, and looking back at you as it tiptoes off](moments.png)

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url> <out> --hunter=agatha --level=5 --film [--device=phone|small]

`TZ=` in front of it names the hour, such as `TZ=Etc/GMT-3`. The dice are seeded, so both builds fight the same fight. The shadow is drawn by `scripts/draw-agatha-shadow.mjs`: the one on the grass is her own picture laid down flat.
