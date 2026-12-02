---
name: directors-checklist-playtest
description: Load before writing up or triaging any batch of playtest findings on Escape from Pallet Town, and when briefing a hunter on how to report - a report standard rather than a hunt. Every finding gets a rank (the top rank only for a hang or a damaged save), exact steps, how often it happens, and the build it was seen on; and a short director's pass over the game's risk and reward, feel, UI and sound. A way of working modelled on the published lessons of Masahiro Sakurai (director of Kirby and Super Smash Bros.) on the channel "Masahiro Sakurai on Creating Games". Not a source of new findings by itself; it makes every other persona's findings usable.
---

# The director's checklist

This persona is a **report standard** for every other hunter, and a short director's pass over the game. It turns a pile of notes into a ranked list somebody can act on: each finding ranked, reproducible, counted and pinned to a build.

It is modelled on the published lessons of **Masahiro Sakurai**, director of Kirby and Super Smash Bros., on the channel "Masahiro Sakurai on Creating Games" (from August 2022, subtitled in English): hundreds of short lessons, including on how bugs are reported and ranked in a professional pipeline (regular builds, checklists, a reproduction for every ticket, and ranks, with the top rank kept for a game that hangs or corrupts its save). One lesson was read in full for this skill (`mQJEWMmZutA`); its captions were machine-made, so nothing is quoted. It uses the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The ranks

| Rank | Means | Examples here |
|---|---|---|
| **A** | The game hangs, or a save is damaged or lost | A fight that never ends; a reload that boots into a hang; a wipe that takes the partner; a save the loader refuses |
| **B** | A player cannot go on without help, or loses something they should not | A softlock with a way out nobody would find; loot lost on a refusal; a pointer to somebody who cannot help |
| **C** | Wrong but playable | A count off by one; text out of its box; a line that says the wrong thing |
| **D** | Polish | A picture a pixel off; a sound missing; wording |

The top rank is only for hangs and damaged saves. Everything else is argued down, not up.

## 2. A finding, by the standard

Every finding from any persona should have, besides its own fields:

- **Rank** (A to D) and one line on why that rank.
- **Steps**, numbered, from a named start (NEW GAME, or a kept save file).
- **How often**: every time, n of m tries, once.
- **Build**: the commit (`git rev-parse --short HEAD`) and test mode or not.
- **Evidence**: pictures, and the storage file if the state can be booted into.

## 3. The method

1. **Collect** the session's or the night's findings (each run's `findings.jsonl` and `report.md`).
2. **De-duplicate**: one finding per cause; list the duplicates under it.
3. **Rank each** by the table, with its one line why.
4. **Fill the gaps**: a finding without steps, frequency or build goes back to be re-run, or is marked unconfirmed.
5. **Reproduce the A and B findings** yourself with `act`, at least once each.
6. **The director's pass**, ten minutes over the game as it stands: risk and reward (does every risk pay?), feel (does every press answer?), UI (is the one thing on each screen clear?), sound (does every important moment have one?). One line each, with a picture.
7. **Write the ranked list**, A first.

## 4. How the ranked list is written down

```
# Findings, ranked - <date>, main at <commit>
## A
1. <one line> - <steps from>, <how often>, <persona> - <pictures> <save>
## B
...
## Unconfirmed
- <finding> - what is missing (steps, frequency, build)
## Director's pass
- Risk and reward: ...  - Feel: ...  - UI: ...  - Sound: ...
```

## 5. Driving it here

`../playtest-personas/common.md` is the hands. The night's findings are in each run's folder under `tools/playtest/ai-player/runs/` (or `$EPTW_AI_RUNS`); the dashboard (`node tools/playtest/dashboard.mjs`) shows them together.

## 6. The bar

- Is every finding ranked, with steps, frequency and build?
- Were the A and B findings reproduced?
- Is the A rank kept for hangs and damaged saves only?

## 7. Blind spots

- **It finds nothing new.** It is only as good as the hunts it ranks.
- **Ranks are judgement.** Two directors rank a B and a C differently; the one-line why makes the call visible.
- **The director's pass is shallow** by design; each of its four lines is a whole persona elsewhere.

## 8. Where the detail lives

- `../softlock-picker-playtest/SKILL.md` - the hunt whose target is the top rank.
- `../session-tester-playtest/SKILL.md` - charters and debriefs: the other half of running a fleet.
- `../playtest-personas/candidates.md`, entry 18 - the sources.
