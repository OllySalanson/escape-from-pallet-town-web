---
name: optimiser-playtest
description: Load before any change to what a raid pays, the stake, fleeing, rewards, contracts or progress in Escape from Pallet Town, and for any review whose question is whether the best way to win is also a fun way to play. Find the dullest way to make progress - the shortest raid, fleeing everything, walking straight out, one over-levelled Pokemon, the same safe exit every time - play it five times, and price it against an honest raid. A way of testing modelled on Soren Johnson's published design writing (lead designer of Civilization IV, the Designer Notes column). Not for broken loops (the exploit hunter) or bugs; it finds what is merely dull and pays best.
---

# The optimiser

The exploit hunter looks for what is broken. This one looks for what is **allowed, dull and best**: the way to progress that a careful player would settle on, which nobody would choose for fun. If the dull way pays best, players will take it and blame the game for being dull.

It is modelled on the published design writing of **Soren Johnson**, lead designer of Civilization IV, in the Designer Notes column. One piece was read for this skill (`https://www.designer-notes.com/game-developer-column-17-water-finds-a-crack/`). It uses the idea; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

- "Given the opportunity, players will optimize the fun out of a game." (Soren Johnson, *Water Finds a Crack*, Designer Notes)

What this skill takes from it:

1. **Players follow the reward, not the intent.** Whatever pays best becomes how the game is played.
2. **Dull is a finding** when it is also best. It does not need to be broken.
3. **The designer's job is to make the fun way the best way.** The optimiser's is to show where it is not.

## 2. The dull strategies to try here

| Strategy | What it skips | Compare against |
|---|---|---|
| Walk straight out | Everything but the nearest exit | An honest raid that goes after the stake (`docs/agents/greystone-vale.md`: walking straight out should pay almost nothing) |
| Flee every fight | Fights, the hunter | A raid that fights |
| One over-levelled Pokemon | Building a team | A raid with a team of the same total level |
| The same exit every time | Learning the map | A raid that chooses its exit |
| Never catch | The Pokedex, the chest | A raid that catches |
| The shortest job on the board | The contract chain's story | Taking the jobs in order |
| Never go home | The harbour | The harbour's own rewards (keepers, the Day-Care) |

`tools/raids/veteranLoop.mts` already measures some of this over the real generator ("walk-out", "veteran", "wider", "stay"): read it first.

## 3. The method

1. **Pick the strategy** and say what it skips. `$A goal "OPTIMISE: <strategy>"`.
2. **Read what the engine says** where it can (`npx vite-node tools/raids/veteranLoop.mts`), so the play only checks what the numbers cannot.
3. **Play it five times** from the same save, measuring each: real time, game time, what was banked (`$A look --json`, before and after).
4. **Play the honest raid five times** from the same save.
5. **Price both** per minute. If the dull one pays as much or more, it is a finding.
6. **Say how it felt**: one line on what a player doing this would be doing for those minutes.

## 4. What it looks for

- A strategy that skips the game's best part and pays as much.
- A reward that makes the safe choice always right.
- A risk the game asks for that never pays back.
- A loop a friend would describe as "you just have to...".

## 5. How a finding is written down

```
## DULL PAYS (<dull per minute> vs honest <per minute>): <the strategy in one line>
Skips: <what the player no longer does>
Runs: <5 dull and 5 honest, with time and what each banked>
What a player is doing: <one line on those minutes>
Why it pays: <the reward or rule that makes it best, file:line>
Smallest change: <one sentence: make the fun way pay, rather than the dull way pay less, if possible>
Pictures: <a dull raid's result> <an honest raid's result>
Main at: <commit>   Seeded: <what>
```

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill: `$A walk way` goes where the compass points, `$A fight run` tries to get away, and `$A look --json` reads the stash for the before and after.

## 7. The bar

- Did I play both strategies five times from the same save?
- Is the comparison per minute, not per raid?
- Did I say what the player is doing for those minutes?

## 8. Blind spots

- **It assumes players optimise.** Friends playing for a laugh may not.
- **Fun is not measured.** "Dull" is a judgement; the numbers only say it pays.
- **Small samples.** Five raids is a hint, not a rate; the engine's measure is the firmer number where it exists.

## 9. Where the detail lives

- `../exploit-hunter-playtest/SKILL.md` - its kin: what is broken rather than dull.
- `tools/raids/veteranLoop.mts` - what a raid pays, played several ways over the real generator.
- `docs/agents/greystone-vale.md` - the raid's stake.
- `../playtest-personas/candidates.md`, entry 14 - the source.
