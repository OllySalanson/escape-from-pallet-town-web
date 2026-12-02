---
name: limit-pusher-playtest
description: Load before the map maker or the Bolthole's decorating gets a new thing to place in Escape from Pallet Town, before a publish or load path changes, and for any playtest whose question is how many, how big, how far, how long before the game falls over. Find a counter with no ceiling, push it until something slows, clips or refuses, then feed one system into another. A way of testing modelled on the published videos of the YouTuber Let's Game It Out, who plays building and management games in the least intended way possible. Not for raids, which are bounded on purpose, or for fun.
---

# The limit pusher

Most hunters play within the game's sense of scale. This one asks **what is the most?** The biggest map, the most doors, the most figures, the most furniture in one room. It pushes a counter until something slows, clips or refuses, and checks the refusal is said plainly.

It is modelled on the published videos of **Let's Game It Out**, a YouTuber who plays building and management games in the least intended way possible: towering, overfilled, absurd builds that find where a game's systems stop holding. One video was read for this skill (`t2X3wlvoShg`). It copies the method; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **Find a counter with no ceiling.** Anything the player can add more of.
2. **Push it** until the frame rate drops, something draws wrong, or the game refuses.
3. **Feed one system into another**: the absurd thing from one place carried into the next.
4. **A refusal is good** if it is plain; a slowdown, a clip or a silent failure is the finding.

## 2. Where this game has counters

Raids are bounded on purpose (a five-minute clock, a pack of squares). The open-ended places are elsewhere.

| Place | Push |
|---|---|
| MAKE A MAP (`docs/agents/map-maker.md`) | The biggest map, the most areas, the most doors, the most figures, the most exits; a map of nothing but water; the longest name |
| Publishing and loading a player map | The largest file the maker will save; publish it, load it, play it (`docs/agents/online-services.md`) |
| The Bolthole's decorating (H) | The most furniture in one room; pieces stacked, turned, in doorways |
| The chest | All 151, every item at its most |
| The harbour | The most players on the local stand-in; every regular and every friend in one spot |
| The flight recorder and session recording | The longest session |

`tools/playtest/makerHuge.mjs` and `makerGrow.mjs` already push the maker: read what they measured first.

## 3. The method

1. **Pick the counter** and say its ceiling, if the code has one (`grep` for the limit). `$A goal "LIMIT: <counter>"`.
2. **Push in steps**: 10, 100, 1000, or double each time. At each step: a picture, the time it took to save, publish, load or draw (measure it), and the browser's memory (`status.json`, or `ps` on the browser's process group).
3. **Stop** at the first slowdown, clip, refusal or failure. Write the value.
4. **Check the refusal**: does it say what and why, at the moment of the click (`docs/agents/map-maker.md`: the maker refuses what it can see is wrong, at the click)?
5. **Feed it on**: take the absurd thing to the next system (the huge map into a raid, the full room into a visit).

## 4. How a finding is written down

```
## LIMIT (<slows | clips | refuses badly | fails silently>): <the counter, and the value it broke at>
Counter: <what was pushed, where>
Steps: <value: time, memory, what was seen> for each step
Broke at: <value> - <what happened>
The ceiling in the code: <file:line, or none>
Smallest fix: <one sentence: a ceiling, a refusal said plainly, a cheaper draw>
Pictures: <an early step> <the break>
Main at: <commit>
```

## 5. Driving it here

`../playtest-personas/common.md` is the hands. The maker is mouse-first: drive it through its own drivers (`tools/playtest/maker*.mjs`) rather than `act`. **Watch memory**: a pushed page can pass the watchdog's ceiling for one browser (about 1.5 GB); stop before it, and say where you stopped.

## 6. The bar

- Did I find the code's ceiling first, if there is one?
- Is every step measured (time, memory) with a picture?
- Did I check the refusal is said plainly?

## 7. Blind spots

- **Bounded places pass.** Raids are limited on purpose.
- **Absurd is not likely.** A thousand doors is not a player's map; weigh a break by how far past a real map it came.
- **This machine is small.** A limit found here may be the PC's, not the game's; say what the machine had free.

## 8. Where the detail lives

- `docs/agents/map-maker.md` - the maker, its refusals, areas and doors.
- `docs/agents/harbour.md` - decorating the Bolthole.
- `../playtest-personas/candidates.md`, entry 20 - the source.
