# A button goes down when you press it

The game-feel pass, 22 Dec 2026. Olly: "when you click on something, there's a little rumble and
stuff like that". Two sorts of button in the whole game went down under a press, and only for a
mouse. The other few hundred changed nothing, so a press was answered by whatever it did next.

Now every one goes a game pixel down and a shade darker as it is pressed, comes up a pixel proud,
and rests, all in about an eighth of a second. A mouse, a key and a thumb get the same. Hold a
mouse or a finger on it and it stays down until you let go.

![A pocket of THE CHEST pressed: at rest, down, a pixel proud, at rest](closeup-pocket.png)

The pictures below play at the speed the game does, one press each, then round again.

## On a laptop (1280x720)

| | Before | After |
| --- | --- | --- |
| The title's CONTINUE | ![](laptop-title-before.png) | ![](laptop-title-after.png) |
| A pocket of THE CHEST, by SPACE | ![](laptop-tab-before.png) | ![](laptop-tab-after.png) |
| A YES/NO box: the answer given is lit | ![](laptop-question-before.png) | ![](laptop-question-after.png) |

A fight's panel goes down as FIGHT is chosen:

![](laptop-fight-after.png)

The whole window, with POKéMON held under the mouse, and with YES just given:

![](laptop-chest-held-1280x720.png)
![](laptop-question-pressed-1280x720.png)

## On a phone (412x915)

| Before | After |
| --- | --- |
| ![](phone-tab-before.png) | ![](phone-tab-after.png) |

POKéMON held under a thumb:

![](phone-chest-held-412x915.png)

## What it never does

- Hold up the next press: the press does its work at once, and the dip is only how it looks.
- Dip a button that would do nothing. A greyed one shakes no, the shake a refusal already had.
- Move with reduced motion on: the button goes a shade darker where it stands.
- Dip a row a finger is scrolling past.

## How they were made

Two test-mode builds, `origin/main` (before) and this branch (after), each served from a folder:

```sh
VITE_EPTW_TEST_MODE=pixels npx vite build --base=/ --outDir <dir>
node tools/playtest/pressDip.mjs http://127.0.0.1:<port>/ <out>            # 1280x720
node tools/playtest/pressDip.mjs http://127.0.0.1:<port>/ <out> --phone    # 412x915, real touches
node tools/playtest/pressDip.mjs http://127.0.0.1:<port>/ <out> --fight    # the battle's panel
```

Add `--before` for a build from before the dip. The driver measures where the button stood on
every frame and fails unless it went down one pixel, came up one proud and rested in a fifth of a
second. The close-up is four frames of the laptop clip, blown up three times, nearest neighbour.
