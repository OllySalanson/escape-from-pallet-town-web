# The AI playtester

An AI plays the real game, start to finish, as a veteran or as a newcomer, and
writes down the bugs, the confusing moments and the lines that sound
machine-written. Or it plays as one of the testing personas written as skills
(`.claude/skills/playtest-personas/README.md` lists them, with what each finds
best), hunting by that persona's method rather than for the finish line. A dashboard shows what each one is doing.

| file | what it is |
|---|---|
| `act.mjs` (`act`) | the AI's hands: one short command per action |
| `game.mjs` | the actions themselves, over test mode's `describe()` |
| `render.mjs` | the screen as a few short lines |
| `runs.mjs` | the run folders: status, findings, the stuck rule |
| `PLAYTEST.md` | the prompt an AI session plays with: personas, finish line, findings |
| `overnight.mjs` | AI sessions one after another until a deadline |
| `../dashboard.html`, `../dashboard.mjs` | the page that shows it all |

## One run, by hand

```bash
tools/playtest/ai-player/act start --persona=newcomer   # or veteran, softlock-picker...; builds the game once
tools/playtest/ai-player/act look
tools/playtest/ai-player/act choose NEW GAME
...
tools/playtest/ai-player/act stop                       # closes the tab, the browser and the server
```

`start` makes a test-mode build in `.build/` (once; `--rebuild` makes it again),
serves it, opens it in the machine's watched headless browser
(its helper script's path is the one line of `~/.config/pallet-town/browser-helper`, or `EPTW_AI_BROWSER_HELPER`; named `eptw-ai-player-` and a short hash of the repository's path, so two worktrees never share one - `EPTW_AI_BROWSER_NAME` overrides it; `--port=N` uses a CDP browser you
started instead) and pauses it. The game only moves when a command steps it.
`start --resume=<run-id>` carries a run on in a new browser from the save its
folder holds, and `start --save=<file>` starts from a save of your own (a
seeded state, or one copied out of another run). `start --storage=<file>` starts from a whole page's storage instead (a save and the raid written down beside it, as `graveyardRaid.mjs` writes), so CONTINUE takes a raid up mid-raid; every action copies the run's storage out to `storage.json` beside `save.json`, and `--resume` takes that up first, so a lost tab keeps its raid. `EPTW_WINDOW=1200x768` plays it in a laptop's window rather than the 400x256 logic window (with `EPTW_DPR=1.25` on a screen of that pixel ratio, a laptop at Windows' 125%, held from the page's load), and `EPTW_DEVICE=portrait` (or any of `phone.mjs`'s `DEVICES`) plays it on a phone - that phone's viewport, pixel ratio and touch, the game on its touch pad - where `act tap <x> <y> [frames]` is a finger at a CSS pixel, because a key press takes the page out of touch play; and `EPTW_AI_BUILD=<dir>` plays a build made elsewhere (a branch's, served from `<dir>/escape-from-pallet-town-web/`). `--harbour=local` keeps the
shared harbour and friend rooms on in that one browser, as a real player has them. One game is open at a time: a `start` stops the run that was
current first (copying its save out, as `stop` does) and closes this run's own
old tab, so a night of starts never leaves tabs and servers running behind it.

## An AI session

```bash
claude -p "$(cat tools/playtest/ai-player/PLAYTEST.md)" --permission-mode dontAsk \
  --allowedTools 'Bash(tools/playtest/ai-player/act:*)' Read Edit
```

after a `start`. Or all night, alternating personas, one browser at a time,
waiting whenever the machine is short of memory or busy:

```bash
node tools/playtest/ai-player/overnight.mjs --until=10:00 --session-minutes=60
node tools/playtest/ai-player/overnight.mjs --persona=softlock-picker,veteran   # the personas to send, in turn
```

Each run carries on across sessions until it is finished: its save and its
`memory.md` stay in its folder.

## What a run writes

`runs/<run-id>/` (or `$EPTW_AI_RUNS/<run-id>/`):

- `status.json` - persona, started, last action and when, current goal, the
  finish-line milestones, raids, wipes, extractions, raid clock, stuck count,
  findings by kind
- `findings.jsonl` - one finding a line: kind (`bug`, `confusing`, `ai-feel`),
  what, where, the goal, and its screenshot under `shots/`
- `actions.jsonl` - every action, how long it took and what it changed
- `memory.md` - the AI's own notes, for the next session
- `save.json` - the game's save after the last action
- `storage.json` - every key of the game's storage after the last action, the save and the raid written down beside it, which `--resume` takes up

## The dashboard

```bash
node tools/playtest/dashboard.mjs          # http://127.0.0.1:4719/
```

It reads the run folders and the machine's memory and processor every 30
seconds. Several runners playing side by side, each with its own runs folder,
go on one page by naming each folder:

```bash
node tools/playtest/dashboard.mjs --runs=/data/night-2/runs --runs=/data/night-3/runs
```

Each runner gets its own row (its shift, sessions, runs, findings by kind and
each persona's run), the findings columns hold every runner's, and the release
blockers card counts the bugs whose words say the game stopped, crashed, froze,
lost something or left no way on - a list to read first, not a verdict.
