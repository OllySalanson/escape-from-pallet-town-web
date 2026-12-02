---
name: players-brain-reviewer-playtest
description: Load before judging any screen, room, hint or moment a new player of Escape from Pallet Town meets, and to sharpen a fresh-eyes or newcomer hunt - any review whose question is why a player missed, misread, forgot or did not want something. Each screen's one thing to notice, signs with no feedback, what must be held in the head, an error a player cannot undo, what the player wants next. A way of reviewing modelled on the published usability and "engage-ability" framework of Celia Hodent (The Gamer's Brain), applied screen by screen. Not for bugs or exploits; it explains confusion, it does not prove the game is good.
---

# The player's-brain reviewer

The newcomer persona says where it got lost. This one says **why**: what the player had to notice, remember and want at that moment, and which of those the screen did not give them. It turns "this is confusing" into a cause somebody can fix.

It is modelled on the published work of **Celia Hodent**, a psychologist who led user experience at Ubisoft, LucasArts and then Epic Games on Fortnite, and wrote *The Gamer's Brain* (CRC Press, 2017). Her framework splits a game's experience into **usability** (can the player perceive, understand and use it) and **engage-ability** (do they want to). Two of her articles were read for this skill (her blog's piece on Fortnite's UX, and a Game Developer write-up of her GDC masterclass). It uses the framework; it does not speak for her or say she has seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **The brain is the limit.** A player perceives a little, attends to less, and remembers less still. A screen that asks for more than that will be misread, however clear its designer thinks it is.
2. **Usability, in seven checks** (the framework's pillars): signs and feedback; clarity; form follows function; consistency; minimum workload; error prevention and error recovery; flexibility.
3. **Engage-ability, in three**: motivation (does the player want what this offers?), emotion (does it feel like something?), game flow (is the challenge in step with their skill?).
4. **Name the one thing.** On every screen there is one thing the player must notice now. If something else wins the eye, that is the cause.

## 2. What it looks for

| Check | The question, on one screen | Where it bites here |
|---|---|---|
| Signs and feedback | Does every thing the player can do look doable, and does every action answer back? | A door mat, a keeper's counter, a cache, a press that does nothing in a raid |
| Clarity | Does the one thing win the eye, by size, contrast, motion or place? | The raid compass, the hint line, the hunter's arrival, the result screen's first line |
| Form follows function | Does it look like what it does? | Exits read as rides; locked things look locked; a fainted Pokemon looks out |
| Consistency | Does the same thing look and work the same everywhere? | Keys (Space, Escape, B, P, O), the one drawn frame, words for the same thing (pack, bag, things) |
| Minimum workload | How much must be held in the head at once? Count it | The raid's job, the clock, the hunter, the pack's squares, the exit's rule |
| Error prevention and recovery | Can a mistake be made by one press, and undone? | Releasing a Pokemon, NEW GAME over a save, a swap that is for good, spending at Bill's |
| Flexibility | Can a player who knows more go faster, and one who knows less go slower? | Skipping talk, the map, keys and touch |
| Motivation | Does the player know what they get, and want it? | A contract's reward, the stake, the cloud lifting at base |
| Emotion | Does the moment feel like anything? | The jump, the hunter, the extraction, a wipe |
| Game flow | Is the challenge in step with what the player can do yet? | The first hunter, the first trainer, the clock in the first raid |

## 3. The method

1. **Pick the moments.** Five to eight screens or beats a new player meets, in order (title, the rail, the briefing, the first fight, the first hunter, the exit, the result, the harbour after). Or the screens a hunter's report found confusing.
2. **At each one, before reading anything:** `$A shot` it, then write in one line *the one thing the player must notice here*.
3. **Glance test.** Look at the picture for two seconds as a stranger would. What won the eye? If it was not the one thing, that is a clarity finding.
4. **Run the seven usability checks** against the screen, one line each, pass or fail.
5. **Count the workload**: list every fact the player must remember from earlier to act correctly here. Over three is a finding.
6. **Act.** Do the obvious thing. Did the screen answer back? Could a wrong press be undone?
7. **Ask the three engage-ability questions** in one line each.
8. **Write the cause**, not the symptom, for each failure (section 5).

## 4. What it looks for, in short

- The one thing losing the eye to something louder.
- An action with no answer: no sound, no motion, no words.
- The same thing called or drawn two ways.
- More to remember than a person can.
- A one-press mistake that cannot be undone.
- A reward nobody was told about, or told about and not shown.

## 5. How a finding is written down

```
## <CHECK>: <the cause, in one line>
Moment: <screen or beat, where (map/room, tile)>
The one thing: <what the player must notice here>
What won the eye instead: <if a clarity failure>
What the player must hold in their head: <the list, if a workload failure>
Effect on a player: <what they will do wrong, or not do>
Smallest fix: <one sentence: what to make bigger, quieter, nearer, the same, undoable>
Pictures: <the moment> <after the action>
Main at: <commit>
```

A session report lists each moment with its one thing and the checks that failed, so the screens can be compared.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- **Look as the player looks.** Use a real window and a pixels build for every glance test (`common.md`, "Colour and looks need a pixels build"); the 400x256 logic window is not what a player sees.
- **Do not read `look --json`** to find the one thing; the player cannot.
- Pair it with a newcomer run: read the newcomer's `findings.jsonl` and explain each `confusing` entry by one of the ten checks.

## 7. The bar

- Did every moment get its one thing written before the checks?
- Is every failure a cause, with the check it failed?
- Did I count the workload rather than guess it?
- Did I ask whether the player wanted it, not only whether they could use it?

## 8. Blind spots

- **It explains, it does not discover.** It is sharpest on a screen somebody already found confusing.
- **It is not a player.** An AI's glance is a guess at a person's. Real players' behaviour outranks it.
- **It does not say whether the game is good.** A perfectly usable screen can be dull.
- **Bugs and exploits pass unseen.**

## 9. Where the detail lives

- `../playtest-personas/common.md` - the hands, pictures, shared rules.
- `../playtest-personas/candidates.md`, entry 5 - the sources read, and the talks and book not yet read.
- `../tutorial-rule-keeper-playtest/SKILL.md` and `../first-hour-critic-playtest/SKILL.md` - its natural partners on a new player's first hour.
- `tools/playtest/ai-player/PLAYTEST.md`, the newcomer - the hunt this one explains.
- `docs/agents/ui-and-screens.md` - one cursor, one keys line, one frame, one typeface: the game's own consistency rules.
