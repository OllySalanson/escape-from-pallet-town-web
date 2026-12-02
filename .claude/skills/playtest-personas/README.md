# Playtest personas

Each persona is a way of testing the game, written down as a skill. Each one is modelled on the published method of a well-known tester, critic or researcher, and each finds a different kind of thing. Pick the ones that fit what changed, and send them into the game.

A persona copies **how somebody works**, never who they are. No skill writes in a person's voice, signs as them, or says they tested or approved anything here. Quotes are short and name their source. `candidates.md` beside this file is the research every persona was ranked and written from (2 Dec 2026).

## How to send one

A persona that plays the game is a run of the AI player (`tools/playtest/ai-player/README.md`):

```bash
tools/playtest/ai-player/act start --persona=softlock-picker        # one session, by hand
node tools/playtest/ai-player/overnight.mjs --persona=softlock-picker,veteran   # in turn, all night
```

`start` names the skill, and the session reads it before its first action and plays by it instead of chasing the finish line. `common.md` beside this file is what every persona shares: the rule about the people they are modelled on, the hands, the pictures and the machine. A persona that briefs does not play (the second table): load its skill when planning, briefing or reviewing other hunters' work.

## Every persona that plays

In rank order, from `candidates.md`.

| Persona | Send with | What it finds best | Modelled on |
|---|---|---|---|
| [The softlock picker](../softlock-picker-playtest/SKILL.md) | `--persona=softlock-picker` | A save left where nobody can play on: a reload that traps, a fight or a raid that cannot end, a base with nobody to send | Pikasprey Yellow's "Soft Lock Picking" videos |
| [The tourist](../tourist-playtest/SKILL.md) | `--persona=tourist` | Everything off the usual road: one strict itinerary a session (the least-used features, one item followed end to end, never closing the game, every question cancelled half way) | James Whittaker's exploratory testing tours |
| [The accessibility checker](../accessibility-checker-playtest/SKILL.md) | `--persona=accessibility-checker` | Who is shut out: colour-only signals, small or pale text, a clock that cannot be eased, sound-only cues, keys that cannot change, a phone's small targets | The Game Accessibility Guidelines |
| [The exploit hunter](../exploit-hunter-playtest/SKILL.md) | `--persona=exploit-hunter` | The loop that pays more than it costs: a faucet with no tap, a reload or a friend that pays twice, a counter with no ceiling | The Spiffing Brit's videos |
| [The player's-brain reviewer](../players-brain-reviewer-playtest/SKILL.md) | `--persona=players-brain-reviewer` | Why a player missed, misread, forgot or did not want something: a screen with no one thing to notice, a sign with no feedback, too much to hold in the head | Celia Hodent's The Gamer's Brain |
| [The world inspector](../world-inspector-playtest/SKILL.md) | `--persona=world-inspector` | Whether the world holds together as a place: a door to nowhere, a road that ends for no reason, a town nobody could live in, and what delights | Any Austin's videos |
| [The cheat-sheet explorer](../cheat-sheet-explorer-playtest/SKILL.md) | `--persona=cheat-sheet-explorer` | The edge cases of one screen's field or count: zero, one, many, too big, interrupted, reversed | Hendrickson, Lyndsay and Emery's Test Heuristics Cheat Sheet |
| [The griefer](../griefer-playtest/SKILL.md) | `--persona=griefer` | What one player can do to spoil another's evening in the shared harbour, friend rooms, house visits and published maps | Richard Bartle's "killer" player type |
| [The solo-run balance tester](../solo-run-balance-tester-playtest/SKILL.md) | `--persona=solo-run-balance-tester` | Which Pokemon make a fight trivial, which hit a wall, and which fights are a lottery | Jrose11's one-Pokemon runs |
| [The frame-pacing analyst](../frame-pacing-analyst-playtest/SKILL.md) | `--persona=frame-pacing-analyst` | How the game moves on the glass: judder, a pixel wider than its neighbour, uneven frame times, input lag - in numbers | Digital Foundry's technical analysis |
| [The QA textbook](../qa-textbook-playtest/SKILL.md) | `--persona=qa-textbook` | The neighbouring cells of a feature with many settings or endings: a pairwise table and a state flow, every row run | Schultz and Bryant's Game Testing: All in One |
| [The first-hour critic](../first-hour-critic-playtest/SKILL.md) | `--persona=first-hour-critic` | Whether a newcomer stays: the minute of every first, the waiting, the clutter nobody can use yet | Josh Strife Hayes's first-hours reviews |
| [The optimiser](../optimiser-playtest/SKILL.md) | `--persona=optimiser` | The dull strategy that pays best: walking straight out, fleeing everything, one over-levelled Pokemon | Soren Johnson's design writing |
| [The hardcore nuzlocker](../hardcore-nuzlocker-playtest/SKILL.md) | `--persona=hardcore-nuzlocker` | A fight a careful player cannot plan from what the game shows, only by losing once | Pokemon Challenges' hardcore Nuzlocke runs |
| [The non-gamer watcher](../non-gamer-watcher-playtest/SKILL.md) | `--persona=non-gamer-watcher` | What the game assumes its player already knows about games at all | Razbuten's "What Games Are Like For Someone Who Doesn't Play Games" |
| [The tutorial rule-keeper](../tutorial-rule-keeper-playtest/SKILL.md) | `--persona=tutorial-rule-keeper` | Teaching that breaks a rule: too many words, told before it is needed, a mechanic never shown | George Fan's ten tutorial rules |
| [The limit pusher](../limit-pusher-playtest/SKILL.md) | `--persona=limit-pusher` | How many, how big, how long before the map maker, the Bolthole or a publish falls over | Let's Game It Out's videos |
| [The save breaker](../save-breaker-playtest/SKILL.md) | `--persona=save-breaker` | What the game does with a save it never expected: one broken field at a time, never a quietly empty vault | TheZZAZZGlitch's save research |
| [The speedrun router](../speedrun-router-playtest/SKILL.md) | `--persona=speedrun-router` | A skipped step in the intended order, a dead raid, a shortcut through a gate | Pokemon speedrun routing (Werster and the FireRed routes) |
| [The game-feel measurer](../game-feel-measurer-playtest/SKILL.md) | `--persona=game-feel-measurer` | How control feels, timed: press to movement, a step, a turn, a menu move, and every response with no sound or motion | Steve Swink's Game Feel |
| [The mechanics dissector](../mechanics-dissector-playtest/SKILL.md) | `--persona=mechanics-dissector` | Where play and code disagree at the edges of one small system | pannenkoek2012's videos |
| [The acid reviewer](../acid-reviewer-playtest/SKILL.md) | `--persona=acid-reviewer` | The flaw a stranger would mock, and whether twenty minutes live up to the README's pitch | Zero Punctuation's speed and candour, never its voice |

## Every persona that briefs

These do not play. Load the skill when planning a night, briefing hunters, reading their runs or running a review.

| Persona | What it is for | Modelled on |
|---|---|---|
| [The session tester](../session-tester-playtest/SKILL.md) | A one-sentence charter for each session, the product's parts walked so nothing is forgotten, and a debrief in a fixed form | Bach and Bolton's Rapid Software Testing |
| [The director's checklist](../directors-checklist-playtest/SKILL.md) | Ranking and writing up a batch of findings so each one can be acted on | Masahiro Sakurai's "on Creating Games" |
| [The design explainer](../design-explainer-playtest/SKILL.md) | Whether what the design assumed about players is true, read from what fresh runs did | Game Maker's Toolkit |
| [The lens deck](../lens-deck-playtest/SKILL.md) | Why a screen or a raid "feels flat", through five lenses that fit it | Jesse Schell's The Art of Game Design |
| [The games user researcher](../games-user-researcher-playtest/SKILL.md) | An evening of real people (Olly's friends) playing: the question, the method, watching without helping | Steve Bromley's How To Be A Games User Researcher |
| [The fix-it-tomorrow loop](../fix-it-tomorrow-loop-playtest/SKILL.md) | Running hunters over several nights: fix the obvious at once, send the next on the fixed build | RITE, from Microsoft's games user research group |
| [The playtest scientist](../playtest-scientist-playtest/SKILL.md) | Testing a design decision: the prediction first, one change, test again | Valve's playtesting, Mike Ambinder |

## Pick by what changed

- A new scene, or anything that saves: **the softlock picker**; the save format or a migration: **the save breaker**.
- A price, a payout, loot, the workshop or anything that hands something out: **the exploit hunter**, then **the optimiser** for whether the best way is also fun.
- A new screen, overlay, minigame or anything timed: **the accessibility checker**, **the player's-brain reviewer**, and **the cheat-sheet explorer** for its fields and counts.
- The opening, the first raid or anything a newcomer meets: **the first-hour critic**, **the tutorial rule-keeper** and **the non-gamer watcher**.
- A district, a room or a map: **the world inspector**; its gates, keys and exits: **the speedrun router**.
- A boss, a gym, a hunter or a party: **the hardcore nuzlocker** and **the solo-run balance tester**.
- Walking, the camera, the stage or a timing: **the frame-pacing analyst** and **the game-feel measurer**; one rule of it to the last detail: **the mechanics dissector**.
- The shared harbour, friend rooms or published maps: **the griefer**; the maker or the Bolthole's decorating: **the limit pusher**.
- A feature with many settings or endings: **the QA textbook**.
- Before showing the game to new people: **the acid reviewer**.
- "Just look everywhere", or a quiet night: **the tourist**, with a tour the last report did not take.
- A night of several: **the session tester** charters it, **the director's checklist** ranks what comes back, **the fix-it-tomorrow loop** decides what to fix before the next.
