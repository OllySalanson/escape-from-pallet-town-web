---
name: save-breaker-playtest
description: Load after any change to Escape from Pallet Town's save format, to SaveManager's migrations, to what is read from browser storage (the save, the raid written down for a reload, a player map, the house) or to the version list - and for any review whose question is what the game does with data it never expected. Take a good save and break one field at a time (missing, the wrong kind, huge, negative, from a newer version), load each, and require that the game either plays or says plainly why not, and never quietly hands back an empty vault. A way of testing modelled on the published Pokemon save and memory research of the YouTuber TheZZAZZGlitch. Editing storage by hand is the point here. Not for play; players do not do this.
---

# The save breaker

Every other persona plays by the rules and is forbidden to touch storage. This one **only** touches storage. It hands the game saves it never wrote - a field missing, the wrong kind, absurdly large, from the future - and checks the game either plays on or says plainly why not. It is the softlock picker's forbidden half, done on purpose.

It is modelled on the published work of **TheZZAZZGlitch**, a Pokemon glitch researcher on YouTube known for explaining how the old games' memory and save data can be bent. The memory tricks do not carry over to a browser game; one idea does: what does the game do with data it did not expect? The videos were not opened for this skill, so nothing is quoted. It uses the idea; it does not speak for them or say they have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **The save is plain text in the browser's storage**, under `escape-from-pallet-town.save.v1` (`SAVE_KEY` in `src/game/save/SaveManager.ts`), with the raid written down beside it for a reload.
2. **One field at a time.** Break one thing, load, watch. Then the next.
3. **Two acceptable outcomes**: it plays, or it says plainly why it cannot. Everything else is a finding.
4. **The worst outcome is silent**: a save that loads, looks fine, and has lost something. AGENTS.md records one that did: old saves once loaded as an empty vault and were written back over, destroying a team.

## 2. What to break

`SaveManager.ts` accepts versions 1 to 7, and accepting one is a promise to honour everything in it (AGENTS.md).

| Break | Into |
|---|---|
| Version | Each accepted version (1 to 7); 8 (from the future); 0; a string; missing |
| A required list | Missing, empty, `null`, a number instead of a list |
| A Pokemon | Level 0, 101, negative HP, HP over max, an unknown species id, a move it cannot know, a nickname of 500 characters |
| An item | An unknown item id, a count of 0, -1, 10^9 |
| Money | Negative, a float, 10^15 |
| The raid written down | Present with no raid in the save; a raid in the save with none written down; one from a different raid |
| Progress | An unknown contract id, a retired map's contract, a beaten boss that does not exist |
| The whole thing | Truncated half way; not JSON; empty; 5 MB of padding |
| Other keys | A player map, the house, the harbour name: the same breaks |

## 3. The method

1. **Take a good save**: from a run's `save.json` or `storage.json` (`tools/playtest/ai-player/runs/<run-id>/`), or `docs/screens/softlock-picker-first-night/saves/`.
2. **Read the loader first**: `SaveManager.ts`'s validation (`grep` the version check and the migrations), so you know which breaks it claims to handle.
3. **Break one field**, write the result to a file, and start from it: `$A start --persona=save-breaker --storage=<file>` (or `--save=<file>` for the save alone).
4. **Look at the title** (does CONTINUE say anything?), choose CONTINUE, and look at the harbour, YOUR THINGS (B) and YOUR TEAM (P).
5. **Grade it**: PLAYS (and nothing lost), REFUSES PLAINLY, or a finding: LOST QUIETLY, CRASHED, HUNG, or PLAYS WRONG (the bad value reached the screen).
6. **Then play one minute** and reload: did the game write the bad value back, or repair it, or lose more?
7. **Keep each broken file** beside the finding.

## 4. How a finding is written down

```
## <LOST QUIETLY | CRASHED | HUNG | PLAYS WRONG>: <the break, in one line>
Field: <path in the save, e.g. vault.pokemon[0].level>
Broken to: <the value>
Loader's claim: <what SaveManager.ts says it does with it, file:line>
What happened: <title, CONTINUE, harbour, things, team>
After a minute and a reload: <written back, repaired, or worse>
Smallest fix: <one sentence: a check, a migration, a plain refusal>
Pictures: <title> <the harbour or the error> <after reload>
Main at: <commit>   File: <the broken save, kept>
```

A break the loader handled is one line: field, value, PLAYS or REFUSES PLAINLY.

## 5. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- Edit a copy, never a run's own `save.json` in place. `jq` or a short script writes the broken file.
- Many breaks are cheaper as a unit test of the loader: `SaveManager.test.ts` pins every accepted version; say which test a finding belongs in.
- An error on load may appear only in the browser's console: `$A look --json` shows `SINCE LAST ACTION: error` lines.

## 6. The bar

- Did I read the loader before breaking anything?
- One field per try, each graded?
- Did I play a minute and reload after each, to see what was written back?
- Is every broken file kept?

## 7. Blind spots

- **Players do not do this.** A finding here is about sturdiness, not play; weigh it by whether a real save could ever look like that (an old version, a truncated write, two tabs).
- **The browser's own limits** (storage quota, private mode) are only partly reachable.
- **Nothing about the game itself.**

## 8. Where the detail lives

- `src/game/save/SaveManager.ts`, `SaveManager.test.ts` - the loader, its migrations, every accepted version.
- `AGENTS.md` - "SaveManager accepts seven save versions", two tabs share one save.
- `docs/agents/raid-and-stash.md` - the raid written down for a reload.
- `../softlock-picker-playtest/SKILL.md` - the half of this that plays by the rules.
- `../playtest-personas/candidates.md`, entry 23 - the source.
