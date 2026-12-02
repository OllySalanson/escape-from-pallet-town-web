---
name: first-hour-critic-playtest
description: Load after any change to a new save's opening in Escape from Pallet Town - the title, choosing a partner, the first raid, the first hunter, the first extraction, the harbour coming back - and for any playtest whose question is whether a newcomer would stay. Start a new save with a timer, write down the minute of each first (choice, fight, reward, explanation), list everything on screen that cannot be used yet, and end with whether you would play a second raid and why. A way of reviewing modelled on the published first-hours reviews of the YouTuber Josh Strife Hayes ("Worst MMO Ever?"). Not for bugs or balance; it is taste with a stopwatch.
---

# The first-hour critic

The newcomer persona plays until it is stuck. This one plays **the first hour with a stopwatch** and asks the only question the first hour has to answer: would I come back? It writes down when each first thing happens, what was put in front of the player before it could be used, and ends on a verdict.

It is modelled on the published videos of **Josh Strife Hayes**, a YouTuber best known for "Worst MMO Ever?", in which the opening hours are played of one online game after another and asks whether a newcomer would stay. The videos were not opened for this skill, so nothing is quoted; the method is the shape every episode follows. It copies the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **The same walk every time**: making a character, the tutorial, the first fight, the first town, the menus, the shop. Comparable because it is the same.
2. **Clock the firsts.** How many minutes before the player does something that *is* the game?
3. **Count the clutter.** Everything on screen the player cannot use yet is a cost.
4. **Notice what it sells.** What the opening pushes the player towards, and whether that is the game's best foot.
5. **End on a verdict.** Would I play on, and why, in one honest sentence.

## 2. The walk, in this game

| First | When it should come | Clock it |
|---|---|---|
| A choice that matters | The partner off the rail | Minute: |
| Doing the game's thing | Standing in a raid, the clock running | Minute: |
| The first fight | Wild grass or a trainer on the way | Minute: |
| The first reward | Loot picked up, a catch, money | Minute: |
| The first danger | The hunter announced (a new save's first raid is chased at forty seconds, `docs/agents/greystone-vale.md`) | Minute: |
| The first way out | An exit reached, a ride boarded | Minute: |
| The first result | The result screen: what was kept, what was lost | Minute: |
| Home | The harbour after: what changed because of the raid | Minute: |
| The second raid | Back over the rail | Minute: |
| The first time something is explained twice | Any line repeated by a second person or screen | Minute: |

## 3. The method

1. **NEW GAME, timer on.** Write the real time at the title.
2. **Play as a curious newcomer**: read everything once, press what the screen names, do not use what you know about Pokemon from outside.
3. **Clock each first** in the table as it happens (`$A goal` with the minute, so the actions log keeps it).
4. **At each new screen, list what cannot be used yet**: buttons that refuse, rooms under cloud, menus with nothing in them, keys named on the keys line that do nothing now.
5. **Note what is sold**: where the opening points the player, every time, and whether it is the fun part.
6. **Run the ten tutorial rules** (`../tutorial-rule-keeper-playtest/SKILL.md`) as a checklist over the same hour.
7. **Stop at sixty minutes** or at the start of the third raid, whichever is first.
8. **The verdict**: would I play a second evening, and the one reason why or why not.

## 4. What it looks for

- A long wait before the game's own thing.
- Clutter: things on screen before they can be used.
- The same thing explained twice, or nothing explained at all.
- An opening that sells something other than the game's best part.
- A first loss that teaches nothing, or a first win that means nothing.

## 5. How a finding is written down

```
## FIRST HOUR (<wait | clutter | repeat | silence | sells | loss>): <the finding in one line>
Minute: <when>
Where: <screen, map or room>
What the newcomer met: <what was on screen>
Why it costs: <what it does to wanting to go on>
Smallest change: <one sentence>
Pictures: <the moment>
Main at: <commit>
```

The session report: the table of firsts with minutes, the clutter list, what the opening sells, the tutorial checklist, and the verdict sentence.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- Always a new save, never seeded. A seeded first hour is not a first hour.
- The minute is real time at about ten actions a minute; also write the game's own raid clock at each first, since the driver is slower than a person.
- A real window and pixels build for anything judged by eye (`common.md`).
- `tools/playtest/firstHour.mjs` and `firstRaid.mjs` are earlier drivers of the same walk; their pictures are a good "before".

## 7. The bar

- Is every first clocked?
- Is the clutter list written screen by screen?
- Did I end with a verdict and its one reason?
- Did I play from a new save, unseeded?

## 8. Blind spots

- **Taste.** Two runs give two verdicts; the table of firsts is the part that compares.
- **Online-game habits.** Shops, grind and other players weigh differently in a game played with friends.
- **An AI is not bored.** It will sit through a wait a person would leave; trust the stopwatch over the feeling.
- **Nothing past the first hour.**

## 9. Where the detail lives

- `../tutorial-rule-keeper-playtest/SKILL.md` - the ten rules run inside this hour.
- `../players-brain-reviewer-playtest/SKILL.md` - why each confusing first confused.
- `tools/playtest/ai-player/PLAYTEST.md`, the newcomer - the hunt this one times.
- `docs/agents/harbour.md` - a new game's partner, and a new save's way into its first raid.
- `../playtest-personas/candidates.md`, entry 13 - the source.
