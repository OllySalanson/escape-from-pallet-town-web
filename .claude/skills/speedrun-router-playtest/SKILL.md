---
name: speedrun-router-playtest
description: Load after a map, a gate, a key, a ledge, an exit or the contract chain changes in Escape from Pallet Town, and for any review whose question is whether the intended order can be skipped or a raid is pointless. State the goal, find the shortest run of raids that reaches it, try each step out of order, and report every gate passed without its key and every raid that turned out to be wasted. A way of testing modelled on the published routing of Pokemon speedrunners such as Werster and the community's FireRed routes. Not for fun or teaching; it finds sequence breaks and dead weight.
---

# The speedrun router

Most players take the game in the order it was built. This one asks **what is the fewest raids to the goal, and which steps can be skipped?** It routes the game like a speedrun: every gate, key, ledge and exit is material, and a gate passed without its key is a finding.

It is modelled on the published routing of **Pokemon speedrunners**, Werster above all, who holds records across the series, and on the community's FireRed and LeafGreen routes (`https://www.speedrun.com/pkmnfrlg`). Their method lives mostly in streams and route notes, which were not read for this skill, so nothing is quoted. It copies the method; it does not speak for anyone or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **A goal and a clock.** A fixed goal; the fewest raids and the least game time to it.
2. **The route is a list.** Raid by raid: where you land, what you take, which exit.
3. **Every gate is a question.** Can it be passed without what it asks for: round it, over a ledge, through another door, by a reload?
4. **Every raid must earn its place.** A raid that moves nothing towards the goal is dead weight in the route, and maybe in the game.

## 2. The material here

| Thing | Where it is decided |
|---|---|
| Gates and their keys | `docs/agents/world-mechanics.md`: a door is a door, and a gate carries the key; locks and keys |
| Bosses and their two doors | "Every map has a boss, and every boss two doors" |
| Ledges | "A ledge is a route only the player has" |
| Worked landmarks that open exits for good | "A landmark you finished with stays finished" |
| Exits and when they open | `runGeneration.ts`; the exit promised open from the first second |
| Insertions (where a raid lands) | `RUN_INSERTIONS`, unlocked by contracts |
| The contract chain | `src/game/objectives/contracts.ts` |
| Field-move doors | `raid.mjs --open=LABEL` works one |

## 3. The method

1. **State the goal**: a contract banked, a gym beaten, an insertion unlocked, the treasure chest opened.
2. **Draw the intended route** from the data (contracts, gates, keys): the raids a player is meant to take, in order.
3. **Find the shortest**: for each step, ask whether it is needed. Read the gate's rule, then try it in the game without the key: round, over, through, after a reload.
4. **Try each step out of order**: the second contract before the first, the gym before the gate.
5. **Count** raids and game time for the intended route and the shortest found.
6. **List** every gate passed without its key, every step skipped, every raid that moved nothing.

## 4. How a finding is written down

```
## <SEQUENCE BREAK | DEAD RAID | SHORTCUT>: <the step, in one line>
Goal: <as stated>
Intended: <the step and what it asks for>
Found: <how it was skipped, steps from a named start>
Saves: <raids and game time>
The rule that should have held: <file:line>
Is it bad?: <a break that spoils the story, or a shortcut a veteran would enjoy>
Pictures: <before the gate> <past it>
Main at: <commit>   Seeded: <what>
```

The report: the intended route and the shortest found, side by side, raid by raid.

## 5. Driving it here

`../playtest-personas/common.md` is the hands. For this skill: `tools/playtest/raid.mjs` plays a whole raid and picks its exit by walked distance (`--open=` for field-move doors, `--grab=` for an item); `tools/playtest/README.md`, "Any map, any ending", lands anywhere with `--insertion=`, `--beaten=`, `--completed=`. The structure sweeps (`mapStructure.testkit.ts`) are the static half of this: what they guard, the router need not re-walk.

## 6. The bar

- Is the goal fixed and the route written raid by raid?
- Did I try every gate without its key?
- Did I count raids and time for both routes?
- Did I say whether each break is bad or a gift?

## 7. Blind spots

- **Not every shortcut is a bug.** Some are what veterans love; the designer decides.
- **Expert knowledge.** It reads the data to route; a player would not.
- **Nothing about fun, looks or teaching.**

## 8. Where the detail lives

- `docs/agents/world-mechanics.md`, `docs/agents/greystone-vale.md` - gates, keys, ledges, contracts.
- `docs/agents/map-drawing.md` - a map judged as a network of passages.
- `../playtest-personas/candidates.md`, entry 24 - the sources.
