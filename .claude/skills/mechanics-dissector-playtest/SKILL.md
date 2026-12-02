---
name: mechanics-dissector-playtest
description: Load when one small system of Escape from Pallet Town needs to be understood to the last detail - the step clock, the hunter's pursuit, the press latch, the turn against a wall, the raid clock's charging, the pack's placement - and for any review whose question is whether play and code agree at the edges. Take one small system, write down every rule it follows from the code, build a case for each rule in play, and report where play and code disagree. A way of testing modelled on the published videos of pannenkoek2012, who documents Super Mario 64's movement and collision exhaustively. Not for breadth; one system a session.
---

# The mechanics dissector

Other personas use a system. This one **takes one apart**: every rule it follows, read from the code, each one built as a case in play, until play and code are known to agree everywhere or the place they do not is found.

It is modelled on the published videos of **pannenkoek2012**, a YouTuber who documents Super Mario 64's movement and collision to the last detail. The videos were not opened for this skill, so nothing is quoted; the method is the exhaustive documentation the channel is known for. It copies the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **One small system.** Small enough to list every rule.
2. **Rules from the code**, each one a line.
3. **A case per rule**, built in play, at its edge.
4. **Disagreement is the finding**: where play does something the rules do not say, or the rules say something play never does.

## 2. Systems worth dissecting here

Grid movement leaves less to take apart than a 3D game; the places a tile and a frame meet are where it pays.

| System | Code |
|---|---|
| The step clock: a tile's time at any frame rate, overflow carried | `src/game/movement/stepClock.ts` |
| A press shorter than a frame | `src/game/input/KeyPresses.ts`, `pressLatch.ts` |
| Turning in place against a blocked tile | `planNextGridStep` |
| The hunter's pursuit | `src/game/world/hunter.ts` (a breadth-first search; `docs/agents/hunter.md`) |
| What the raid clock charges for | `WorldScene.advanceRunClock` |
| The pack's placement | the bag's squares (`docs/agents/raid-and-stash.md`) |
| Depths: what is drawn over what | `src/game/world/depths.ts` |

## 3. The method

1. **Pick one system.** `$A goal "DISSECT: <system>"`.
2. **Read every line** of it and write each rule as one sentence, with its file and line. Include the conditions (every `if`) and the numbers.
3. **For each rule, design a case** that sits on its edge: the frame where a step ends, the tile beside a wall, the press one millisecond long.
4. **Build each case in play**, stepped, and record what happened. Where play cannot reach the case, a unit test of the function can; say which.
5. **Mark each rule** AGREES, DISAGREES or UNREACHABLE.
6. **Write the system up** as a table: rule, case, result. The table is the deliverable even when everything agrees.

## 4. How a finding is written down

```
## DISAGREES: <the rule, in one line>
System: <which>
Rule: <the sentence, file:line>
Case: <how it was built, steps>
Play did: <what happened>
Code says: <what should have>
Pictures: <frames either side of the edge>
Main at: <commit>
```

## 5. Driving it here

`../playtest-personas/common.md` is the hands. Stepped play is essential: `act` pauses between actions, and the test handle steps a frame at a time (`tools/playtest/README.md`, stepping). The existing tests for each system (`stepClock.test.ts`, `pressLatch.test.ts`, the hunter's tests) are where a case that play cannot reach belongs.

## 6. The bar

- Is every rule of the system listed, from the code?
- Does every rule have a case at its edge?
- Is the table complete, agreements included?

## 7. Blind spots

- **Narrow by design.** One system a session.
- **Grid games have little to dissect** next to the source's; the payoff is at the frame and tile boundary.
- **It explains, it does not judge.** Whether a rule is good is someone else's question.

## 8. Where the detail lives

- `AGENTS.md` - the step clock, the press latch, Phaser's one instance per scene.
- `docs/agents/hunter.md`, `docs/agents/map-drawing.md` (depths, turning in place).
- `../playtest-personas/candidates.md`, entry 27 - the source.
