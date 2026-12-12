# BLUE's starter by the clock

**The feeling:** when BLUE catches the player in raid 1, the player sees his starter
waiting by the clock, and tells a friend "his Squirtle turns up when the clock runs out".

BLUE says "EEVEE's plenty. SQUIRTLE comes at time's up!" (the starter named is the one he
took off the rail). All five players of the first-hour usability test (12 Dec 2026) misread
it, and none stayed to 0:00 to find out. It is the one thing telling a new player the clock
matters. New lines for BLUE are on hold for the names question, so this adds no words: from
the moment his line ends, his starter's party icon stands on the clock's left for the rest of
the raid. It flaps faster as the clock goes yellow, then red, and hops once 0:00 has come and
so has it. If he comes back after 0:00 and is beaten again, the face goes.

| | Before | After |
|---|---|---|
| 1280x720, back in the raid after BLUE's catch | ![before](before-laptop.png) | ![after](after-laptop.png) |
| Phone held upright | ![before](before-phone.png) | ![after](after-phone.png) |

While he is still talking, nothing is there yet ([the-line.png](the-line.png)): the face comes
as his line ends.

Through the clock's stages (calm, the last minute, the last thirty seconds, past 0:00, the
bottom row a moment later, so the plate is seen breathing with the clock):

![stages](clock-stages.png)

## How they were made

The before and after pairs are the same raid, frame for frame: `tools/playtest/firstRaid.mjs
<url> <out> --shots --catch --greedy --seed=1`, once with `--window=1280x720` and once with
`--phone=portrait --dpr=1`, on two test-mode builds (`VITE_EPTW_TEST_MODE=pixels npx vite build
--base=/`): `main` at f3ddabf3c, and this branch. Shot 48 is BLUE's second line and shot 50 is
the raid after his fight.

The stages strip is a raid deployed by `deploy()` (`tools/playtest/deploy.mjs`), with
`rivalAceShown` set on the world by hand and the raid's clock run on to 0:50, 0:20 and past
0:00 with `manager.tick`, each cropped from the top-right corner and drawn at 2x.
