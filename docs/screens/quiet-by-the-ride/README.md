# Nobody says there is nothing here beside your ride home

On their fourth raid, someone who does not play games followed the compass to CHARCOAL TRACK. Two steps from the bike, the old collier there called out "Nothing here. Keep walking." It read as "you have come to the wrong place" (the non-gamer playtest, 22 Dec 2026).

He is joking, and he still says it to anybody passing. But while the compass is taking you home, nobody within five tiles of that ride calls out. If the compass turns to it while he is talking, he stops.

It also quiets the one other person who put you off your own way home: "Not yet. Not yet." at LOW WATER STAIR, beside a boat that has already come in.

Talk to either of them and they say what they always did.

## Before and after

| Before | After |
|---|---|
| ![laptop, before](laptop-before.png) | ![laptop, after](laptop-after.png) |
| ![phone, before](phone-before.png) | ![phone, after](phone-after.png) |

## How it was made

```
node tools/playtest/quietRide.mjs <pixels test-mode build url> <out dir> [--phone] [--before]
```

It stands by both rides with the compass on each and listens for thirty seconds. It fails if anybody there says a word, or if they no longer call to somebody passing.
