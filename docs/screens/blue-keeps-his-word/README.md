# BLUE keeps his word

Caught on a first raid, BLUE says **"Stay past 0:00 and meet SQUIRTLE!"**, and SQUIRTLE's
face stands by the clock until the time is up. Two new players on phones met him; one of
them stayed to see it. At 0:00 he sent the same EEVEE and said the same words again
(22 Dec 2026). It had been done on purpose, to go easy on a first raid.

Now it comes: before on the left, after on the right, at real speed.

![0:00 on a first raid, on a laptop](zero.gif)

![The same on a small phone](zero-phone.gif)

- **He sends it.** On a first raid it comes alone, two or three levels under your partner.
  Three hundred fights at each level from 5 to 8, for each of the three partners, against
  the harder of the two: the player won every one, in 3 to 7 turns. EEVEE had won up to 17
  in 100.
- **You see it coming.** He used to start 51 tiles away, off the screen, at double pace.
  He comes at the edge of the screen now, stands a moment under his "!", and SQUIRTLE is
  at his heels (`world/aceAtHeel.ts`), there and on every later raid.
- **You can still get away.** On a first raid he runs at your own pace
  (`HunterPack.enrage`'s `sight`): run as he appears and he stays 16 tiles behind.
- **He says the late line he already had**, and none of them is new.

If somebody else has already seen you when the clock runs out, they are still the one who
comes.

## A ball that fails

One wobble and out said "Aww! It appeared to be caught!", which is FireRed's own line and
which both of them read as caught. It says FireRed's first line now.

| Before | After |
| --- | --- |
| ![](ball-before.png) | ![](ball-after.png) |

Filmed with `tools/playtest/feel/clip.mjs`, `--moment=timesUpBlue` (`RUN=1` runs away
instead of standing) and `--moment=catchFails` (`SHAKES=1`).
