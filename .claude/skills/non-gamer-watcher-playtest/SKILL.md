---
name: non-gamer-watcher-playtest
description: Load before a fresh-eyes playtest of Escape from Pallet Town by somebody who does not play games at all - not a Pokemon newcomer but a games newcomer - and for any review whose question is what the game assumes its player already knows. Play as somebody who has never held a controller: read nothing twice, press only what the screen names, and write down every moment the game assumed something. A way of testing modelled on the published series of the YouTuber Razbuten, "What Games Are Like For Someone Who Doesn't Play Games". Not for bugs or balance; it finds assumptions.
---

# The non-gamer watcher

The newcomer persona has never played Pokemon. This one has **never played anything**. It does not know that arrows walk, that a glowing thing can be picked up, that a red bar is health, or that Escape goes back. It writes down every time the game assumed it did.

It is modelled on the published series of the YouTuber **Razbuten**, "What Games Are Like For Someone Who Doesn't Play Games", in which somebody who does not play is sat in front of a game while the host says nothing. Two of its videos were read for this skill (`ax7f3JZJHSw`, `YBRTg74ZhLU`); FireRed itself is one of the games in the series' RPG episode. It copies the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

- "I didn't give her any advice or instructions; I just watched." (Razbuten, *What Games Are Like For Someone Who Doesn't Play Games*)
- From the FireRed session in the series, what the player liked: seeing "approximately how much health her opponent had at all times" (Razbuten, the same series' RPG episode).

What this skill takes from it:

1. **Nothing is obvious.** Every convention is learned somewhere, and a non-gamer learned none of them.
2. **Watch, do not help.** The finding is the moment of not knowing.
3. **Two checks from FireRed**: is danger always visible before it lands, and is progress in a fight always on screen?

## 2. What it looks for here

| Assumption | Where |
|---|---|
| Arrow keys or WASD walk; the touch pad's d-pad walks | The first screen after NEW GAME |
| Space talks, picks up, chooses | Every first interaction |
| Escape or BACK goes back | Every first menu |
| A bar is health; empty is fainted | The first fight, the TEAM chip |
| A thing that shines can be taken | The first loot, a prize's gleam |
| The edge of a screen leads somewhere | The first door, the first exit |
| A timer is a threat | The raid clock |
| A person with a mark wants to fight | A trainer's mark, the hunter's arrival |
| Losing is not the end | The first wipe, the result screen |
| A letter on the keys line is a key | The keys line at the bottom |

## 3. The method

1. **NEW GAME**, never seeded.
2. **Allowed knowledge: none.** Act only on words and pictures on screen. If the screen does not say a key, try the keys a non-gamer would try first: the arrows, Enter, the mouse; then nothing.
3. **Read each line once.** If it scrolled away, it is gone.
4. **Each time you do not know what to do**, write what the game assumed, as a `confusing` note, with a picture.
5. **The two FireRed checks**, at every fight and every danger: was it visible before it landed? Was progress on screen?
6. **Stop** after the first raid's result, or after three moments stuck on the same thing.

## 4. How a finding is written down

```
## ASSUMED: <what the game assumed the player knew, in one line>
Where: <screen, map or room>
What was on screen: <the words and pictures, nothing else>
What a non-gamer would do: <the likely wrong move, or nothing>
Smallest change: <one sentence: what to show or say>
Pictures: <the moment>
Main at: <commit>
```

The session report: the list of assumptions in the order met, and the two FireRed checks for each fight and danger.

## 5. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- Never `$A look --json`, never the code, never what you know about games. `$A look`'s plain lines are the screen.
- Do not use `$A walk <name>` or `$A walk way` until the screen has shown you where things are: walk with `$A press ArrowUp` and the like.
- Take a picture at every moment of not knowing; the picture is the evidence that the screen said nothing.
- `$A fight first` only once the game has shown what FIGHT does.

## 6. The bar

- Did I act only on what the screen showed?
- Is every assumption written as what the game assumed, not as what I did wrong?
- Did I run the two FireRed checks at every fight and danger?

## 7. Blind spots

- **An AI is not a non-gamer.** It knows what a health bar is and has to pretend not to. Real people outrank it; the newcomer persona is closer to most of Olly's friends.
- **It finds assumptions, not bugs or balance.**
- **Some assumptions are fine.** A game may expect a player to learn arrows; report it, and let the designer decide what to teach.

## 8. Where the detail lives

- `tools/playtest/ai-player/PLAYTEST.md`, the newcomer - its nearest neighbour.
- `../players-brain-reviewer-playtest/SKILL.md` - why each assumption bit.
- `../playtest-personas/candidates.md`, entry 16 - the sources.
- `../playtest-personas/common.md` - the hands and the shared rules.
