# Oak's walks home on your own feet

**When** Oak says "Follow me!" and sets off down FOSSIL AVENUE, **the player feels** they are going with him, **and tells a friend** "I took JOY her bag, then Oak and I went to find the POLICEMAN".

## The problem

Home from raid 1, Oak takes the player to JOY at the cloud's edge, and later on to the POLICEMAN. Every line is the captain's script from 6 Dec 2026. The game walked the player there beside him, a step at a time, with no key answered. Three fresh-eyes judges running, in rounds 4 to 6 of the first-session critic (9 Dec 2026), named the first homecoming as where they would close the tab. Firstmate's call on `homecoming-feet` was option B: both of Oak's walks on the player's own feet, the yard's chevron to JOY and then to the POLICEMAN, Oak walking alongside, every line kept, as JOY's walk-in already is (#1746).

## The change

The beats and the words are the same. When Oak's line closes, he sets off for his place in the line before the keeper, and the player has their feet back. The yard's chevron stands over the tile where they are to stand, or points from the screen's edge while it is off screen. Every walk Oak takes them on is theirs to walk: to JOY, on to the next keeper (the POLICEMAN after raid 1), and to THE BOLTHOLE's door after raid 2. From the third mission on, Oak's short walk is walked too, and ESC still lets them go their own way.

- **Arriving** is stepping onto the spot, or speaking to the keeper from beside them. The player stops there, keys held or not, and the beat goes on once Oak is beside them.
- **Oak is patient.** A player standing in his way is waited for as long as they like, where before he gave up after 2.5 seconds and faded out. If somebody else stops him for good, the beat goes on with him where he stands.
- **The line before the keeper** is the one the walk planned: the player, the partner at heel, then Oak. Come straight down onto the spot, the partner on the player's head trots round to its place beside them.
- **On the way**, the yard's lists stay live (THINGS, TEAM and the rest pause the scene, Oak with it), and no door is gone through: Oak is taking them somewhere.

Oak's walk to JOY's door when the partner comes home fainted (`walkToJoysDoor`) is not part of the first session, and is still walked for the player.

| Before | After |
|---|---|
| ![](before-out-with-oak.png) | ![](after-out-with-oak.png) |
| Out of THE RAID ARENA, Oak walks the player down the runner. No key answers. | Oak sets off, and the player walks. The chevron at the foot of the screen points down the avenue to JOY. |
| | ![](after-on-to-the-policeman.png) |
| | Out of JOY's door, "This way!": the chevron at the screen's right edge points to the POLICEMAN. |
| | ![](after-the-line.png) |
| | There: the player, CHARMANDER at heel and Oak, in the line the walk planned. |
| | ![](after-short-walk-esc.png) |
| | From the third mission on, Oak's short walk: `[ESC] YOUR OWN WAY` is drawn as before, and the chevron slides along the screen's foot clear of its plate (it stood on the R of YOUR until it was told where the plate was). |

## Timings

Game seconds, from `firstRaid.mjs`'s timeline, one play of each side (main at abf9d7aaa; this branch at 6f112e08a, before the chevron was kept off the hint plate and the squash):

| | Before | After |
|---|---|---|
| "Let's get CHARMANDER to JOY. Follow me!" to JOY's first line | 5.2s, 1 press (the line's), the walk watched | 6.1s, 4 presses: 3 runs of keys down the avenue |
| "The POLICEMAN wants a word. This way!" to the POLICEMAN's first line | 4.2s, 1 press, the walk watched | 6.0s, 6 presses: 5 runs of keys |
| Oak's tour, hall to free | 49.2s, 16 presses | 52.0s, 24 presses |

The walking itself was 3.3s and 2.3s of each; the rest of each stretch is the door out of the hall, the pause before Oak sets off and the lines. The driver waits a person's moment before each run of keys, which is most of the 2.8 seconds the tour gained. The homecoming's length is the same, and its walks are now walked rather than watched.

## How it was made

`tools/playtest/firstRaid.mjs --catch --try-the-ride --home --shots` on a test-mode build of each side: before `54-home-outside`, after `55-home-with-oak`, `66-home-with-oak` and `67-home-said`. `oaksTour.mjs --mission=2` played the second homecoming on both sides, every line word for word the same and 17 checks passing on each. `--mission=3` and `--mission=3 --own-way` played Oak's short walk and ESC off it on the after side; `after-short-walk-esc` is `04-your-own-way-named` from the second ESC run, on the build with the chevron kept off the hint's plate. Every driver that plays a homecoming follows the chevron as a player does (`tools/playtest/followTheWay.mjs`).
