# The harbour's edge arrow stands where the walk leaves the screen

A save with mission 8 home and Oak's short walk still owed, taken up on CONTINUE a week later. Nobody is in sight; the red arrow at the screen's edge is the one thing saying where to go.

| Before | After |
|---|---|
| ![The arrow points east, at the keeper as the crow flies](before.png) | ![The arrow points down the carpet](after.png) |
| ![Two steps east, stopped by a fire bowl](before-blocked.png) | ![At the foot of the avenue the arrow stands on the street, where the walk turns east](after-turn.png) |

The arrow pointed at the spot in a straight line, and on FOSSIL AVENUE the straight line goes through a fire bowl and a statue. It now stands where the walk to the spot leaves the screen and points out of it: down the carpet, then on the street at the height the street is, and the floor arrow takes over once the spot is in view.

![The keeper in view, the floor arrow beside her](after-there.png)

On a phone held upright, the same:

![The arrow on the street at the right edge of a phone](after-phone.png)

## How these were made

`EPTW_WINDOW=1280x720 tools/playtest/ai-player/act start --save=<a save with mission 8 home>`, `act choose CONTINUE`, `act shot`, then `act walk right 12` (before: blocked after two steps), and after the change `act walk 28 30`, `act shot`, `act walk 50 36`, `act shot`. The phone picture is `EPTW_DEVICE=iphone` and the pad's down arrow held.
