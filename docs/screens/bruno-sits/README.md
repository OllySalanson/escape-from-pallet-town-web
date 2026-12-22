# BRUNO sits down for his fight

He used to stand on the field for two seconds and slide off it. Now he sits down behind his Pokémon, folds his arms and shuts his eyes. Every blow in the fight is so heavy that the ground jumps, and both of the Pokémon with it.

![Before on the left and this change on the right, the same fight. On the left MANKEY is alone on the grass. On the right BRUNO sits behind it with his arms folded and his eyes shut, opens one eye with a glint, brings both fists down so that stones come up all round the field, goes up in the air himself at the last hit, and bows](whole.gif)

| | Before | After |
| --- | --- | --- |
| Laptop, 1280x720 | ![](laptop-before.png) | ![](laptop-after.png) |
| Phone, 412x915 | ![](phone-before.png) | ![](phone-after.png) |
| Small phone, 375x667 | ![](small-before.png) | ![](small-after.png) |

**Only you can move him.** Your hit puts you in front, and he opens one eye. The one that nearly does it has both his fists down, and the ground comes up. The last one has him off the ground with his arms still folded.

![Six moments of BRUNO: eyes shut and arms folded, one eye open with a glint off it, both fists in the air, both fists on the ground, in the air himself still sitting, and bowing](moments.png)

**And then he bows to you.**

![BRUNO sitting on the empty grass at dusk with his head right down to you, saying you stood your ground](bow.png)

## How these were made

A test-mode build of `main` and one of this change, the same command on each:

    VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <build>
    node tools/playtest/fightLength.mjs <build url> <out> --hunter=bruno --level=5 --film [--device=phone|small]

`TZ=` in front of it names the hour, such as `TZ=Etc/GMT-3`. The dice are seeded, so both builds fight the same fight. BRUNO is drawn by `scripts/draw-bruno-unmoved.mjs`, and the stones are the ones of his way in (`src/game/moments/brunoCracks.ts`).
