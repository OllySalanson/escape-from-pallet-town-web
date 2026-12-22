# You can hear your own feet

You have the MEDICINE BAG, somebody is behind you, and you run. That run used to be silent for most of the way. Now you hear your feet: soft on grass and sand, hard on stone, hollow on boards, and quicker with a hunter behind you.

![How loud each moment of a run home is, before and now](run-home.png)

Each bar is a tenth of a second of the same first raid's run home, on a laptop. Gold is what the feet add. With nobody to hear it was silent for 70% of the way, and it is 35% now. Hear it: [before](run-home-before.mp4), [now](run-home-now.mp4).

![The run home on a laptop, 1280x720](laptop.jpg)

![And on a phone, 412x915](phone.jpg)

## Why it is not a tapping noise

A sound under every step is a patter, and the game has left one out on purpose until now. So:

- **It is a stride.** One foot is heard every third tile, and every other tile with a hunter after you. Nobody walks any faster, and there are never two feet on two tiles running, however often the ground changes.
- **It gets out of the way.** You hear your feet as you set off and as the ground changes, and then they sink. A hunter brings them back.
- **No two in a row are the same foot.** One comes down harder, and neither is ever quite as it was.
- **They are the quietest thing in the raid.** At their loudest they are 16 decibels under the middle sound effect, and they cut nothing else short.
- **The last ten seconds keep their own**, louder ones, with these underneath.

Over five minutes on foot across the vale, stops and three chases and all, they come within 18 decibels of the middle effect for 3% of the time.

## How this was made

The first raid of a new game, filmed at thirty pictures a second with everything it asked of the sound:

    node tools/playtest/firstRaid.mjs "<test-mode build>?films" <dir> --window=1280x720 --catch --film --seed=7
    node tools/music/soundtrack.mjs <dir>/soundtrack.json <out> --styles=off --gain=7

"Before" is the same play with the feet taken out of `soundtrack.json`, so nothing else differs. Loudness is A-weighted, over a tenth of a second. It has been measured and not judged: whether it is a nice sound is for an ear.
