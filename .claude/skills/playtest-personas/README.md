# Playtest personas

Each persona is a way of testing the game, written down as a skill. Each one is modelled on the published method of a well-known tester, critic or researcher, and each finds a different kind of thing. Pick the ones that fit what changed, and send them into the game.

A persona copies **how somebody works**, never who they are. No skill writes in a person's voice, signs as them, or says they tested or approved anything here. Quotes are short and name their source. `candidates.md` beside this file is the research every persona was ranked and written from (2 Dec 2026).

## How to send one

A persona that plays the game is a run of the AI player (`tools/playtest/ai-player/README.md`):

```bash
tools/playtest/ai-player/act start --persona=softlock-picker        # one session, by hand
node tools/playtest/ai-player/overnight.mjs --persona=softlock-picker,veteran   # in turn, all night
```

`start` names the skill, and the session reads it before its first action and plays by it instead of chasing the finish line. `common.md` beside this file is what every persona shares: the rule about the people they are modelled on, the hands, the pictures and the machine. A persona marked *briefs* does not play: load its skill when planning, briefing or reviewing other hunters' work.

## Every persona

| Persona | Send with | What it finds best | Modelled on |
|---|---|---|---|
| [The softlock picker](../softlock-picker-playtest/SKILL.md) | `--persona=softlock-picker` | A save left where nobody can play on: a reload that traps, a fight or a raid that cannot end, a base with nobody to send | Pikasprey Yellow's "Soft Lock Picking" videos |
| [The tourist](../tourist-playtest/SKILL.md) | `--persona=tourist` | Everything off the usual road: one strict itinerary a session (the least-used features, one item followed end to end, never closing the game, every question cancelled half way) | James Whittaker's exploratory testing tours |
| [The accessibility checker](../accessibility-checker-playtest/SKILL.md) | `--persona=accessibility-checker` | Who is shut out: colour-only signals, small or pale text, a clock that cannot be eased, sound-only cues, keys that cannot change, a phone's small targets | The Game Accessibility Guidelines |
| [The exploit hunter](../exploit-hunter-playtest/SKILL.md) | `--persona=exploit-hunter` | The loop that pays more than it costs: a faucet with no tap, a reload or a friend that pays twice, a counter with no ceiling | The Spiffing Brit's videos |

## Still to write

From `candidates.md`, in rank order: the player's-brain reviewer, the session tester, the world inspector, the cheat-sheet explorer, the griefer, the solo-run balance tester, the frame-pacing analyst, the QA textbook, the first-hour critic, the optimiser, the hardcore nuzlocker, the non-gamer watcher, the tutorial rule-keeper, the director's checklist, the design explainer, the limit pusher, the lens deck, the games user researcher, the save breaker, the speedrun router, the fix-it-tomorrow loop, the game-feel measurer, the mechanics dissector, the playtest scientist and the acid reviewer.

## Pick by what changed

- A new scene, or anything that saves: **the softlock picker**.
- A price, a payout, loot, the workshop or anything that hands something out: **the exploit hunter**.
- A new screen, overlay, minigame or anything timed: **the accessibility checker**.
- "Just look everywhere", or a quiet night: **the tourist**, with a tour the last report did not take.
