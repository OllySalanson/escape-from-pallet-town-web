# A new game's first look at THE RAID ARENA

**The feeling:** NEW GAME, and the first thing a new player sees is the whole
world they are about to drop into, the vale under its cloud at the bottom of
the pit, before the view comes down the steps to Oak waiting at the rail.

Before, NEW GAME went to black and the hall came back with Oak already talking
in the box. The first sight of the place the whole game is played from was a
cut to a view of the floor.

Now the hall opens looking straight down the pit from over its middle. It holds
there for a fifth of a second, then the view eases down over the steps and comes
to rest exactly where the hall's camera has always stood a new game. Oak speaks
only once it has come to rest.

- **A second at most** (`OPENING_MS`). NEW GAME to the first step is 2.7s
  of game time (1.7s before), with a reaction time before each press, inside
  the 3s asked for. At real speed on a production build with the tab in focus,
  it took 1.0s and 1.2s of wall time, at 40 and 17 frames a second.
- **Any key, OK on the touch pad, or a tap** puts the view at the rail at once,
  with Oak's first line starting. The press that skips is not also taken as the
  press that reads on, and a tap that skips is not taken as a click on a ball.
- **A new game only.** Every later visit to the hall is as it was, and so is
  the hall built again on YES, under the view the partner was chosen under.
  Reduced motion never sees it.
- **No new art.** It is the hall's own pit at its own size, zoom 1, whole
  pixels. The pit's rings and the vale under them slide apart for where the
  view is looking from, as they do for a player walking round the rail
  (`arenaHall.parallaxShift`), so the drop reads as depth rather than a scroll.
  The view starts seen from the hall's middle, where the rings stand round one
  another with nothing slid, and comes to the player.

It keeps faith with the cut of the Arena's trailer on 1 Dec: this is the first
view of the world, not a scene to sit through.

## The first look, after (1280x720 shown at half, every 33ms of game time)

![The first look: down the pit, then down the steps to Oak at the rail](after-first-look.gif)

## 1280x720: the first second after NEW GAME

Before on top, after below, at 0.23s, 0.53s, 0.68s, 0.83s and 1.13s after the
hall begins.

![1280x720, before over after](before-after-1280x720.png)

## Phone: the first second after NEW GAME

Before on top, after below, at 0.27s, 0.45s, 0.63s, 0.82s and 1.0s. On a
phone's tall screen the first frame shows the whole pit, like a porthole.

![Phone, before over after](before-after-phone.png)

## What changed

- `src/game/base/hallOpening.ts` (new): the first look as pure rules. When it
  plays (`opensWithAFirstLook`), how long it holds and how it eases
  (`openingShare`), and where the view and the pit's eye are at any moment
  (`openingFrame`), in whole pixels, ending exactly at the rest view.
- `src/game/scenes/BaseScene.ts`: `opening`, set on create for a new game, run
  ahead of walking in `update()` as the jump is, skipped by `anyKeyPressed()` or
  a tap. Oak's first words (`oakOpens`) wait for it to finish. The hall takes no
  pointer while it plays.
- `src/game/base/arenaView.ts`: `update` takes an optional `eye`, where the pit
  is seen from, for the rings, the floor and what is marked on it. The glow, the
  sounds and the crowd go on answering the player.
- `tools/playtest/firstRaid.mjs`: watches the first look, as a newcomer does,
  before its picture of the rail.

## How it was made

`?testmode=pixels` builds: before is `main` at 19d5c4499 (of what has merged
since, only #1609 touches a new game's hall, and its starter window shows only
once a ball is looked at), after is this branch. A copy of
`tools/playtest/firstRaid.mjs --shots` on a cleared save, at
`--window=1280x720` and `--phone=iphone`, pictures the hall every 150ms of game
time from the moment it is up. The copy's timing mode times NEW GAME to Oak's
line typed out and to the first step, both builds. Its skip modes press Space,
or click the canvas, a quarter of a second in.

The real-speed pass is a production build on the plain URL, a fresh origin,
NEW GAME pressed and the scenes polled every 30ms with
`Emulation.setFocusEmulationEnabled`. Without focus, Phaser holds each frame to
16.7ms, as it does for any tab out of focus, and the second then lasts 60 frames
however slow they are. On this shared machine the hall itself took 2.8 to 4.4s
to come up after NEW GAME, the same on `main`'s build, before the first look
begins. No page errors.
