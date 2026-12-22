# The title names the mission in hand

Under CONTINUE the title said "2 POKÉMON · 0 BADGES" from a save's first raid to its fourteenth
mission: a nought for a first week of play, and nothing to tell a player back after days away
what they had been doing. While Oak's ladder has a mission left the line names it, by the number
on the red ribbon at the rail: "2 POKÉMON · MISSION 4" on a save with three home. With the ladder done it counts badges, as
before.

| Before | After |
| --- | --- |
| ![Before: 2 POKÉMON · 0 BADGES](before.png) | ![After: 2 POKÉMON · MISSION 4](after.png) |

On a phone held upright:

![After, on a phone](after-phone.png)

With the fourteen missions home the line is the badges again:

![After the ladder: badges](after-ladder.png)

## How these were made

The AI player (`tools/playtest/ai-player/act`) against a test-mode build, on a save with a few
missions home (three in these pictures) and on one with all fourteen:

```
EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --persona=veteran --save=<save> --rebuild
tools/playtest/ai-player/act shot title
EPTW_DEVICE=iphone tools/playtest/ai-player/act start --persona=veteran --save=<save>
```
