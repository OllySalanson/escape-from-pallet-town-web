# SPACE beside a ride home gets you on it

Someone who does not play games stood touching the bike with the clock running out, pressed SPACE, and nothing happened. It cost them about 24 seconds of their first raid, and it happened three times, at two gates (the non-gamer playtest, 22 Dec 2026). The bike is drawn wider than the one tile that takes you home, and a bush stood between them and that tile.

Now SPACE beside a ride does what walking on to it does. You turn to it, step across and it leaves with you. It works from any of the eight tiles round the ride. Walking on to it is as it was.

- **Too early**, on a save's first two raids, it shakes no from there too (`docs/screens/ride-shakes-no/`). It stands up where it is, because nobody is on it.
- **A boat that has not come in** says when it will.
- **Somebody or something you are facing** has the press first, and water with a rod in the pack is fished.
- **Never through a fence.** The ground behind SERVICE GATE's fence is next to its bike, and nothing happens there.
- **Never by accident.** A press in the half second after a box or a fight is let go. So is the end of a run of taps.
- Beside a ride that will go, the keys next to the game offer it: `SPACE BIKE`, or a gold BIKE key on a phone.
- **A finger's walk up to somebody** is never for the ride beside them.

## Before and after

Stood at the corner of WESTWARD ROAD's bike with a hedge in the way, a sixth of a second after SPACE. Before, nothing happens. After, they are on the bike and it is leaving.

| Before | After |
|---|---|
| ![laptop, before](laptop-before.png) | ![laptop, after](laptop-after.png) |
| ![phone, before](phone-before.png) | ![phone, after](phone-after.png) |

| Getting on, from the corner | Too early |
|---|---|
| ![](clip-on.png) | ![](clip-early.png) |

On a phone, touching the bike lights a gold BIKE key:

![phone, offered](phone-offered.png)

## How it was made

```
node tools/playtest/worldAnswers.mjs <pixels test-mode build url> <out dir> --only=beside [--phone] [--before]
```

It stands at the corner of WESTWARD ROAD's bike and MOOR GATE's, faces the hedge and presses SPACE. It fails if the ride does not leave with the player on it, or if a ride that is waiting for a mission does.
