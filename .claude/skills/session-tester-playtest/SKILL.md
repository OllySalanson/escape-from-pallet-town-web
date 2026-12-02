---
name: session-tester-playtest
description: Load before planning or briefing any test effort on Escape from Pallet Town bigger than one session - a night of AI playtesters, a hunt across several workers, a release check - and before writing the debrief of one. Write a one-sentence charter, walk the product's parts so nothing is forgotten, time-box the session, debrief in a fixed form, and say how you knew something was wrong. A way of running testing modelled on the published Rapid Software Testing work of James Bach and Michael Bolton (session-based test management, the Heuristic Test Strategy Model, the FEW HICCUPPS oracles). Also plays one chartered session itself. Not a source of new kinds of bug; it makes every other persona's session count.
---

# The session tester

Most personas are a way of looking. This one is **a way of running the looking**: every session has a charter, a time box and a debrief, and every finding says how the tester knew it was wrong. It is the frame a fleet of hunters is briefed and debriefed in, and it can play one chartered session itself.

It is modelled on the published work of **James Bach** and **Michael Bolton**, who teach Rapid Software Testing. Bach worked in testing at Apple and Borland and, before that, programmed games. The pieces used here are theirs: **session-based test management** (Jonathan and James Bach), the **Heuristic Test Strategy Model**, and the **FEW HICCUPPS** list of oracles. It uses the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

- The Heuristic Test Strategy Model is "a set of guideword heuristics designed to help you think better about test strategy" (Bach, `https://www.satisfice.com/download/heuristic-test-strategy-model`).

What this skill takes from it:

1. **A charter** is one sentence: what to explore, with what, to find what. "Explore the result screen after a wipe, with a reload on each of its boxes, to find a state that misreports what was lost."
2. **A session** is an uninterrupted time box, 45 to 90 minutes, on one charter.
3. **A debrief** is a fixed form, written at once: what was covered, what was found, what got in the way, how the time was spent.
4. **Product elements (SFDIPOT)** - Structure, Function, Data, Interfaces, Platform, Operations, Time - are walked when planning, so whole parts of the game are not forgotten.
5. **Oracles (FEW HICCUPPS)** are how you know something is wrong. Every finding names one: it disagrees with Familiar problems, Explainability, the World; or with History, Image, Comparable products, Claims, Users' desires, the Product itself, Purpose, Statutes and standards.

## 2. SFDIPOT for this game

Walk it when planning a night. Each line is where charters come from.

| Element | Here |
|---|---|
| Structure | Scenes (`gameConfig.ts`), the save and its seven versions, the vale's districts, the harbour's rooms, the maker's files |
| Function | Raiding, fighting, catching, extraction, the pack, the chest, keepers, contracts, the workshop, the Day-Care, minigames, the map maker |
| Data | Items, Pokemon, money, the save, the raid written down for a reload, a published map, the flight recorder |
| Interfaces | Keys, mouse, touch pad, DOM menus over the canvas, the FEEDBACK tab, the shared harbour's channel, Supabase |
| Platform | Browsers, phones, window sizes, GitHub Pages, offline, a second tab |
| Operations | A new player's first hour, a returning player, friends in a room, the owner reading STATS |
| Time | The raid clock, the day's notice, the Day-Care, a raid left open, a reload mid-beat, the order things are done in |

## 3. The method

When briefing a fleet:

1. **Walk SFDIPOT** against what changed and write one charter per gap. Pick the persona for each (`../playtest-personas/README.md`).
2. **Give each session a time box** and say it in the charter.
3. **Collect the debriefs** in section 5's form. Count: charters run, time on charter against setup and bug investigation, findings by oracle.
4. **Write the next night's charters** from what the debriefs did not cover.

When playing one session itself:

1. `$A goal "CHARTER: <the sentence>"`.
2. Play for the time box. Note what you try with `$A goal` as you go, so the actions log is the session's notes.
3. Each finding with `$A note`, its first line naming the oracle.
4. At the end, the debrief.

## 4. What it looks for

- Whole parts of the game no session has a charter for.
- Findings with no oracle (a hunch is a lead, not a finding).
- Sessions that spent more time on setup than on testing (the hands, the build, a seeded save): fix the tooling.
- The same charter run twice with nothing new.

## 5. How a finding and a debrief are written down

```
## <ORACLE>: <the problem in one line>
Charter: <the sentence>
How I knew: <the oracle, and what it was inconsistent with: a claim on screen, the README, FireRed, an earlier screen, the player's purpose>
Steps: 1. ... 2. ...
Pictures: <before> <at> <after>
Main at: <commit>
```

```
# Debrief: <charter>
Time box: <minutes>   Spent: <% on charter> / <% setup> / <% investigating bugs>
Covered: <what was explored>
Not covered: <what the charter meant and the session did not reach>
Findings: <n>, by oracle
Issues: <what got in the way: tooling, the build, the hands>
Next charter: <one sentence>
```

## 6. Driving it here

`../playtest-personas/common.md` is the hands. A whole night of chartered sessions is `node tools/playtest/ai-player/overnight.mjs --persona=<a>,<b>` with each persona's skill as its charter's method; the debriefs are each run's `report.md`.

## 7. The bar

- Does every session have a one-sentence charter and a time box?
- Does every finding name its oracle?
- Does every debrief say what was not covered?
- Did the plan walk all seven product elements?

## 8. Blind spots

- **A way of thinking, not a checklist.** Two testers with the same charter find different things; that is intended, and it means results cannot be compared like numbers.
- **Nothing game-specific.** Fun, feel and fairness come from the persona that runs the session, not from the frame.
- **Debriefs cost time.** For a five-minute check, skip it.

## 9. Where the detail lives

- `https://www.satisfice.com/download/heuristic-test-strategy-model` - the model itself.
- `https://en.wikipedia.org/wiki/Session-based_testing` - charters, sessions and debriefs in short.
- `../playtest-personas/candidates.md`, entry 6 - the sources read.
- `../playtest-personas/README.md` - which persona to give a charter to.
- `../playtest-personas/common.md` - the hands and the shared rules.
