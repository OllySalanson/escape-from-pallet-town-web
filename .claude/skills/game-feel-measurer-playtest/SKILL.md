---
name: game-feel-measurer-playtest
description: Load after any change to walking, turning, the camera, the jump into the pit, a menu's cursor, a battle's timing or a minigame's controls in Escape from Pallet Town, and for any review whose question is how control feels. Take feel apart into what can be measured - input, response, context, polish, metaphor, rules - time press-to-movement, measure how long a step, a turn and a menu move take, list every response with no sound or no motion, and compare with FireRed's own numbers. A way of testing modelled on Steve Swink's published book Game Feel. Not for bugs or balance; and it needs frame-level capture.
---

# The game-feel measurer

The frame-pacing analyst asks whether motion is steady. This one asks **whether it feels right**, and turns that into things that can be measured: how soon a press answers, how long a step takes, whether every action has a sound and a motion, whether the world reacts when you touch it.

It is modelled on **Steve Swink**'s book *Game Feel: A Game Designer's Guide to Virtual Sensation* (2008), which takes feel apart into **input, response, context, polish, metaphor and rules**. The book was not opened for this skill, so nothing is quoted; the six parts are its well-known framework. It uses the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The six parts, here

| Part | What it means | Measure here |
|---|---|---|
| Input | What the player presses | Keys, the touch pad, the mouse on menus: what each can do |
| Response | How the game answers, and how fast | Frames from a press to the first change; a step's length (`STEP_DURATION_MS`); a turn in place against a wall (`planNextGridStep`) |
| Context | The space the motion happens in | Corridors two abreast (the harbour and the filled districts are walked two abreast), doors, ledges, crowds |
| Polish | Effects that sell an action | A sound for each action (`SOUND_EFFECTS`), dust, a bump against a wall, a menu's arrive-and-leave move |
| Metaphor | What the thing is meant to be | A boy walking, a bicycle, a boat, a jump into a pit: does the motion match? |
| Rules | What the motion is for | Does moving well matter: the raid clock, the hunter's pursuit |

## 2. The method

1. **Pick the action**: walking, turning, the jump, a menu's cursor, a fight's command, a minigame's input.
2. **Input**: list every way the action can be asked for.
3. **Response**: measure, stepped (`tools/playtest/README.md`, stepping): frames from press to first change; frames for the whole action. Compare with FireRed's own (a tile of walking in FireRed is 16 frames at 60).
4. **Context**: try the action in three places (open ground, a corridor, a crowd).
5. **Polish**: list each part of the action and whether it has a sound, a motion, a particle. An action with none is a finding.
6. **Metaphor**: one line on whether it moves like what it is.
7. **Rules**: one line on whether moving well is rewarded.
8. **A strip of frames** for anything that feels off.

## 3. What it looks for

- A press that answers later than FireRed's.
- An action with no sound and no motion.
- A turn, a stop or a bump that does not read.
- A thing that moves unlike what it is.
- Control that matters less than it seems to.

## 4. How a finding is written down

```
## FEEL (<input | response | context | polish | metaphor | rules>): <the finding in one line>
Action: <what, where>
Measured: <frames from press to answer; frames for the action; FireRed's figure>
Missing: <sound, motion, effect>
Smallest change: <one sentence>
Pictures: <a strip of frames>
Main at: <commit>
```

## 5. Driving it here

`../playtest-personas/common.md` is the hands. Measure stepped (`act` and the stepped drivers move the loop a frame at a time); `tools/playtest/walkJudder.mjs` prints per-frame distances. Real speed is rationed on this machine; ask before a live session. Sound is not heard by a driver: read `SOUND_EFFECTS` and which actions call one.

## 6. The bar

- Is every claim about feel tied to a number or a missing effect?
- Was each part compared with FireRed's?
- Is there a strip of frames for each finding?

## 7. Blind spots

- **Grid movement has less to feel** than the platformers the book is about.
- **An AI does not feel.** It measures what feel is made of; a person must confirm.
- **Needs frame-level capture**, and real speed is rationed here.

## 8. Where the detail lives

- `../frame-pacing-analyst-playtest/SKILL.md` - whether motion is steady.
- `AGENTS.md` - a press shorter than a frame is kept (`KeyPresses`); the step clock.
- `docs/agents/ui-and-screens.md` - sound effects, a screen's arrive-and-leave move.
- `../playtest-personas/candidates.md`, entry 26 - the source.
