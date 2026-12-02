# What every playtest persona shares

Every persona skill under `.claude/skills/*-playtest/` points here for the parts that do not change from one way of testing to the next: the rule about the people they are modelled on, the hands, the pictures, and the machine. Read this once before a persona's first session.

## A method, not a costume

Each persona is modelled on somebody's **published** way of working: their books, talks, articles or videos. It copies how they test. It never:

- writes in their voice, signs as them, or role-plays them;
- says they tested, saw, approved or would think anything about this game;
- quotes more than a short line, and every line it quotes names where it came from.

Write findings in your own plain voice. A skill names the method (the tourist, the exploit hunter), not the person. Somebody who has died is not modelled at all: a check they made famous may be kept with no name on it.

## The hands

The AI player is the only way a persona touches the game (`tools/playtest/ai-player/README.md`, `PLAYTEST.md` beside it):

```bash
A=tools/playtest/ai-player/act
$A start --persona=<id> --rebuild   # one niced test-mode build, the watched browser, paused between actions
$A look                             # the screen in a few lines; --json for everything
$A walk way | walk 26 35 | walk THE BENCH | talk | next | choose YES | fight strongest | press KeyB | wait 5
$A goal "what I am trying now"      # say it before trying it
$A shot <name>                      # a picture, named
$A note bug|confusing "..."         # a finding, with its picture taken for you
$A stop                             # always: closes the tab, the server and the browser
```

- The game moves only when a command steps it, so thinking costs nothing.
- **To reload at this exact moment:** `$A stop`, then `$A start --resume=<run-id>`. **To come back to a state later:** copy the run's `storage.json` and start with `--storage=<file>`.
- **To get somewhere slow:** `tools/playtest/README.md`, "Any map, any ending" (`--insertion=`, `--beaten=`, `--level=`), or a save seeded with `--save=<file>`. Say in the finding which parts were seeded.
- `EPTW_WINDOW=1280x800` plays in a laptop's window; the default is the 400x256 logic window.
- **Colour and looks need a pixels build.** `act`'s own build is the cheap logic mode, whose Canvas renderer draws no tints: water shows as grass, and a fainted chip's grey may not show at all. A persona that judges colour, contrast or looks makes a build that keeps them, once, and plays it:

  ```bash
  VITE_EPTW_TEST_MODE=pixels nice -n 19 npx vite build --outDir <dir>/escape-from-pallet-town-web --emptyOutDir
  EPTW_AI_BUILD=<dir> EPTW_WINDOW=1280x800 $A start --persona=<id>
  ```

  A pixels page costs more memory than a logic one (`tools/playtest/README.md`, "Memory: photograph a build"): one browser, closed as soon as the pictures are taken.
- `PROGRESS`, `ADVICE` and `SINCE LAST ACTION` are the playtest's lines, not the game's. Never rest a finding on them.

## Pictures

A finding without a picture is a rumour.

- Take one **before** (the ordinary state), one **at** the moment (the thing itself, on screen), and one **after** if anything changed. `$A note` takes one for you; `$A shot <name>` names one.
- **Believe the picture, not the driver's text.** The driver's `HINT` line has reported a hint the screen was not showing. Before writing anything about a hint, a chip, a key named on screen or a colour, take a picture and read it there.
- Keep the storage file of any state somebody would want to stand in again: stop at the moment, copy the run's `storage.json` beside the finding, then resume.

## How a finding is written

Each skill gives its own heading and fields. Every finding also says:

- **Where:** the map or room and the tile, from `$A look`.
- **Main at:** the commit the build was made from (`git rev-parse --short HEAD`).
- **Seeded:** what, if anything, was not reached by play.
- **Pictures:** the `shots/` file names, in order.

A session ends with a short report in the run's folder (`runs/<run-id>/report.md`): what was tried, what was found, and what held. A night of nothing found is a result, and says so.

## The machine

This PC is shared with other workers and has crashed when it was crowded.

- One browser, the watched one from `act start`, closed with `$A stop` when done. `ps` after it to see it went.
- Never leave a game running live while thinking; the driver pauses it for you.
- No second tab or second browser unless the skill's method needs one (the griefer's two players, two tabs racing), and then for as short a time as it takes.
- Test runners capped at two workers (`--maxWorkers=2`), everything niced.

## Picking a persona

`README.md` beside this file lists every persona with what it finds best, and which to send for which kind of change.
