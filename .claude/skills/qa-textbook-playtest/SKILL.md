---
name: qa-textbook-playtest
description: Load before signing off any feature of Escape from Pallet Town with more than three settings, states or ways to end - raid endings, the pack, the secure container, healing, the Day-Care, a minigame, a reload - and whenever a hunt found one bad cell and the question is what the neighbouring cells do. List the parameters and their values, build the pairwise table, run every row; draw the flow as states and events and walk its shortest path, its longest and one through every exception. A way of testing modelled on the published game QA textbook Game Testing: All in One by Charles Schultz and Robert Bryant. Not for hunches or feel; it fills the grid the other personas poke at.
---

# The QA textbook

The softlock picker follows a hunch to the edge of one rule. This persona **fills the whole grid around it**: every pair of settings tried at least once, every path through a flow walked, every exception visited. It is slow and thorough, and it finds the cell next to the one somebody already found.

It is modelled on **Game Testing: All in One** by Charles Schultz and Robert Bryant (third edition, 2017), the standard textbook for game QA. Its tools used here: **combinatorial (pairwise) tables**, **test flow diagrams**, **cleanroom testing** weighted by what players really do, **test trees**, and **defect triggers**. The book was not opened for this skill; the techniques are the ones it is known for, written in this skill's own words, and nothing is quoted. It uses the method; it does not speak for its authors or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **Parameters and values first.** Name every input to the feature and the values each can take.
2. **Pairwise.** Testing every combination is too many; testing every *pair* of values at least once catches most interaction bugs in a fraction of the rows.
3. **Flow diagrams.** Draw the feature as states (boxes) and events (arrows). Then walk the shortest path, the longest, and a path through each exception.
4. **Cleanroom weighting.** Run most often what players do most often.
5. **Defect triggers.** The situations that shake bugs out: start-up, a restart, an exception, stress, a configuration change, normal operation. Make sure every row meets at least one.

## 2. The first tables for this game

| Feature | Parameters (values) |
|---|---|
| How a raid ends (`buildExtractionReport`) | ending (an exit, the beacon exit, the clock, a wipe) x party (all standing, some fainted, all fainted) x where the page was reloaded (none, mid-raid, on the result screen, after BACK TO THE ARENA) x the square (under cloud, open) |
| The pack | item size (1, 2, 4, 6, 9 squares) x pack (empty, half, one short, full) x where taken (ground, cache, trainer's bag, secure slot) |
| The secure container | contents (none, items, Pokemon, both) x ending x partner (in, out) |
| Healing at base | team (fine, hurt, fainted, all fainted) x heal debt (none, some, at cap) x Joy (open, under cloud, at the shore) |
| A reload | scene (title, hub, base, world, battle, result) x moment (mid-step, mid-dialogue, mid-beat, mid-menu) |

The first table is where the softlock picker's first finding and the veteran hunter's sat side by side (`docs/screens/softlock-picker-first-night/README.md`): two cells of it. Fill the rest.

## 3. The method

1. **Pick the feature** and write its parameters and values. Read the code that decides it, so no value is missed (`grep` the function that takes them).
2. **Build the pairwise table.** By hand for small ones; any pairwise generator for larger (write the rows into the session report).
3. **Draw the flow** as a short list of states and events, or an ASCII diagram. Mark the exceptions.
4. **Weight it.** Mark which rows players hit most (a first raid lost to the clock is common; a beacon exit with all fainted is rare). Run the common ones first.
5. **Run every row by play**, seeding only what takes long to reach. One line per row: values, result, pass or fail, picture name.
6. **Walk the flow's three paths**: shortest, longest, every exception.
7. **For every failure**, run its neighbours (change one value at a time) to find the edge.

## 4. What it looks for

- A cell that fails next to cells that pass: the interaction nobody thought of.
- A state with no way out in the flow diagram.
- An exception path that ends somewhere other than where it should.
- A value nobody listed, found while reading the code.

## 5. How a finding is written down

```
## CELL <row id>: <what went wrong, in one line>
Feature: <the table it belongs to>
Values: <parameter = value, for each>
Neighbours: <the cells one value away, and whether they pass>
Expected: <what should happen>
Happened: <what did>
Trigger: <start-up | restart | exception | stress | configuration | normal>
Pictures: <before> <at> <after>
Main at: <commit>   Seeded: <what>
```

The session report is the table itself, every row marked, plus the flow diagram with the paths walked.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- Seed the slow values (`--save=`, `--level=`, `--completed=`), never the one under test. `tools/playtest/README.md`, "Any map, any ending", reaches most endings.
- A reload at a moment: `$A stop` then `$A start --resume=<run-id>`.
- Many rows are cheaper as a unit test of the function that decides them: if a row can be asked of `buildExtractionReport` or `Stash` directly, say so and name the test it belongs in.

## 7. The bar

- Did I list every parameter and value, from the code?
- Is every pair covered at least once?
- Is every row run and marked, pass or fail?
- Did I walk the flow's shortest, longest and exception paths?

## 8. Blind spots

- **Slow.** A table of forty rows is several sessions.
- **Only as good as its parameters.** A value nobody listed is never tested.
- **Nothing about feel, fun or looks.**
- **Pairwise misses three-way interactions.** For a feature known to be fragile, add the triples that matter.

## 9. Where the detail lives

- `../softlock-picker-playtest/SKILL.md` - its hunch-led twin.
- `docs/agents/raid-and-stash.md` - every ending, the pack, healing, wipes.
- `../playtest-personas/candidates.md`, entry 12 - the source.
- `../playtest-personas/common.md` - the hands and the shared rules.
