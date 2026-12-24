# Driving the real game in a headless browser

One browser per verification session, on a port nobody else can be on, running
the game in test mode, closed when the checks are done. `browser.mjs` is that
recipe with no dependencies; `raid.mjs` is a whole raid played through it.

```bash
export EPTW_CHROME_LIBS="$(tools/playtest/ensure-libs.sh "$SCRATCH/chrome-libs")"
npm run dev -- --port "$FREE_PORT" --strictPort &      # stop it when the session ends
node tools/playtest/raid.mjs "http://localhost:$FREE_PORT/" --stepped
```

**No `nice` to type: low priority is built in.** `launchBrowser()` lowers the
driver to niceness 15 before it spawns Chromium, so the browser and every
renderer it forks are born polite, and `vite.config.ts` and `vitest.config.ts`
do the same for the dev server, a build and the test suite with its workers
(`tools/lowPriority.mjs`, every thread, never raised). Asking each brief to say
`nice -n 15` was measured not to work - on 2026-09-20 several browsers and test
runs were at nice 0, lagging a game on Olly's desktop. It is politeness,
not a limit: nothing caps how many run at once. To check one, `ps -L -o ni,comm
-g <pid>` on the browser's process group reads 15 on every line. A new tool
that spawns a browser goes through `launchBrowser()`; one that spawns anything
else heavy calls `lowerOwnPriority()` first.

Every page a driver opens has the game's Supabase project blocked
(`PROJECT_URLS`, `openPage`'s `project: true` to lift it): a playtest is never a
player, and one that sat at the console signed somebody up in production.

`attachBrowser(port)` drives a browser something else started and will stop
(this machine's own watched headless browser, say) instead of launching one;
`fishing.mjs --port=N` takes it that way.

`launchBrowser()` passes `--remote-debugging-port=0`, so the OS picks the CDP
port and two workers cannot share one - a fixed port is how a driver once
attached to another worker's tab. `browser.close()` kills the whole process
group; call it in a `finally`.

`veteranLoop.mjs` plays raid after raid on one new save by a policy (the loop that
pays least now, going after the stake, or pottering until somebody comes) and prints what
each paid and ran into; `tools/raids/veteranLoop.mts` is the same question asked of
the generator over many seeds with no browser.

## Test mode

| URL | renderer | loop | for |
|---|---|---|---|
| (plain) | WebGL | display, 60fps | the one real-speed check before reporting done |
| `?testmode=1` | Canvas | timer, 10fps | every logic check |
| `?testmode=pixels` | WebGL | timer, 10fps | a screenshot that will be judged by eye |

Canvas is the cheap one because a headless browser here has no GPU and runs
WebGL in software. Phaser's Canvas renderer draws no tints of its own, and this
game's water and its nights are tints; `src/game/display/canvasTints.ts` draws
them there, for a player whose browser has no WebGL. It still has no shaders, so
a screenshot to be judged is a WebGL one. The rules of the game are identical in
all three - see the numbers below.

**A browser shown on a screen can lose WebGL without a word.** `--headless=new`
with `--disable-gpu` draws WebGL in software; take the first away and keep the
second, to film a display, and there is none, so the game falls back to Canvas.
`--enable-unsafe-swiftshader` beside them gives it back (22 Dec 2026: a film of a
night in MILLBROOK had every tree top in daylight). `--disable-3d-apis` is the
other way about: a player with no WebGL, on purpose. `feel/moments/nightTops.mjs`
and `everyTop.mjs` hold the two to the same colours.

The plain pass is a player's game, live harbour and all, where a test-mode page
is on none unless it asks (`?harbour=local`). So only a plain page asks YOUR
NAME? on CONTINUE when the save has no name (`TitleScene.startGame`): answer
LATER with Escape, or the pass stands on the title. A driven page still reaches
nothing of the game's Supabase project (`openPage`'s `project`).

A **build** takes its mode from `VITE_EPTW_TEST_MODE` and never from the URL
(`dev/testMode.ts`): one built with `=1` is Canvas at every URL,
`?testmode=pixels` included, so a build to photograph is
`VITE_EPTW_TEST_MODE=pixels`. `game.renderer.type` says which it got: 1 is
Canvas, 2 is WebGL.

In either test mode `window.__escapeFromPalletTownGame__` gains:

- `pauseLoop()` - stop the loop; every scene keeps its state.
- `stepFrames(n, frameMs = 100)` - run `n` frames synchronously on a paused loop.
  Game time moves only by what is stepped, so a check is deterministic and runs
  as fast as the machine can step it rather than in real time.
- `resumeLoop()` - hand the loop back to the clock; the pause is not charged.
- `loopPaused`.
- `describe()` - the screen as plain JSON (`src/game/dev/testDescribe.ts`): the
  running scenes, what each says about itself (`describeForTest()` on the world,
  the harbour, the battle, the title and the raid result - where the player
  stands, what is on screen near them, what the box says or asks, the clock,
  the arrow, the team and the pack), every scene's feedback details, the visible
  canvas text, the DOM menu with its controls, `busy` (a cutscene, a fight
  queued, a warp: nothing to press yet) and how far the save is towards a
  finished run (`dev/runProgress.ts`). Read this rather than a scene's private
  fields: a rename breaks a driver that reads them, and the compiler names every
  `describeForTest` it must reach.
- `eventLog(since)` - what happened since event number `since`: moved, talked,
  chose, battle start and end, extracted, wiped, milestone and page errors,
  written by a watcher on every frame (`dev/testEvents.ts`), so a line said and
  dismissed inside one `stepFrames` call is still there. A question's `chose`
  is the answer it was confirmed with (`ChoicePrompt`'s `lastPromptAnswer`),
  never the cursor last seen, which a tap skips past; one closed with nothing
  confirmed, as BACK closes it, is `chose` with no label and `unanswered`.
- `pressMenu(label)` - presses the topmost DOM menu's control with that label.

`ai-player/` is an AI playtester built on these: one short command per action
(look, walk, talk, choose, fight...), run tracking, the two personas' prompt and
an overnight runner, with `dashboard.html` beside this to watch it - see
`ai-player/README.md`.

A key event sent before `stepFrames` is processed by the first frame stepped. A
press that is down and up again inside one frame still counts, for every key the
game polls (`src/game/input/KeyPresses.ts`); it used not to, at any frame rate -
movement read `isDown`, and Phaser clears `JustDown` on key up. `raid.mjs --taps`
plays the whole raid on such presses.

Outside test mode a page playing a raid or a bout asks the browser's "Leave site?"
before it is reloaded, navigated or closed (`game/run/leaveGuard.ts`): a driver
that does any of those to a plain build mid-raid gets `Page.javascriptDialogOpening`
and must answer it with `Page.handleJavaScriptDialog`, or the reload never happens.
Test mode, the URL flag or a build made with `VITE_EPTW_TEST_MODE`, never asks.

Enter works a focused DOM control, so a driver can play the lobby's screens the
way a player does rather than calling `.click()`: `keyDescription` gives Enter a
`text`, which is what makes Chromium run a key's default action.

`keeperClip.mjs <cdp port> <test-mode build url> <save.json> <room id> <out dir> [--twice]` records a keeper spoken to from their room's mat to the menu or question they open, read at a fixed pace, as `clip.webm`, `clip.gif` and `talk.json` (every box, the presses, the game time to act); `--twice` speaks again after backing out, for the visit a player has every session (`docs/screens/keepers-one-box/`).

`encodeClip.mjs <out> <visit dir>...` lays such visits end to end as one looping `<out>.webm` and a poster (`docs/screens/bill-small-counter/`). `shopMoneyBuy.mjs <cdp port> <test-mode build url> <save.json> <out dir> [--window=800x600]` makes one buy at THE HARBOUR BOUTIQUE and photographs the MONEY box rolling down a few frames at a time, logging its words and width at each (`docs/screens/bill-money-box/`).

`firstRaid.mjs <test-mode build url> <dir> [--shots] [--catch [--greedy] [--late]] [--home [--again]] [--full-pack] [--window=WxH [--dpr=1.25] | --phone=portrait|iphone|small|narrow|landscape|narrow-landscape|ipad|ipad-landscape [--dpr=1] [--touch]] [--film | --live]`
plays a brand new save from the title until the first raid is the player's, as
somebody who does not read, and prints every barrier in order with its presses and
seconds. `--touch` on a phone makes every press a real touch on the pad's own button
for it, and names any press the pad had no button for. `--film` films it to be watched
and heard, `?films` on the address so the game's own films are in it: thirty pictures a
second in `<dir>/reel`, every box read before it is pressed on, and what the game asked
of the sound in `<dir>/soundtrack.json`, which `tools/music/soundtrack.mjs` plays again. `--catch` plays the first mission on - the Pidgey, and the ride that comes for it -
and `--home` on again through the pit's replay and the PIDGEY going out to find JOY,
until the player is their own again. `--again` goes on to the second raid as the same newcomer: back through
the Raid Arena's door, up to the fence, SPACE on whatever asks and ENTER on the rim
card, as its keys line says, until the second raid is the player's - the one run
from the title to the second jump. The flags after this one are for a raid out for a
thing, which a new save's first was until 22 Dec 2026 and its second is now. `--full-pack` fills the pack with Potions
before the walk to the mission's thing, to meet it the way a newcomer who took
everything does (`docs/screens/room-for-the-errand/`). `--greedy` goes for the raid's
stake once the bag is in the pack and the ride called - a new save's first raid lays
it a few steps past the bag, the wrong way from the ride (`layStakePastTheThing`) -
and says whether a hunter is after the player when the money is taken
(`docs/screens/greed-past-the-bag/`). `--late` never gets to the bag: once the catch is read it runs the
raid's clock on to a minute left, so Oak calls the ride in without the thing and says to follow the
compass, pictured with the compass on the ride (`docs/screens/first-catch-joy-calls/`). `--seed=7` deals the first raid that seed,
to play one raid before and after a change (`docs/screens/stake-off-the-way-in/`).
The raid's stake, which every first raid lays, is named as the raid opens. `--phone` plays it on a phone's screen, tapped
before each picture so the touch pad is drawn; `--dpr=1` draws the same layout at a
seventh of the pixels, which is what a loaded machine can afford. With `--window`,
`--dpr` is the screen's pixel ratio held for the whole run: `--window=1536x730 --dpr=1.25`
is a 1920x1080 laptop at Windows' 125%, and `--window=1093x490 --dpr=1.25` a 1366x768 one
(`docs/screens/laptop-125/`).
`--live` plays the same walk on a plain build (`npx vite build --base=/`, served by
`vite preview`) at real speed, nothing paused or stepped, so its seconds are roughly
the wall clock's: the one real-speed pass of the first hour. A plain build has a
names service, so the first time the key turns in THE BOLTHOLE's door asks YOUR NAME?,
which test mode never does; `--home` pictures it and answers LATER, which sends nothing. A plain build is the
live project, wherever it is served (`harbourMode` is `live` for any production
build): its harbour channel and names service are the ones players use. A nameless
save only watches the harbour, sending no place and no steps (`HarbourLink.join`),
so nobody sees the run; never give it a name, which would stand the driven player
in everybody's harbour and claim the name for good.

`hallBuild.mjs <production build url> <dir> [--runs=5] [--title-ms=3000] [--profile] [--clip] [--window=WxH]`
times NEW GAME to THE RAID ARENA on a production build (`npx vite build`, served as it
is published), never test mode, at real speed: a fresh save in a fresh tab each run,
`--title-ms` on the title, then Enter, timing the title gone, the hall's scene running
and the hall built on the page's own clock. It records the screen with
`Page.startScreencast`, which sends a frame only when something has changed, and prints
the longest the screen stood still from the press until a second after the hall is up
(the cloud the title passes through, `src/game/ui/cloudPass.ts`, is what keeps it
moving). `--clip` keeps the first run's frames as PNGs named by their milliseconds from
the press, and a `clip.webm` that holds each as long as the screen did; `--profile`
takes a CPU profile of the hand-over, readable on a build made with `--minify false`
(`docs/screens/hall-through-cloud/`).

`race.mjs <url> [--line=road|dry|wade|cut] [--ask-from=west|east|south] [--slow=ms] [--stone=N] [--shot=dir]`
races LINNET from Mill Square to THE LAST HOUSE (`src/game/world/races.ts`) on a save
past its first raid: walks to her, asks, says YES, sits the countdown and runs the
line asked for on 60fps stepped frames, holding the keys a player holds and turning
a beat before each corner. `road` is a first-timer following her, `dry` the reeds'
dry way, `wade` the fewest steps through the grass, and `cut` with
`--opened=greystone-vale/door-2` the woodcutter's ride; it prints the clock, who
crossed first, every line at the finish, the pack and the save's record.

`curePicker.mjs <test-mode build url> <out dir> [--device=desktop|portrait] [--before]` opens the raid PACK with a hurt lead, a poisoned second and a well third, and photographs who an Antidote and a Potion are for: it fails unless the poisoned one wears PSN where its level stood, is the one lit and opened on, and the ones the item would not help are dimmed (`docs/screens/cure-picker/`).

`pickUp.mjs <test-mode build url> <out dir> [--device=portrait|landscape|small]` is a phone from the first page, played by touch once the raid is deployed: a beaten trainer's bag searched by tapping its rows, stepped off and back on to, and a Great Ball the full pack refused lying with the Poké Ball dropped to make room for it, taken from the pile's own panel; it prints what the search, the box and the pack said at each picture (`docs/screens/pick-up/`).

`stackedFinds.mjs <test-mode build url> <out dir> [--device=desktop|portrait] [--port=N]` lays a beaten trainer's bag whose rare find is two Lockpicks, and two Repels with a Potion on one tile, and takes each pair's row with one number key (a tap on a phone): a thing is one row with how many, never the find and then a plain copy of it (`docs/screens/stacked-finds/`).

`timeUp.mjs <pixels test-mode build url> <out dir> <name> [--phone=portrait] [--level=N] [--last-moment] [--live] [--port=N]` plays a raid to the end of its clock from eight seconds left: the last minute's words by the clock, the ENRAGED fifteen seconds, any fight an enraged hunter brings (won for the picture: the foe at 1 HP and slowest, the player at full), and how the raid ends - the fade to black and the lost card as it ships, or on a build with the last stand on (`src/game/run/lastStand.ts`), the hunter brought to the player at 0:15 and wherever that fight ends. `--last-moment` skips to the grace's last third of a second so nobody catches the player first; `--live` plays a plain build on the wall clock (`docs/screens/time-up-fade/`).

`stairs.mjs <test-mode build url> <dir>` drops the explorer run in at The Strand, walks to the foot of Gull Strand's cliff steps from each of its two tiles and presses UP until the player stands over their head (`src/game/world/stairs.test.ts` asks every flight a map file plants; `docs/screens/stairs-blocked/`).

`searchUnderBox.mjs <test-mode build url> <out dir> [--device=iphone|portrait|narrow|landscape|desktop]` opens a beaten trainer's bag's search on a phone and has a line said over it, as BLUE's arrival at mission 1's VILLAGE PUMP does: it fails if any of the panel is drawn past the box while the line is up, or if it is not back in its own seat once the line is read (`docs/screens/search-under-box/`).

`promptCapTouch.mjs <test-mode build url> <out dir> [--device=iphone|portrait|narrow|landscape]` puts a line up in a raid played by keys, then touches the empty bar over the stage, as a tablet with a docked keyboard does: it fails unless the prompt is then the pad's OK with no cap, and SPACE in a cap again once a key is pressed (`docs/screens/prompt-cap-touch/`).

`contentSecurity.mjs <cdp port> <build url> <dir> [phone]` plays a build served by `pagesLikeServer.mjs` from the title into the yard and the FEEDBACK panel under the page's content safety rule (`tools/contentSecurity/policy.ts`), fails on any violation, and checks the rule refuses markup with a script on it; `botCheck.mjs --port=N --phone` does the same for the map sender and the bot check against the dev server (`docs/screens/content-security/`).

`stalePage.mjs <build dir> [--shot=dir] [--before]` serves a build under the Pages folder and plays a page from before a publish, whose bundles are gone: it must reload once into the current page, and a page whose files never come must reload once, stop and say so with TRY AGAIN, never loop (index.html's boot guard, `src/bootGuard.test.ts`; `docs/screens/stale-page/`).

`frameSurvey.mjs <build url> [--cpu=4] [--seconds=5] [--profile] [--only=title,harbour,raid,fight,switches] [--experiment=<js>]` measures how smoothly a plain build draws on the title, in the harbour standing and walking, in a raid standing and walking and in a wild fight: frames a second, the median and 95th-percentile frame, the game's own update and render time a frame (the steadier number on a loaded machine), long tasks and the heap; `--cpu=4` is a mid-range phone, `--profile` says where the time went, and `--experiment` runs an expression in the raid first, to read a count or take a cause away. It found the partner's one question a frame costing 16ms on Greystone Vale (`figureAtTile.test.ts`). `--only=switches` times each change of screen in a raid instead - the pack, the team, THE MAP and the wireless opened and shut, and into a fight and back out of it - where the longest frame is the stutter a player sees; it found the world rebuilt after a fight making every tile of the map in one frame (`chunkStream.test.ts`).

`heapCycles.mjs <build url> [--rounds=10] [--cycle=fight|raid]` says whether a long session grows: the same wild fight run from, or the same raid out and home and jumped again, round after round, with the heap, the DOM's nodes and its listeners read after a forced collection each time. A line that settles is fine; one that climbs a fixed step a round is something left behind, and its `HEAP_*` switches say what. It found every menu screen ever shown kept alive by a DESTROY handler on its scene, which Phaser never destroys: 270 nodes and 30 listeners a raid, for good (`overlayKeyboard.test.ts`).

`battleGap.mjs <build url> [--fights=N] [--latency=ms] [--team=..] [--wild-shiny] [--shot=file.png] [--port=N]`
times the black between a wild encounter and the battle's first frame, from the
encounter to `create` and to the frame after it, with the long tasks between, on
any build including the live one; a fight that waits on no download draws in
about 0.2s (`docs/screens/shiny-black-screen/`).

`ballChoice.mjs <test-mode build url> <dir> [--port=N]` plays Olly's ball on a
wild Chansey with real keys: one Poke Ball and two Great Balls, the Poke Ball
thrown from the list, and BALL again must open the list on the Great Balls rather
than throw one; then two Enter presses 120ms apart and a double click on BALL must
open the list and throw nothing (`docs/screens/ball-choice/`).

`graveyardBattle.mjs <test-mode build url> <dir> [--port=N]` plays Olly's fight
with the churchyard's Gastly, a paralysed lead and a CHERI BERRY packed: each swap
must bring the menu back on FIGHT, not POKéMON (`docs/screens/graveyard-battle/`).

`fightSky.mjs <pixels build url> <dir> [--window=WxH | --phone=portrait|small] [--foes=a,b] [--double] [--film] [--live]` photographs the valley and then a fight there under the same sky; `TZ=` names the hour (`docs/screens/fight-sky/`).

`battleField.mjs <test-mode build dir> <dir> [--port=N] [--windows=WxH,..] [--lead=species] [--foe=species] [--before]` serves a build, starts a wild fight at 800x600, 1213x869, 1280x800 and 1920x1080 and photographs the commands; it fails a player's back picture whose straight cut does not end on the panel's top edge (above it, it reads as sunk into its platform; more than 2.5 game pixels under it, as sunk into the panel), or a panel whose frame (`battlePanelFrame`) is not a few game pixels in from the canvas's left, right and foot with its paper filling it and the field round it (`docs/screens/battle-field/`, `docs/screens/battle-sprite-placement/`, `docs/screens/battle-panel-frame/`).

`fightButtons.mjs <test-mode pixels build url> <dir> [--size=375x667@2] [--before]` measures every button of a wild fight on an upright phone - the commands, the moves, the balls - in CSS pixels as a finger finds them, presses a move and a ball near the foot of their buttons with real touches, opens the party over the fight and shuts it, and wants every button 40 pixels tall, the d-pad and OK where they stood in the raid, the picture in its place in every frame as the fight opens and shuts, and the raid its own size again after (`docs/screens/fight-buttons/`).

`missingSprite.mjs <test-mode build dir> <dir> [--drop=front/90] [--before]` serves a build with a battle picture refused from boot until a fight is under way, has LORELEI's hunter catch a new save, photographs the fight and fails any Pokémon on the field drawn from Phaser's missing-texture square or still unseen once the picture could be fetched (`docs/screens/battle-missing-sprite/`).

`leanPack.mjs <test-mode build dir> <dir> [--before]` starts a new game with one Poké Ball and one Potion in the chest, jumps in with the rack as it was packed for the player, then gives the chest six of each and opens the rack again: it fails unless the default packs three Poké Balls and more than one Potion again, because the door used to save the lean default as the player's own choice (bug hunt of 12 Dec 2026, F1; `docs/screens/lean-pack/`). `--save=<file>` plays a real save instead (a save's JSON, or a page's storage holding one): CONTINUE, the rack, over the rim and home to the same chest, failing unless both racks pack the default's Poké Balls - a save written before that fix had remembered its lean pack whole (old-saves bug hunt of 15 Dec 2026, F1; `docs/screens/lean-pack-old-saves/`). `--port=<CDP port>` drives a browser already running.

`packStays.mjs <test-mode pixels build url> <dir> [--device=small|iphone|narrow] [--before]` packs a GREAT BALL and a SUPER POTION by finger on a phone, and reads the pack before and after every way it is put down and picked up: BAG shut and opened, the page opened again, a bigger pack put on, and the jump. It fails if anything has gone (`docs/screens/pack-stays/`).

`rackPicture.mjs <test-mode build dir> <dir> [--drop=poke-ball] [--before]` serves a build with a menu icon refused from boot until BAG is open at THE RAID ARENA's rack, plays a save whose last raid's pack held one Poke Ball onto the rack, and fails if the ball's square is still empty a few seconds after its picture could be fetched, with nothing pressed; then it takes the ball out and puts it back, Olly's own way out (`docs/screens/rack-picture/`).

`battleLines.mjs <test-mode build url> <dir> [--port=N]` prints and photographs
every line of a wild Gastly fight against a Charmander on 7 HP, through one SCRATCH,
so two builds' fights can be laid side by side (`docs/screens/battle-lines/`);
`--hp=N`, `--move=NAME` and `--items` start it on other HP, use another move, and
photograph the ITEM list first (`docs/screens/firered-lines/`); `--status=burn`
and `--party` put the Charmander in a status and photograph the POKéMON list
(`docs/screens/firered-words/`). `--moves` opens FIGHT on the move asked for and photographs it
(`docs/screens/firered-move-text/`). `--full-pack` fills the pack and throws a ball, photographing the
refusal and the panel it opens (`docs/screens/no-room-line/`).

`dawnRaidClock.mjs <pixels test-mode build url> <out-dir> <name> [--phone=portrait]` sets the
page's clock to 6:58:30 before the game loads (a `Date` shifted by an init script, which
`__moveClock(ms)` moves on), deploys a new save and photographs the raid clock chip either side of
7 am: a raid that left at dawn says DAWN all the way (`docs/screens/dawn-raid-clock/`).

`firstHunterSeen.mjs <pixels test-mode build url> <out-dir> <name> [--phone=portrait] [--at=x,y]`
deploys a new save at midday, finds the first tile of Millbrook's orchard from which the hunter
would come in sight with a figure in front of him (or takes `--at`), sends him in sight from there as
the lift does, and photographs him arriving and 2.5 s on (`docs/screens/first-hunter-seen/`).

`graveyardRaid.mjs <test-mode build url> <storage.json> [--level=N] [--team=..] [--pack=..]`
puts the page's clock at eleven at night, deploys at Moor Top, walks the sheep track
through the fog to the Moor Chapel's churchyard and writes the page's whole storage
out - the save and the raid written down beside it - so the AI playtester can be
started there (`ai-player/act start --storage=<file>`, then CONTINUE): a critic
playing one place's battles starts in that place.

`raidCompass.mjs <test-mode build url> <out dir> [--port=N] [--only=first,job,nojob]`
plays the raid compass (`world/raidCompass.ts`): a new save's first raid points it
gold at the catch, a later raid with a job and the radio mast points it gold at the
job and has Oak weigh the hunter's team on his wireless (O, with the pack brought
out first, since a hunter is on the set only once one is on the map), the clock run
down to a minute turns it green to the way out with its spin photographed
frame by frame, and a raid with the job turned down at the rim still points
somewhere and is told where the hunter is without the mast (`docs/screens/raid-compass/`).

`worldAnswers.mjs <pixels test-mode build url> <out dir> [--only=minute,short,getaway,guard,berry,crate,lock,door,gate,ride] [--phone] [--before] [--still] [--port=N]`
films what a raid does back in place of a box of words (`src/game/ui/reactions.ts`) a frame at a time:
the clock striking its last minute, the price of a getaway falling off it, a guard stamping, a berry
picked, a crate opened, and a lock with and without what opens it. Each is
written as stills and a looping `*-clip.png`, and it fails one that puts a box up or runs on
(`docs/screens/world-answers/`). `--still` is reduced motion.

`needleSwing.mjs <test-mode build url> <out dir> [--port=N] [--phone=iphone] [--route=D2,R4,D1]` walks a new save's first raid leg by leg (a heading and a count of tiles) and photographs every frame of the compass's needle swinging when the way turns by two points or more (`needleSwing` in `world/raidCompass.ts`): it fails a needle that jumps rather than passing the points between (`docs/screens/raid-instrument/`).

`jobNames.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH] [--phone=portrait|landscape|small] [--before] [--live] [deploy options]`
lands a raid with a job and reads every place the job is named: Oak's words as
the raid lands, the caption and picture of its first place (L held), and his
wireless tuned to it. It fails a word nobody was taught (survey, stake,
dispatch, outpost, cache, sealed), a job that is not THE CASE, THREE POSTS, a
RUN or BEHIND THE GATE, and a way home said as a gate's name. `--banked=N`
picks the job (the board deals on that count) and `--told=stakes` is a save Oak
has told what his signposts are, without which THREE POSTS is never dealt;
`--before` photographs an older build and judges nothing
(`docs/screens/job-names/`).

`corkBoard.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH] [--phone=portrait|landscape|small] [--rail] [--before] [--live] [--raids=N --banked=N --told=stakes --errands=id,.. --heard=id,.. --stash=itemId[:n],..]`
walks up to Oak's cork board in his lab (or, with `--rail`, to Oak at THE RAID
ARENA's rail on a save whose lab is still under the cloud) and looks at it:
`wall.png` from the floor, `said.png` if Oak says anything first, `board.png`
and one picture a slip as the cursor crosses them, and `said.json`. It fails a
board read out in the dialogue box, a slip with no map painted, a slip, a name
or Oak's box cut off or off the grid of game pixels, a job's line of more than
two rows, a box that changes height as the cursor moves, a slip the arrows
never reach, a slip cut through by the top of the cork or by its foot, a cork
that rests anywhere but on a row, and a harbour that does not answer the next
press once the board is put away. On the grid means within half a device pixel
of it: a phone's game pixel is a fraction of a CSS pixel. `--before` reads a board that is still read out and counts its
boxes (`docs/screens/cork-board/`).

`oakWireless.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH] [--phone=portrait|landscape|small] [--at=3,40] [--stand=x,y] [--ride-called] [--hunter=N] [--face=ride,glitter,guard,gate,box] [--live] [deploy options]`
plays Oak's wireless (`ui/OakWireless.ts`, O in a raid): at each `--at` second of
the raid it brings the set up, tunes to every key with the arrows and photographs
each, and fails unless the arrows reach every key and wrap round, the raid clock
stood still while it was up, a click on a key and on a pin tunes to it, a click off
the set puts it away, it comes back up on what was asked last and O puts it away.
Everything Oak said is written to `said.json`. `--stand=x,y` stands the player on that
tile first and `--ride-called` opens the guided mission's ride as finding its thing does,
so the way home is that ride: `--stand=74,141 --ride-called` on a new save's first raid is
where the walk to WESTWARD ROAD's bike sets off south with the bike south-west
(`docs/screens/raid-guidance/`). After each call it sends the compass
under the clock after a thing (`--follow=home,job,favour:oaks-parcel`; the way home
unless told): it tunes the set to it and puts the set away, and fails unless the
compass is then after that thing (`describe().raid.way.thing` and `.asked`), green
to a way home, with its picture beside the dial, still after it once the set is
looked at again and put away untouched, and back on the raid's own errand once the
set is left on YOU; on a new save's first raid it fails a compass that left
the catch. With `--hunter=N` it brings the hunters out, the nearest after the player N steps' walk off, and checks that Oak rings
(`objectives/oakRings.ts`): his face is up over the raid (`ui/oakCall.ts`), his key
beside the game - the bar's on a desktop, the tray's on a phone - is lit, no box
came up, it has stopped shaking and is still lit two seconds on, O has him say his
line while the player walks and the clock runs and the light goes, O puts the line
away, and the next O opens the set on the hunter. `--ring-only` stops there.
`--face=ride,glitter,guard,gate,box` stands the player in front of each of those in
turn, back turned and then facing it, and fails unless the set opens on the thing
faced with Oak's line about it (`--level=30` for the glitter, which is laid only
for a team that can meet what is in it; run it without `--hunter`, whose chase
would interrupt). `--live` is the same on a plain URL at real speed
(`docs/screens/oak-wireless/`, `docs/screens/oak-compass/`, `docs/screens/oak-rings/`).

`standRaid.mjs <test-mode build url> <storage.json> [--insertion=<id>] [--to=x,y] [--hour=H] [--level=N] [--team=..] [--pack=..]`
is the same for any square of the vale: it deploys at the landing asked for
(`greystone-vale` is Mill Square, the front door; `greystone-vale-the-quarry` and
the rest are named after their drop-ins), at the hour asked for, walks to the tile
asked for and writes the storage out, so a critic's tour of one square starts in it.
Unset `XDG_RUNTIME_DIR` and point `EPTW_CHROME_LIBS` at `ensure-libs.sh`'s libraries.

`orchardistBea.mjs <test-mode build url> <shot.png> [laptop|portrait|...]` walks a new save from Mill Square to ORCHARDIST BEA in Millbrook's orchard at noon and photographs her line, with the berry picker in the same frame (`docs/screens/gardeners-agree/`).

`battleKeys.mjs <test-mode build url> <dir> [--port=N]` reads a wild fight's
opening lines with mouse clicks alone, rests the pointer on ITEM (lit, the cursor
still on FIGHT), moves with D and runs Right past the end of the row, which must
stop there (`docs/screens/battle-keys/`).

`pointerOnly.mjs <test-mode build url> <dir> [--window=WxH] [--port=N]` rests
the mouse on a Pokédex tile: the highlight must stay where it opened, the help bar
must answer the tile pointed at and the cursor's again once the pointer leaves,
and a click must still press (`docs/screens/pointer-only/`).

`touchAfterKeys.mjs <test-mode build url> [shot.png] [--port=N] [--no-keys]` taps
the touch pad's OK on the title in a phone-sized window with touch emulated, after
two real keyboard presses: NEW GAME must start, which the first OK after a keyboard
press used not to (`--no-keys` is the control).

`menuMotion.mjs <test-mode build url> <out dir> [--port=CDP port]` plays how a screen arrives and leaves (`src/game/ui/menuMotion.ts`): BAG, THE POKéDEX, FAVOURS and THE CHEST's tabs, failing unless every move is stepped and over in 260ms, a closed screen is out of the menu layer at once with nothing left behind, and reduced motion moves nothing; it records the move as animated pictures, slowed (`docs/screens/wood-floor/motion/`). `apng.mjs`'s `animatedPng(frames, frameMs)` holds each frame for a time of its own.

`pressDip.mjs <test-mode build url> <out dir> [--phone] [--fight] [--before] [--port=CDP port]` presses menu buttons by mouse, key and thumb and measures how each answers (`src/game/ui/pressDip.ts`): one game pixel down, one proud, at rest inside a fifth of a second, the dip carried across a redraw, a greyed button shaken instead. It records each press as an animated picture at the game's own speed (`docs/screens/press-dip/`).

`colourScore.mjs <picture.png | folder>... [--box=x0,y0,x1,y1]` reads pictures a driver already took and prints how colourful each is (mean saturation, 0 to 100), how much of it is plain white and how bright it is, inside the game's stage: the world scores 27 to 35, a menu that reads as part of the game 16 or more, and the white sheets were 13 or less (`docs/screens/wood-floor/`). `menusAudit.mjs <test-mode build url> <out dir> [--only=name,..] [--window=WxH] [--port=CDP port] [--fit]` is what takes a menu's picture the same way before and after. With `--fit` it also names anything on a screen that is not inside it - a card drawn past the body's edge, or one that is not a list and holds more than it shows - which is the check for a small window (`--window=800x600`; `docs/screens/small-window/`). `--phone=portrait|narrow|small|landscape` opens every screen as that phone (`phone.mjs`) and photographs it in touch play, the pad up; there a keys line is the pad's words, not keycaps, and SETTINGS is the corner's gear (a phone has no HELP tile).

`resultMoment.mjs <test-mode build dir> <out dir> [--window=WxH | --phone=<device>] [--clip] [--port=CDP port]` photographs the stage a raid that got out opens on for a haul, a catch, a job, an empty raid, a team of six, the first mission home past a disc and the stake's ₽75, mission 4 home with the partner carried out fainted (grey on the stage), and a raid the browser could not save, on a save one raid in so Oak's next job is on its card. It deploys into the vale and ends the raid there on a report of its own through the world's own hand-over, so the stage stands in the place the raid got out of, and it fails any part drawn off the stage, two things in the row under the line-up drawn over each other (as the last of it comes in and once it has), what was walked past not shown (each cell counted, and each one seen - inside the stage, at full opacity and on top at its middle), a stage with no place behind it or not in the menus' one pixel, a find that did not reach the chest and a lid left open; `--clip` records the haul playing, slowed for the camera and played back at the game's speed (`docs/screens/wood-floor/`, 'After a raid'; `docs/screens/result-stage/` is the stage before it). `--phone` plays it in a `phone.mjs` device with the pad up, ends the raid with the browser's address bar showing and slides it away once the result is up, and fails unless the place the raid got out of still covers the stage (`docs/screens/result-place-resize/`).

`phoneLoad.mjs <url> [--network=4g|slow4g|3g|none] [--warm] [--stall=0.005] [--hold=regex] [--runs=n] [--port=N] [--shots=dir] [--json=file]`
times a first load as an Android phone on a mobile network sees it - to the
boot's bar, to its end, to the title, and to the scenes past the title being
in (the game's later script part, `src/game/assets/laterScript.ts`) - and
counts requests and bytes;
`--stall` holds that share of the image requests for ever, as a connection
that died under the phone does, and `--hold=gameScenes-` holds the first
request for the later part. Chromium caches nothing from `pagesLikeServer.mjs`,
whose certificate it is told to ignore, so there the later part is downloaded
twice and counted twice; the live site's is not (`docs/screens/script-split/`). Run it against a build served by
`pagesLikeServer.mjs [dist] [--port=4443]`, which serves as GitHub Pages does
(HTTP/2, gzip, `max-age=600`, the subpath), or against the live site
(`docs/screens/phone-load/`).

`menuSprites.mjs <test-mode build dir> [--latency=80] [--cpu=4] [--stale] [--shot=dir]` serves a build as Pages does and times every picture of Bill's shelf (first and second open) and the raid's result from being put on screen to being drawn; `--stale` serves every file as past Pages' ten minutes (`docs/screens/menu-sprites/`).

`caughtPicture.mjs <test-mode build dir> [--plain] [--shiny] [--cold] [--slow=ms] [--stale] [--pressure] [--shot=dir]` serves a build as Pages does, catches a Pokémon in the vale the way a fight does and presses B at once, and fails if the catch's squares in the PACK are empty as it opens. `--cold --slow=6000` is a browser that no longer holds the catch's picture, which this Chromium never lets go of by itself; then its party icon must be standing in (`docs/screens/caught-picture/`).

`slowLoad.mjs <cdp port> <build url> <dir> [kbit/s] [latency ms]` opens the game
on a throttled line with the cache off and photographs the first load until the
title is up, for what a friend on poor wifi sees before the game can draw
(`docs/screens/slow-load/`).

`fightLength.mjs <test-mode build url> <dir> [--trainers=HIKER PELL,SCOUT TAM | --wild=meowth:3 | --hunter=blue] [--film] [--read=900] [--starter=] [--level=] [--health=0.65] [--partner=machop] [--foes=diglett:5] [--rounds=3 | --only=N] [--answers | --one-button] [--raids=2] [--device=laptop|phone|small]`
plays whole fights, a trainer's or a wild one's, as a newcomer does, best hit every turn and a POTION
when hurt, and prints each one's turns, taps and seconds and where the seconds
went: typing, reading, choosing or watching. The dice are seeded by the round, so
two builds play the same fight; `--shoot=<words>` and `--shoot-turn=N` photograph
it (`docs/screens/no-wasted-turns/`).

`walkJudder.mjs <url> [--scene=base|world] [--fps=N]` holds a direction on a
stepped loop and prints how far the player moved on each frame, failing if any
frame of the walk is off the steady rate: a judder loses no game time, so a
check on arrival times cannot see one.

`wornPacks.mjs <test-mode build url> <dir>` plays the pack on the player's back
(`src/game/look/wornPack.ts`): every pack in every facing on the classic figure and
a dressed one, a walk, empty-handed, a change at the rack, the dive, the raid and
the Bicycle, failing if the figure is ever drawn from the wrong sheet.

A driver that walks the overworld a tile a press searches once per walk, not once
per step: `route.mjs`'s `routeTo(world, goal)` reads what stands in the way once
(the collision grid, every figure's held tiles, trainers, hunters, barred exits)
and hands back the whole route, and the driver asks again only when a step does
not land. A search that asks `WorldScene.isBlocked` for every tile reads every
figure on the map for every tile, and on the 384x384 vale one step cost millions
of reads: `thirdRing.mjs` went four minutes without a line until it moved over
(the coast hunt of 11 Nov 2026). `raid.mjs`, `secondRing.mjs`, `fourthRing.mjs`,
`millbrook.mjs`, `stormcrown.mjs`, `packFull.mjs` and `veteranLoop.mjs` still
search per step and are the ones to move next.

`thirdRing.mjs <url> <dir> [--port=N] [--no-shots]` walks the third ring from
Mill Square, photographing each place on `?testmode=pixels`; `--no-shots` is its
smoke check, the same walk on `?testmode=1` in the logic window: about six and a
half minutes against a test-mode build (11 Nov 2026).

`secondRing.mjs <url> <dir> [--port=N]` walks the vale's second ring on foot from
Mill Square: the boardwalks, the punt out to Duck Island and back, in and out of the
inns, the strand, Bridge End and the moor, photographing each. It takes about three
minutes against a test-mode build.

`walkableVillage.mjs <test-mode build url> <dir> [--port=N]` lands where a new
game lands and walks every main route out of Millbrook the way a player presses:
straight down the street toward the next corner, the long way first, a tile a
press. Each time the next tile is taken - a prop, a figure on its beat, a tree -
is a snag, written to `<dir>/snags.json` with what was in the way, and the walk
steps round it and carries on. Run it against a build from before a change and
after (`docs/screens/walkable-millbrook/`). `--area=harbour` walks THE HARBOUR
the same way instead: a new game, then 25 routes and back from where a visit
starts, on FOSSIL AVENUE, and from the jetty the Seagallop ties up to - the Raid
Arena's tunnel and every keeper's door, east from
KEEPERS' ROW to the end of THE PROMENADE, the boardwalk, down the steps and along
the beach, the waterfront and the breakwater - each ending on a door's step, never
in its doorway (`docs/screens/walkable-harbour/`). `--area=tanglewood` walks
TANGLEWOOD: the explorer run deployed on the vale, the walker stood a step into
the wood on the road from The Crossing (it has no landing of its own), and 19
routes and back from there - the road through to the Safari Marsh, every way
out, the doors of Mislaid, the cavers' camp, Fuchsia Gym, the hermit, the Bug
Club and the lodge, and the glades between (`docs/screens/walkable-tanglewood/`). `--area=pine-hollow`
walks PINE HOLLOW the same way, from a step in on the trail over the col from
Greystone Peaks: 13 routes and back - the trail through the hollow and out east to
the Power Station, the deer path south to Tanglewood, both ways out nobody signs,
both doors, the spring, the col's rest, the oak, the Pikachu glade and the bee wood
(`docs/screens/walkable-pine-hollow/`).
`--area=the-crossing` walks THE CROSSING from a step in on the road from
Millbrook: 19 routes and back - over the bridge and through Bridge End to
Tanglewood, up to the peaks and down to Gull Strand, every door in the valley,
the drovers' rest, the bee garden, the heron walk, the lane down to the stepping
stones and the road nobody signs (`docs/screens/walkable-the-crossing/`).
`--area=high-moor` walks HIGH MOOR from a step up the drove road from Millbrook:
14 routes and back - up the road to the Moor Gate, east to the peaks, west to the
shepherd's and out by the sheep track, every door but the Lost Fold's, the Little
Stones, the drovers' camp and fold, Moor Top, the tarn's boards and the Moor Foot
(`docs/screens/walkable-high-moor/`).

`millbrook.mjs <url> <dir> [--port=N]` plays the vale's front door as a new game
meets it: landing on Mill Square, the village moving and calling out round a
player who stands still, the brook's frames turning over, in at the mill and out
by its mat, over the stones to the island, a berry picked, the Cut tree shut. It
walks a tile a press on 60fps frames (`stepFrames(n, 1000 / 60)`), because a 100ms
frame carries a step into the next and a driver that overshoots walks back over
the same tile for ever.

`fishing.mjs <url> <dir> [--rod=old-rod] [--insertion=id --district=NAME]`
walks to the nearest bank, faces the water and presses the interact key, with no
rod and then with one, casting until something bites, and fails if a cast is not
charged to the raid clock or a bite does not become the fight it promised
(`docs/screens/fishing/`).

`errands.mjs <url> <dir> [--save=path.json]` plays the base half of an errand
(`src/game/hub/errands.ts`): Joy thinking of her bag while her mission is in
hand, with no "!" and nothing asked, Brock taking a crate a raid banked and
paying as his bench closes, the crate in his room, Oak asking after a parcel
that was lost, once, and then reminding of the mission open. Every keeper's
errand is a mission now, given rather than asked; the favours still asked are
the yard's, and `harbourFavours.mjs` plays those. Its seeded save has raided once, because nobody asks a favour
of a save that never has (`errandOpen`). `raid.mjs --errands=brocks-crate
--grab=brocks-crate --save-out=path.json` is the raid half that feeds it
(`--errands=id,..` writes those errands into the save as asked, so the raid lays
their things) - `docs/screens/errands/`.

`favourList.mjs <url> <dir> [--window=1280x720 | --device=portrait|small|landscape] [--moves] [--before]`
plays FAVOURS: a new save's yard names no `[O] FAVOURS`, home from the first raid with
Joy's bag in hand it does until it has been used, and everybody is looked at, by the
arrows alone or by finger, for that save, for one with every mission home and Koga
beaten (the Captain and the Safari Warden want a word) and for one with a favour in
every state. It fails on anybody who cannot be reached, is off the glass, under
somebody else or smaller than a fingertip, and on a word or a picture over its frame.
`--moves` films them coming up round the player (`docs/screens/favours-round-you/`).

`friendBlocks.mjs <url> <dir> [--window=1280x720] [--device=small] [--names=SAM,JO] [--moves] [--before]`
plays RAID WITH A FRIEND as the two it is for: SAM at a window and JO on a phone, in two
tabs of one browser on the local stand-in with a save each (`ownSave`). It types a wrong
code and then the right one, checks each hop on the other screen, that LET'S GO is the
big button of every room and comes to the rail and that whoever has jumped leaves a hole;
`--moves` films both screens on one clock (`docs/screens/friend-blocks/`).

`helpRoom.mjs <url> <dir> [--window=1280x720] [--moves] [--before]` plays HELP
(`ui/HelpRoomPage.ts`): every key the yard answers is pressed for real, and it fails when
the partner is not stood on that key with what sat on it over their head, when the foot has
not the bar's word for it, when a walking key does not walk, or when a letter is off the
middle of its key; then over the title, on a raid and in a fight. `--moves` films a tune
(`docs/screens/help-keyboard/`).

`dayCareYard.mjs <url> <dir> [--window=1280x720 | --device=portrait|small|landscape] [--home=N] [--moves] [--before]`
plays THE DAY-CARE (`ui/DayCarePage.ts`) with N Pokémon at home: one who has fainted is
pressed and turned down, one is sent over his fence, and it fails when the save has not got
them at once, when they are not stood in the pen, when he does not say so in the yard after,
or when anything is off the glass, over another or smaller than a fingertip. `--moves` films
somebody going over (`docs/screens/day-care-yard/`).

`tradingMat.mjs <url> <dir> [--window=1280x720 | --device=portrait|small|landscape] [--home=some|none] [--hour=night] [--moves] [--before]`
plays THE TRADER (`ui/TraderPage.ts`): whoever of his is looked at comes out in front, the
other of two of yours is put forward, one trade is taken as far as nose to nose and kept, its
press is hammered on, and then it is made; it fails when the hammering gives anybody away,
when the save has not got the trade on the last press, when yours is not sat where his was
after, or when anything is off the glass, over another or smaller than a fingertip. `--moves`
films one (`docs/screens/trading-mat/`).

`settingsRoom.mjs <url> <dir> [--window=1280x720 | --device=portrait|small|landscape] [--moves] [--before]`
plays SETTINGS (`ui/SettingsRoomPage.ts`) in the harbour, over the title and on a raid:
each thing in it is reached by the arrows or a finger and pressed once, and it fails
when the sound is not then off, the names are not on, the letter box is not FEEDBACK,
or anything is off the glass, over another or smaller than a fingertip. `--moves` films
the radio and the names going off and on (`docs/screens/settings-room/`).

`treasureHunt.mjs <cdp port> <url> <dir> [--save-out=path.json]` plays THE
TREASURE MAP's harbour half (`src/game/treasure/`): the bottle on THE BEACH,
MARLOW opening the library's end bookcase, THE CHART ROOM and every piece pinned
until the chart is whole. `raid.mjs --insertion=greystone-vale-cove-steps
--beaten=vale-gym-misty --hunt=shore,moor,hollow,fold --grab=sea-chest
--save-out=path.json` digs the chest up (`--hunt=` pins those pieces in the
save), and `treasureHunt.mjs ... --chest=path.json` carries it to MARLOW to be
opened - `docs/screens/treasure-hunt/`. `treasureHunt.mjs ... --playtest` plays
the same board in a fresh explorer run, whose kit holds one of each piece and no
chest: every piece pinned, and what the board and MARLOW say once it is whole.
The driver reads where the board and MARLOW stand off the room as it is built,
so a redrawn CHART ROOM needs no new numbers.

`chartTable.mjs <cdp port> <url> <dir> [--save=path.json]` plays the lab's half
of that chart and the telescope's rumour rings: Oak's CHART TABLE, his cork
board's rumour scraps and the chalk rings, before a raid and (`--save=`) home
from one. Between them, `raid.mjs --attach=<port> --clock=dusk --hunt=shore
--heard=board-long-shadow,angler-red-one --grab=chart-piece-1 --save-out=path.json`
finds THE LONG SHADOW (`--heard=` writes rumours heard into the save) -
`docs/screens/chart-table/`. Attached, the browser keeps its storage between
drivers, so clear the page's `localStorage` before the raid's new game.

One save through raid after raid, the way a player has it: `raid.mjs
--attach=<port> --stay` stops on the result screen and leaves its tab there,
printing `stayed in tab <id>`, so a driver that carries on from it
(`reattachPage`) plays the homecoming - BACK TO THE ARENA, Oak's walk to the
keeper, the hand-over and the next mission's ask - which a new tab, loading the
save in the hall, never plays. The next raid is `raid.mjs --attach=<port>
--carry-on`: the title's CONTINUE on the save the browser holds, rather than a
new game (the first raid is `--fresh --missions=0`, so it starts with the
cloud down), taking the save's own partner rather than a new game's Bulbasaur,
so it carries on from `oaksTour.mjs`'s Charmander too. A raid left in flight is what CONTINUE goes back to, so a run that
failed mid-raid is ended or cleared before the next.

`locks.mjs <url> <dir>` meets Pallet Town's locked WEIR GATE and KILN STRONGBOX
with nothing to open them, then with the Weir Key, a Lockpick and a Pickaxe:
the crate picked, the ROCKFALL dug, the gate unlocked and walked out through,
failing on any line, count or ending the lock rules do not promise.

The fresh-player polish drivers (`docs/screens/fresh-player-polish/`), each
`<test-mode build url> <out dir> [--port=N] [--before]`, stepped, and each with
`--before` photographing and printing without asserting, for a build from
before its fix:

- `battleClick.mjs` plays a fight by mouse: one click on RUN as the commands
  come up runs, a click from a pointer resting there as they came up is held
  off, and a double click on BALL opens the list and throws nothing.
- `hunterBag.mjs [--from=up|down|left|right]` is caught by the nearest hunter
  of the pack, wins, and fails if the bag lands touching the player.
- `firstHourPolish.mjs [--before]` checks three first-hour findings of 2 Dec
  2026 at 1200x800: the harbour bar at minute one offers no empty list, the
  result card says ANOTHER CASE, and a
  first raid's beaten hunter sends the rest of the pack home
  (`docs/screens/first-hour-polish/`).
- `catchLines.mjs` throws a ball at a Pidgey on its last HP and presses only a
  line that has stood still three seconds: from the throw to "Gotcha!" none may.
- `dialogWidow.mjs` puts a line that used to end on a word alone in the raid's
  box and fails if its last row is one word.

`retest15Fixes.mjs <test-mode build url> <out dir> [--port=N] [--window=1280x720 | --phone=small] [--only=..]`
plays the screens and words the usability re-test of 15 Dec 2026 found, each
where a player meets it, stepped, and fails on any that came back: a partner's
card at the rail says what it beats; the town map
board names only what is out of the cloud and never cuts S.S. ANNE; THE
BOLTHOLE's drawn stairs are climbed by walking into them; a full pack's
make-room list opens on a kind, KEEP THE PACK last; a find and a catch fly
into the pack chip, which fills; Oak's key in the frame leads with its O; and
BLUE's starter's face flies to the clock (`docs/screens/retest-15-dec/`). It
says something at least every half minute it is playing, so a guard watching
its log for two minutes of silence can tell a hang from a long stretch of play.
On a phone a fight's row is tapped where it is on the glass, through the battle
camera's scroll and zoom.

`boxBeside.mjs <test-mode build url> <out dir> [--phone=portrait|small] [--on]` beats the MEOWTH (with `--on`, only once it has been run from as far as the box, so the player stands on it) and then presses OK and nothing else: the box it sat on,
two along and one down, has to open.

`askedAtTheEdge.mjs <test-mode build url> <out dir> [--device=laptop|portrait|small] [--first]` walks up to the gate with an EEVEE at base that has never
been on a raid: "TAKE EEVEE" has to show them first on SAFE, and NOT NOW first AT HOME. `--first` is the first offer of all, with OAK's line of why.

`arrowToTheRail.mjs <test-mode build url> <out dir> [--device=laptop|portrait|small] [--before]` is a new player who has lost a raid, with MISSION 3
just said: it wanders to the fountain, waits ten seconds, and follows the arrow up FOSSIL AVENUE and into the hall, failing wherever none is up or
the one at the screen's edge is under a fortieth of the picture across.

`gateArrow.mjs <test-mode build url> <out dir> [--device=laptop|portrait|small] [--balls=...]` takes each of Oak's three balls on a new game,
reads everything out and then presses nothing: the arrow in the gate has to be lit straight ahead of them and `[SPACE] JUMP` drawn from every
one, neither before BLUE has gone in, and walking up has to look down.

`streetSays.mjs <test-mode build url> <out dir> [--phone=portrait|small]` stands in THE CROSSING for ninety seconds and writes down what is called out: nobody may
say a thing twice. Then lays the player's own things on the porter's beat, and nobody may stop beside them.

`starterBalls.mjs <url> <dir> [--port=N] [--window=normal|small]` plays Oak's balls at THE RAID ARENA's rail and the partner swap
with real pointer paths, clicks and keys at a normal and a small window, failing
if looking at a ball writes anything, a NOT NOW takes one, the door lets a new
game out, the save holds another Pokemon than the one chosen, or a swap card
changes shape on any painted frame (`docs/screens/starter-balls/`), if
whoever is out of their ball or the player stands under the question, if the
ball faced is not the one that is open, or if the other two are not out to watch
once one is chosen. `feel/moments/pickYourPartner.mjs` films it at its own speed
(`docs/screens/pick-your-partner/`). A driver that
is testing something else takes its partner with
`scene.getScene('base').takeStarterForDriver(id)`, straight out into the yard,
with the harbour's cloud gone so every door is there to walk to.

`partnerSendOut.mjs <test-mode build url> <dir> [--port=N] [--window=WxH] [--before]`
films a new game's YES at the rail on stepped 60fps frames (`frames/`, every
third frame, and `clip.gif` and `strip.png` of them) and each line Oak and BLUE
say after it (`lines/`), failing if the frame after YES is black, the camera
moves, the partner has not leapt up, the first box is not along the foot,
the pack is not put on with the first step, or the view comes back down by more
than a few pixels a frame (`docs/screens/partner-send-out/`). `--before` only
films, for a build from before the send-out.

`planetHeist.mjs <pixels build url> <dir> [--window=WxH] [--phone] [--at=0,200,...]`
photographs a new game's first seconds in the hall at the moments named: TEAM
PLANET's ship going down the pit and the pair of them over the rail after it
(`docs/screens/planet-heist/`).

`planetRing.mjs <pixels build url> <dir> [--home=0,1,2,3,4,14] [--window=WxH | --phone=portrait|small]`
photographs the pit from the rail with that many missions home: one thing the
fewer on TEAM PLANET's ring each time, and no ship once it is all back
(`docs/screens/planet-ring/`).

`planetFlags.mjs <pixels build url> <dir> [--window=WxH] [--phone] [--each] [--at=0,100,...]`
plays a game home from its first raid down to the cloud's edge with OAK, and
photographs TEAM PLANET's flag coming down as the cloud goes, on stepped frames;
`--each` looks at every flag in turn (`docs/screens/planet-flags/`).

`followTheWay.mjs` walks the harbour's player to where its floor arrow points, by
held keys a straight run at a time: since nobody walks them in after JOY's "Come
with me!", every driver of the first homecoming (`firstRaid.mjs --home`,
`oakToJoy.mjs`, `joyHandover.mjs`, `harbourCloud.mjs`, `oaksTour.mjs`) follows
it to her doorstep and a step in, and up to her counter, as a player does. Each run's key goes down
while the last step of the run before is still under way, so a run is counted
from where that step lands; and while nobody can get through (Joy and Oak on the
only way to her door) it waits where it stands and looks again. Handed a `goal`
it walks there instead, as a player walks up to a keeper with no arrow on them
(`BESIDE_THE_KEEPER` is the free tile beside the keeper at the shore).

`harbourCloud.mjs <url> <dir> [--port=N]` plays THE HARBOUR under the portal's
cloud (`base/harbourCloud.ts`) on stepped frames, seeding the save's
`cloudEarned`/`cloudLifted` for each stage: a save from before the cloud arrives
with every bank shut, the cloud is bumped and not walked into, the first breath
is written down before it is shown (Joy sees her bag at the shore, and the
square stays grey until the flash runs out from her; then she goes in ahead and
the player follows her to her counter by the floor arrow, where the bag is handed over), THE DOCKS wake with no grey to wait on, the next
bank's want is in hand on the way in with its keeper at the shore saying what
it is (`base/bankMissions.ts`) and taken at home for its reward, and Oak waits
at the rail while his lab is under it - failing on any of them, with a picture of each (`docs/screens/harbour-cloud/`,
`docs/screens/harbour-missions/`).

`lostHaul.mjs <test-mode build url> <dir> [--port=N]` plays a lost haul kept
one raid (`run/lostHaul.ts`): a first raid with Joy's medicine bag in hand and
the team on 1 HP, the bag picked up and the raid lost, the haul in the save
where the player fell, nothing it was packed with in it, its sparkle in the pit
and through the hall's telescope, then the next raid (the team seen to by
writing it down, and read again from the save as a player coming back has it)
with the bag of the player's own where they fell, the medicine bag not laid
twice, and taken back out of it on air - failing on any of it, with a picture of
each (`docs/screens/lost-haul/`). The PIDGEY is walked past and never caught, so
it also holds the compass to what Oak has just said: the ride he calls as the
bag is picked up, and the player's own things as the next raid lands
(`docs/screens/compass-follows-oak/`).

`lossCard.mjs <test-mode build url> <dir> [--port=N] [--phone=portrait] [--window=WxH] [--live] [--home]`
plays a lost raid as a new player meets it (`run/lossMoment.ts`): a new save's
first raid with Joy's medicine bag picked up and the team on 1 HP, lost to
whatever finds it first, then every screen from the last battle line to the
harbour photographed, with the presses it took to get back and the words each
screen put in front of the player (`loss-card.json`), failing if the result
never comes or ENTER does not lead home. It clears the origin's save first;
`--live` leaves the game on its own clock, the real-speed pass; `--home` sets
out with nothing safe, so the bag comes home, and its mission has to be stamped
HOME clear of everything else, there and on the fullest card. `lossFrames.mjs
<url> <report.json> <dir> [--phone=…] [--every=ms] [--for=ms]` opens the card
straight from the title on a report and photographs it as it plays, printing
whether it is playing, landed and fitted at each frame; `npx vite-node
tools/playtest/lossReports.ts <dir>` writes three to open it on - a first raid,
the clock, and a full party lost with a full pack (`docs/screens/loss-card/`).

`firstPrize.mjs <test-mode build url> <dir> <name> [--phone=portrait|small]` takes
the prize a first raid lays past Joy's bag, walks out, and goes down again: what
the second raid's pack holds of it (`OPENING_STAKE` in `world/raidStake.ts`,
`docs/screens/first-prize-potion/`).

`quietSeconds.mjs <plain build url> <dir> [--phone=portrait|small] [--mash] [--look|--step]`
plays a new save's first raid at its own speed as far as JOY's bag and the hunter
it brings, and times the moments nothing new comes on to the screen: the bag held
up, the last box to the hunter, and every word the street calls out with one after
them. `--mash` taps OK as fast as a thumb goes. `--look` is only MISSION 1's
landing, feet down to Oak, and `--step` takes a step as they land
(`docs/screens/quiet-seconds/`).

`catchKeptSafe.mjs <test-mode build url> <dir> <name> [--phone=portrait|small] [--before]`
catches a PIDGEY on a new save's first raid, loses the raid, and reads who came
home on the card and in the save (`run/catchKeptSafe.ts`).

`arenasOpen.mjs <test-mode build url> <dir> [--port=N]` plays raids six, seven
and eight opening THE HARBOUR's arenas (`base/harbourCloud.ts`,
`base/bankMissions.ts`): five banks open and THE BATTLE ARENA's keeper at her
shore saying what she wants and where; the sixth homecoming lifting THE BATTLE
ARENA alone with THE GAME CORNER still under cloud and its want given next; the
belt home and handed over at her counter as it closes back into the room, for a
FOCUS BAND; the seventh lifting THE GAME CORNER and the eighth the rest of the
bay, nobody left at a shore - failing on any of it, with a picture of each
(`docs/screens/arenas-open/`).

`pitReplay.mjs <test-mode build url> <dir> [--port=N] [--before]` plays the pit
playing a raid back (`world/raidMemory.ts` `replayAt`): a first raid walked a
little way with the team on 1 HP and caught by its hunter where it stood, the
walk and the chase kept with their times, and home with Oak at the rail - his
words read first with the replay waiting under them, the portal going down to
the walk and into focus on the place, the walk drawn and the hunter's run after
it, Oak naming the red line, and BLUE climbing out of the pit, reading the walk
and going back over the rail, once. It plays what comes after the replay at
real speed, because BLUE's climb is tweened. `--before` plays the same raid and
only photographs coming home, for a build from before the replay - failing on
any of it, with a picture of each (`docs/screens/pit-replay/`).

`pressedAgain.mjs <test-mode build url> <out dir> [--only=joy|partner] [--phone=portrait|small]`
taps OK five times a second for a minute on JOY's mat and then with nothing in
front but the partner, and counts the boxes that come up: fails if either starts
over, or if OK pressed once more a moment later is not answered.

`wayHome.mjs <test-mode build url> [--missions=1,2,6] [--most=15] [--only=untouched|mashed] [--to-the-edge [--most-between=25]] [--with=itemId[:n],..]`
times a mission home, from getting out to walking about: the ride home, the
result, the hall, Oak's walk - or, from the fourth mission on, whoever is at the
rail - and the film. `--to-the-edge` goes on to the pit's edge by the shortest
way, so it is all that stands between two raids, and fails if that is more than
`--most-between` seconds beside the film. Each is played once with nobody
pressing anything and once with SPACE ten times a second, in the game's own
seconds, and it fails if there are more than `--most` seconds to watch untouched.
`--with=money:1600` brings that home too, which the whole house roars at; and a
press that opens the jump before whoever wanted the thing has it is a failure.
`--shots=<folder>` keeps a picture of every second of it (`--shot-every=<ms>`),
on a phone with `--device=portrait|small`.

`beatSkip.mjs <test-mode build url> <dir> [--port=N] [--phone] [--before]` plays
the same caught first raid home with the first replay already talked over, and
checks that `[ESC] SKIP` stands in the corner while a key cuts the replay and
goes with it when ESC does; `--phone` takes it on an upright phone in touch
play (`[BACK] SKIP`), `--before` only photographs (`docs/screens/beat-skip/`).

`freshPlayerBeats.mjs <test-mode build url> <dir> [--port=N] [--window=WxH] [--before]`
plays three authored beats on seeded saves, by key presses: the result screen's
card home from THE CASE with another dealt (it says "Another one");
Nurse Joy handed her MEDICINE BAG at her counter (thanks first, then today's
free heal "on the house"); and the Gym Guide watching the player with the
partner between them (the key is his). Every claim is checked; `--before` names
the pictures for a build from before the fixes, where the claims fail
(`docs/screens/fresh-player-beats/`).

`sameLanding.mjs <test-mode build url> <out dir> [--raids=3,4,5,6] [--seeds=1,3] [--phone=portrait|small | --window=WxH]`
lands at THE HERON HIDE raid after raid: the BURNER's WIFE must call something new each time, and the hide itself, searched
on two raids, holds one small thing more on the first of them.

`rufus.mjs <pixels test-mode build url> <out dir> [--way=read|tap|reload] [--phone=portrait|small | --window=WxH] [--before]`
walks up to SORE LOSER RUFUS, beats him, and films it from him in sight to his own MANKEY sitting on him
(`docs/screens/rufus-refuses/`). It counts the boxes, the presses and the seconds, so two builds can be held side by side.

`planetFishing.mjs <pixels test-mode build url> <out dir> [--way=take|tap|poke|reload] [--seed=5] [--phone=portrait|small | --window=WxH] [--still] [--live] [--before]`
walks up behind TEAM PLANET at THE ANGLERS' STAGE, takes the TACKLE BOX, and films MEOWTH's paw finding the player's head
(`docs/screens/planet-fishing/`). `tap` presses OK the whole way and says how long it was held up.

`planetScarecrows.mjs <pixels test-mode build url> <out dir> [--way=take|never|tap|reload|late] [--seed=5] [--phone=portrait|small | --window=WxH] [--still] [--live] [--before]`
takes GARDENER IVY's WATERING CAN with TEAM PLANET creeping up behind on their poles, and films it ten pictures a second
(`docs/screens/planet-scarecrows/`). `take` turns round on them, and `never` never does: they must run either way, and leave their poles.

`bayShadow.mjs <pixels test-mode build url> <out dir> [--lifted=14] [--every=1500] [--phone=portrait|small | --window=WxH] [--still]`
stands on the shore of THE COVE for a minute and watches the great shadow come up, go round and go away; with `--lifted=4`
it must never be there.

`penFeed.mjs <pixels test-mode build url> <out dir> [--phone=portrait|small | --window=WxH] [--lodger] [--still]`
stands at the fence of THE DAY-CARE's pen for a minute and watches his two little ones at the FEED SACK, off, and back to it
(`docs/screens/feed-sack-home/`). `--lodger` leaves a PIDGEY in there with them.

`payday.mjs <test-mode build url> <out dir> [--part=payday|pile|meowth|name|title] [--phone=portrait|small | --window=WxH] [--seed=7]`
beats SORE LOSER RUFUS with a pack too full for the prize and checks the sums it is told in, puts two things down and
checks they do not open themselves, meets mission 2's MEOWTH, waits over a nickname with an eye on the clock, and reads
the title with a mission's thing home and not yet given back.

`handItOver.mjs <pixels test-mode build url> <out dir> <name> --save=<save.json> [--seed=N] [--device=portrait|small] [--fight|--home]` goes down from a save at THE RAID ARENA's rim, sends a hunter for the player and stands still for them, and answers what they ask for with one press: BACK, with pictures of the question, of the thing on its way across and of the hunter running off with it, or with `--fight` OK. `--home` then leaves by a way out and opens FULL REPORT, and fails unless it says the thing was handed over. Exits 1 unless exactly one thing has gone and the hunter with it, or with `--fight` if anything has (`docs/screens/hand-it-over/`).
`standingFight.mjs <test-mode build url> <out dir> [--species=farfetchd] [--at=164,171] [--level=3] [--insertion=ID] [--phone=portrait|small | --window=WxH]`
walks up to a Pokemon standing in the vale and presses SPACE: it cries, and then it must fight as a wild one
(THE WIDE WATER's FARFETCH'D by default, which only ever said its name until 22 Dec 2026).

`roadsideAway.mjs <pixels test-mode build url> <out dir> [--species=psyduck] [--at=162,171] [--level=20] [--phone=portrait|small] [--before]`
plays three raids on one save past the same Pokemon by the road, and photographs each from the same spot: beaten on
the first, away on the second and back for the third (`src/game/world/stayingAway.ts`, `docs/screens/beaten-by-the-road/`).

`shiningPatch.mjs <pixels test-mode build url> <out dir> [--mission=5] [--seed=7] [--level=12] [--window=WxH | --phone=portrait|small]` walks a mission to its thing, picks it up and walks out as the compass leads, and photographs the shimmering patch the moment it comes into view and where the way home passes nearest. It says how long the patch was in sight and exits 1 if it never was: the check for `homewardSeats` in `src/game/world/shimmer.ts`.

`closeEverywhere.mjs <test-mode build url> <out dir> [--missions=1,2] [--segments=new,raid,home,away] [--lose[=fight]] [--jobs=3] [--minutes=14] [--only=<words>] [--trace] [--shots] [--keep]`
closes the game at **every** box, film, card and ribbon of a mission and opens
it again. Each mission is played once with nothing closed, and at each thing
said the storage is kept as a closed tab would leave it; then every one is come
back to and played on, and it fails on anything said after the closing that is
never said again, or a save that ends otherwise. A FAIL leaves the storage it
was closed with, which `comeBack.mjs` takes as it is. `--lose` runs the clock
out with the mission's thing in the pack, for the way home from a lost raid, and
`--lose=fight` is beaten in the raid's first fight. Two or three
missions fit a machine of GitHub's, which is where it belongs (`filmOnline.mjs`
with an `.sh` driver). A change that gives anybody a new thing to say on the way
out or home is a reason to run it. A new game's opening film is not in it:
nothing is saved until it is over.

`comeBack.mjs <pixels test-mode build url> <storage.json>... <out dir> [--phone=portrait|small | --window=1280x720] [--boxes=N] [--close-at=<words>] [--arrive=raid|hall] [--answer=yes|no] [--catch] [--give-up] [--walk-out] [--walk-up] [--expect-oak] [--expect=<words>]... [--port=N]`
comes back to any save as a player does: the storage seeded before the page
loads (one a tab left behind, `act storage`'s or the driver's own
`end.storage.json`), CONTINUE pressed, and where they stand, how far off Oak
is and every box said printed and photographed until nobody is leading them.
`--close-at` closes the tab on the first box that says those words and comes
back again (`film:boss` is the middle of that film, with `&films` on the url),
`--expect` fails unless those words or that film are met after it,
`--walk-up` goes up to the counter of a room they are left in,
`--expect-oak` fails unless he is beside them, and several saves go
through one browser, about ten seconds each (`docs/screens/oak-beside-on-continue/`).
`--arrive=raid` comes home from a raid with the save instead of off CONTINUE and
`--arrive=hall` walks in at THE RAID ARENA's door; `--answer` answers Joy's
question and `--walk-out` leaves the room a walk ends in, to see who is outside
(`docs/screens/fainted-partner-to-joy/`). A raid whose result was never put away opens on its card,
which is read, photographed and put away first. A save with a raid out is taken up in
it and what is said there read the same; `--catch` throws a ball that holds at
the wild Pokemon of a fight come back to, so `--catch --close-at=nickname`
closes the tab on that question (`docs/screens/cut-off-line/`). `--give-up`
gives that raid up from the title instead of pressing CONTINUE: asked, kept,
asked again and lost, and its card read (`docs/screens/give-up-raid/`).

`oakToJoy.mjs <test-mode build url> <dir> [--port=N] [--before]` plays Oak
taking the player to Joy home from the first raid (`base/oakEscort.ts`): a
first raid with Charmander hurt, out by the first open exit and home with the
town under cloud; out at THE RAID ARENA's door, Oak's one line - where they
are going - and he walks them down the avenue, an arrow held against the walk
every frame and failing on any step it steered, never on Oak's tile; in a line
before Joy - the player, CHARMANDER at their heel, Oak; Joy seeing her bag;
the breath, the grey square and the flash running out from her; the save having
watched it go; walked in after her through her door (keys mashed against that
too), and up to her counter on their own feet by the floor arrow; at her
counter the bag handed over and set down, the team on her machine and healed
for nothing, the Leftovers; and out to Oak waiting at her door, who walks them
on to the POLICEMAN, keys mashed against it - failing on any of it, with a picture of each and the main ones as one strip. `--before` plays
the same raid on a build from before the walk and photographs coming home and
walking out (`docs/screens/oak-to-joy/`). Build it with
`VITE_EPTW_TEST_MODE=pixels`: a build made with `=1` is in the Canvas mode at
every URL, `?testmode=pixels` or not.

`firstGym.mjs <test-mode build url> <dir> <name> [--phone=portrait|small] [--before]`
walks a save with every mission done into THE RAID ARENA's hall, and Oak takes it
to the telescope and the first gym (`base/firstGym.ts`).

`somebodyAnswers.mjs <test-mode build url> <dir> [--window=1280x720 | --phone=portrait|small] [--only=cloud,thanks,rod,gym,joy,job,bag] [--before]`
presses and closes what nobody used to answer, or the wrong person did: the
DAY-CARE MAN through the cloud, a thank you closed on, water with no rod in the
pack, the gym picked through the telescope, and JOY told NOT NOW with everybody
fainted (`docs/screens/somebody-answers/`). And the job OAK gives at his board,
looked for at the pit, and the FEED SACK walked onto with a full bag
(`docs/screens/the-job-oak-gave/`).

`oaksTour.mjs <test-mode build url> <dir> --mission=1..14 [--told=N] [--reload] [--names | --name=ASH] [--live] [--port=N [--tab=ID]] [--before] [--phone=portrait|narrow|small|landscape [--dpr=1] | --window=WxH]`
plays Oak's tour after a mission from a raid's result (missions 1 to 3 and the
last; from 4 to 13 they wait at the rail and `wayHome.mjs` plays it, so those are
only for an older build, with `--before`), with the mission's thing
put in the vault there and the missions before it handed over (or, with
`--tab`, in a tab another driver left in the hall with the thing home:
`keyRaid.mjs --carry-on --port=N --stay` prints its tab, so the first session's
three legs - `firstRaid.mjs --catch --home`, mission 2 and its homecoming - are
one save and one page): mission 1 is
Joy, her square waking, and Oak's walk on to the POLICEMAN with MISSION 2's
ribbon stamped, then back with him to THE RAID ARENA's door and up the runner
behind him to his place at the rail, with Oak a step ahead of the player on
every walk (`oak-a-step-ahead` pictures it once). Oak walks them on every walk
of his (`docs/agents/harbour.md`): the driver holds an arrow against each frame
of it and fails a step that was not onto the trail's next tile, and prints and
pictures each line of his tale of THE RAID ARENA as it comes up over his head
(`oak-tells-N`), failing a line said twice, out of order or not saved; `--told=N` seeds a save
that has heard N lines, as the missions before this one's walks told them; mission 2 is the key handed to the POLICEMAN,
the house waking, its door going up, in and out, Oak saying to come and find him,
and walked up to at his lab's cloud, his parcel said and MISSION 3's ribbon stamped. From
mission 3 on it is his short walk ("Come on, this way!"): to the keeper, the piece
waking, on to the next keeper with the next ribbon stamped, and Oak home to his
lab (with `--mission=4`, Brock first leads them into his workshop, shows the parts
of his next build hopping into its chalked bay and opens his screen on it, and the
driver fails a tour that never went in, `docs/screens/brock-shows-his-workshop/`); `--reload` reloads the page out in the yard
with Oak and presses CONTINUE, and checks he is waiting by the keeper with the
floor arrow on their spot and the cloud still owed
(`docs/screens/short-walk-reload/`). Every line said is printed and pictured, eight
are laid out as `strip.png`, and it fails on a line out of order; `--before`
only photographs (`docs/screens/guided-ladder/oaks-tour/`,
`docs/screens/guided-ladder/short-tour/`). `--names` plays it over the local
harbour stand-in (`?harbour=local`), which gives test mode the names service a
plain build has, so on `--mission=2` the nameless save is asked YOUR NAME? on the plate
over its own front door, between the key turning and Oak sending them in, and on any
other mission never: it is pictured, and answered LATER (or with `--name=SAM`, kept
on the stand-in only). Out of Joy's Center and THE BOLTHOLE
the player walks out by keys, as a player does, never lifted out of the room.
`--live` plays the same homecoming at real speed on a plain build, as
`firstRaid.mjs --live` does: the live project's names service asks, so the name
is checked as under `--names` and only ever put off with LATER, and `--name` is
refused there.

`planetSighting.mjs <pixels build url> <dir> [--mission=1] [--window=WxH | --phone=portrait|small] [--at=0,100,...] [--before] [--seed=7]`
walks one of the first missions up to its thing by the compass's own way and
photographs TEAM PLANET seeing the player, dropping it and running, the player
walking at them all through it (`docs/screens/planet-mission-1/`).

`keyRaid.mjs <test-mode build url> <dir> [--port=N] [--window=WxH | --phone=portrait|narrow|small|landscape] [--lose | --flee] [--live] [--all]` plays the ladder's second
mission, THE BOLTHOLE KEY, from the rim: THE HERON HIDE the one way into
the vale it offers (pictured as `00-the-rim.png`), the landing there beside the
hoard, Oak's word naming THE CROSSING and the hoard, the compass to MEOWTH'S HOARD, the hoard's caption naming the key,
the MEOWTH coming at the player, the key first in the search and calling the
ride, the hoard opening again on its one or two pieces of furniture, and the walk
home. Every line said is printed, each step is pictured in order, and it fails
on any of them (`docs/screens/guided-ladder/mission-2/`). It then goes on through
the result into THE RAID ARENA's hall and watches the pit roll the portal's cloud
back off the vale with no words over it, each way in lit once the cloud
has gone off it (`docs/screens/guided-ladder/free-play/`). `--live` plays the
same raid at real speed on a plain build, as `firstRaid.mjs --live` does; the save
it seeds has no name, so on the live project it only watches the harbour.
`--all` takes the hoard with SPACE rather than the key alone with 1, and checks the
whole hoard is in the pack before the key's box and that it does not open again
(`docs/screens/space-all-hoard/`).
`--lose` goes down with the key instead, as a newcomer who never heals does: with
it in the pack the team is put on 1 HP and stands by the hoard until the raid is
lost. It checks that the key, and only what the raid found, waits where the player
fell. Then, with the team seen to, the next raid: still out for the key, the compass
to the bag where the player fell, the hoard not holding it twice, and the key taken
back out of the bag calling the ride (`run/lostHaul.ts`). Standing out the clock,
it is about eleven game minutes.
`--flee` runs from the hunter once on the way home, checks that FLEE, the raid clock and the
price falling off it are one number, and says what was left at the gate (`docs/screens/flee-short-clock/`).

`freePlay.mjs <test-mode build url> <dir> [--port=N] [--phone=<device>]` is free play after the
ladder's first two missions: a save with both handed over walks to the rim, and
the card's FOR row must be OAK'S PARCEL on Oak's red ribbon, then the one job Oak
reads at the rail, then nothing, stepped round and back; the raid it jumps into
is out for the parcel with no job and no ride held, its compass on the parcel.
The same save with the parcel home must offer BROCK'S CRATE and both of the cork
board's jobs (`docs/screens/guided-ladder/free-play/`). `--phone` plays it in
one of `phone.mjs`'s devices, still by keys, each picture taken with the pad up.

`joyHandover.mjs <test-mode build url> <dir> [--window=WxH | --phone=portrait|landscape|small] [--before]`
films the first mission's homecoming from the raid's result, every 100ms of game
time stepped and photographed: Oak's line at THE RAID ARENA's door, down the
avenue to Joy on the road, her line, the square waking, after her through her door on the player's
own feet, the bag
handed over and set down on her counter, the team on her machine, the
Leftovers, and out to Oak, who walks on to the POLICEMAN. Each box is held a
reader's second and a half. It writes `frames/`, `clip.webm`, `clip.gif` and
`gaps.json`: every still span (no figure, camera, room picture or beat moving
and no words up) after Oak names JOY, with the longest, which is what "no gaps"
is measured by (`docs/screens/joy-road-meeting/`).

`oakToJoysDoor.mjs <test-mode build url> <dir> [--port=N] [--before]` plays
Oak walking the player to Joy's door when the partner comes home fainted from
a later raid (`joyForTheFaintedPartner`). The raid starts with the square
already out of the cloud. The player goes out by the first open exit, and the
partner comes home fainted. The script checks each step and takes a picture of
it, and fails if any step goes wrong:
- Oak names the partner at the rail;
- the player goes out with him and never steps onto his tile;
- they reach the Pokémon Center's door facing it, and Oak says "In you go";
- inside, Joy greets the player and asks her question.

`--before` plays the same raid on a build without the walk, and photographs
the rail where nobody mentions Joy (`docs/screens/oak-to-joys-door/`). Build it
with `VITE_EPTW_TEST_MODE=pixels`, as above.

`onAir.mjs <test-mode build url> <dir> [--port=N]` plays a raid going on air
(`world/onAir.ts`): a first raid with Joy's medicine bag in hand, nobody
watching on the way to it, the pit's beam coming down as it is picked up with
the stands' "Ooooooh!" on the radio, the beam settled and following the player,
and the stands' GASP as the first raid's hunter sees them - failing on any of
them, with a picture of each (`docs/screens/on-air/`).

`storyLines.mjs <test-mode build url> <dir> [--port=N]` reads the story where it
is told, on a save with raids on record and the harbour's cloud gone: the
Seagallop's sailor, the ferry's plate, the notice board, Oak's door, the old man
over THE COVE (it sets the browser's clock to noon, because he is out by day),
the Marshal and Bill's locker shelf, photographing every box and logging its
words (`docs/screens/story-raid-arena/`). People are found by name, not by tile,
so a redrawn harbour does not break it; it fails if anybody is missing or silent,
if the sailor's count is not the save's, or if the board does not start raids at
the Arena. The Arena's shelved trailer is `arenaIntro.mjs`'s.

`harbourEdges.mjs <test-mode build url> <dir> [--port=N]` replays the harbour
playtest of 14 Nov 2026 and fails if any finding comes back: walks out of HARBOUR
SQUARE straight down the long pier, faces a moored rowing boat (no cast) and the
sea beside it (a cast), stands on the boutique's step (no WAREHOUSES), and on the
smallest screen at 640x480 and 960x720 finds every arrival door on screen with its
doorway clear of the FEEDBACK tab (`docs/screens/harbour-edges/`).

`seaTelescope.mjs <test-mode build url> <dir> [--port=N] [--clock=day|dusk|night] [--clip] [--window=WxH]`
looks through THE POINT's coin telescope from a new save: SPACE at it, the swoop
down behind the player photographed as it goes, then the glass zoomed in with Z
and steered with the arrow keys onto a near kind and a far one, each held until
it is seen. It fails unless both are met and not owned in the save and ESC puts
the harbour's camera back exactly as it was; `--clip` records it at the game's
own pixels (`docs/screens/sea-telescope/`). `--window=390x844` plays it in an
upright window, where the harbour is drawn twice over and the swoop starts from
and comes back to that.

`raid.mjs --exit=LABEL` (`--exit=ferry-dock`) leaves by a named exit rather than
the nearest one open from the first second: it stands beside the exit until its
caption reads `EXTRACT OPEN`, then steps on. A timed exit is never chosen
otherwise, so nothing else checks that one can be walked to.
`--exit=job` is the one ride the raid's job can be carried home on, its
`requiredExitLabel` (THE CASE's bike, say): left by the nearest open exit,
such a job never banks, and the result says it went unpaid
(`docs/screens/job-unpaid-moment/`). A job any ride takes home (THREE POSTS,
a delivery) leaves by the nearest open one, so `--carry-on --exit=job` plays
round after round of the standing board on one save. Its walk goes through a
doorway between the vale's places (`GridBounds.links`) as a player does, so a
job past one - a case up on THE HIGH MOOR - is walked to rather than "cannot be
walked to from here".

Left by the nearest ride with a job in hand that another ride must carry, the
driver answers that ride's question ("This bike can't carry the case. Leave
without it?") YES, as it left before the question was asked, and says so in
its log.

`raid.mjs --clock=night` (or `dusk`, `day`) puts the page in a time zone where it is
eleven at night (seven in the evening, or noon) now, so the raid deploys as a night raid by the
player's own clock (`world/nightRaids.ts`) whenever it is run - a night track
opens and the night's wildlife comes out. `--attach=PORT` drives a browser
already running on that CDP port (one the machine's memory watchdog can see)
instead of launching its own.

`raid.mjs --phone=portrait` (or `narrow`, `small`, `landscape`) plays the raid in
a phone's shoes (`phone.mjs`). It still plays by keys, but every picture is
taken in touch play, with the pad up. With `--missions=N` low enough that Oak's
Lab is still under the cloud, the walk home into it is said and skipped,
rather than failing with "nothing walks to the oaks-lab".

`raid.mjs --through=x:y:dir` goes through the doorway whose landing is that tile
(a cave mouth, a building's door) by pressing `dir` into it, notes the place it
came out in, and comes back out the same way. Walking cannot do it, because a
link is a press into a door, not a step onto a tile. With `--explorer` it reads
back the explorer run's own save, so `--explorer --insertion=id` reaches any
landing on a map still being drawn: that is how all of Greystone Vale was
played (`docs/screens/greystone-vale/README.md`, "Played through"). A landing in an inside is written `area@x:y:dir` (the area's id and its own
tiles), and `--deep` makes the doors a chain - each gone through from where the
last came out, a chapel's door and then its stairs down - and comes back out
by the chain in reverse.

Battle HP numbers, HP bars and the sprite entrance are wall-clock tweens, so in a
stepped check they lag the state badly (a plate read `16/16` for three turns of a
Pokemon going 16 to 1) and the sprites sit half out of frame. Assert on
`getScene('battle').state`, never on `playerHpText` or a sprite's position, and
judge either by eye only at real speed.

## The base is a map, so a screen is walked to

The lobby is a town (`src/game/scenes/BaseScene.ts`), so nothing here clicks a
`button[data-view=...]` any more. `walkIntoBase(page, doorId)` in `deploy.mjs`
is how every driver reaches a base screen: it reads the scene's own collision
and its own `doors` list, paths to the doorway and goes in, and inside the room
(`src/game/base/rooms.ts`) presses the interact key on the door mat, which is
the keeper's screen. A redrawn base moves the walk with it, which a table of
tiles copied in here would not. Most keepers have no screen behind the mat: for
`pokemon-centre` it walks on to BILL'S PC, which is the boxes, for `brocks-workshop`
to the tally on his wall, which is the whole ladder, for `bills-cottage` to his PC,
which is the whole list, and for `oaks-lab` it stops on the mat with nothing said.
`raid-arena` with `{ hallOnly: true }` stops on the hall's floor, and
`openFriendRoom` walks to the WITH A FRIEND board by the rack and opens the room of starting blocks from it.
Anything said as the player arrives is read through, as a player reads it: the
first time a save comes home, BLUE reads out the raid the pit has just played
back, and until 2 Dec 2026 the walk stood under his words pressing arrows, so
`raid.mjs` failed on every new save with "never saw the oaks-lab". `inRoomTalk.mjs` plays all of that
talk, and Oak's wireless, as a player meets it; `workshopBill.mjs` plays Brock's chalk
and Bill's shelves, by keys and by mouse; `billShelf.mjs <url> <dir> [--port=N]
[--before]` presses twice, three frames apart, at the Potion on Bill's cottage
shelves, and fails on anything bought by the double press (`docs/screens/midgame-hunt-fixes/`).

    await walkIntoBase(page, 'pokemon-centre');   // brocks-workshop | bills-cottage | raid-arena

Backing out of a screen lands the player back in its room, on the mat; the
same call from there presses the key again, and from another room walks out
first. `baseRooms.mjs <url> <dir> [--built=all|none|id,..] [--hurt=N]` walks
into all four rooms, photographs each, and fails if the mat's key does not start
the keeper's greeting, if what they keep does not open after it (Brock's bench,
Bill's list on a YES, Oak's and Joy's questions), if backing out does not leave
the player on the mat, or if down off the mat does not leave the room -
`docs/screens/base-rooms/` is what it photographs.
`roomsUpright.mjs <test-mode build url> <dir> --save=<save.json> [--device=iphone|desktop|...] [--rooms=a,b]` photographs rooms as a `phone.mjs` device sees them, by finger and with no key: on the mat, three tiles up by the pad's arrow, and with the keeper tapped and talking. It logs the camera's zoom and view, so a phone held upright shows each room drawn twice over and any other window the room as it always was (`docs/screens/rooms-upright-2x/`).
`platesAndPhrase.mjs <test-mode build url> <out.png> --save=<save.json> [--device=iphone|small|...] [--at=x:y]` stands the player on a harbour tile with the names up and says the first quick phrase - SAY and OK on the pad by finger on a phone, T and Space at a desk - then photographs the screen and logs each name plate's place and scale, so a plate and a bubble can be held against the captions beside them at any zoom (`docs/screens/plates-own-size/`).
`huntedMission.mjs <test-mode build url> <out.png> --save=<save.json> [--seed=N] [--device=iphone [--dpr=1]] [--on] [--got] [--nearer | --lifted]` carries a save from THE RAID ARENA's rim into the guided mission's raid, follows the compass four steps at a time and runs from every wild fight, and at the first moment a hunter leads after the player prints what the compass points at, how far the thing is and the hunter, and the nearest way out, and takes the picture; `--nearer` waits until that hunter is as near as the thing, and `--lifted` for the one who heard the thing picked up (`docs/screens/every-lift-is-heard/`); `--got` takes another, named `-got`, on the first step with the thing in the pack, for which way out the compass turns to (`docs/screens/pattern-book-late-ride/`); `--on` plays the raid to its end and says whether the thing came home. Stepped and dealt by `--seed` from the harbour on, so a build before a change and one after it play the same raid until the change shows (`docs/screens/hunted-mission-compass/`).
`roomName.mjs <test-mode build url> <dir> [--window=WxH] [--port=N]` walks through each keeper's door and fails if the room does not say its name on FireRed's board on the way in (`docs/screens/room-name/`). It starts from clean storage, so it can share an attached browser.

`railCamera.mjs <test-mode build url> <dir> [--window=WxH] [--clip] [--only=ring,peek] [--raided] [--port=N]` walks THE RAID ARENA's rail with the keys held - up the runner, once round the fence, on and off it, standing, peeking over it, through the crowd's look and the portal - and logs the camera on every 60fps frame, failing any walk whose view snaps, turns round or loses the player (the rules `src/game/base/railWalk.testkit.ts` holds in unit tests); `--clip` films each walk (`encodeClip.mjs` makes the clips) and `--raided` plays a save with ground walked (`docs/screens/rail-peek/`).

`hallPlaces.mjs <test-mode build url> <dir> <raids> <rival|leader> [--pixels] [--lose]` fights the rival or a gym leader on THE RAID ARENA's far floor from a fresh save that has met Misty, and logs where everybody stands before the fight, on the way back and once the ladder has moved on - nobody who stays may move (`docs/screens/arena-misty-swap/`).

`arenaHall.mjs <url> <dir> [--tour] [--window=] [--still] [--port=]` gets ready for a raid in THE RAID ARENA's great hall as a player and goes over the fence: the marshal, the bench, the rack, the locker, the rim, the jump, the landing, and home again with nothing to be watched first - `docs/screens/arena-raid-start/`. `deploy.mjs` is how every other driver does the same: `walkIntoBase(page, 'raid-arena')` walks through the door and up to the bench, `openHallPanel(page, 'rack')` walks on to the next and opens it (the bench is TEAM, the rack and the locker YOUR THINGS), and `jumpIn(page, { insertion, press, until, wait })` goes to the rim and over.

`raidArena.mjs <url> <dir>` plays the one way into a raid: a fresh save walks to
the Raid Arena at the top of FOSSIL AVENUE, opens the bench in its hall, walks back
out of the door, checks Oak's Lab starts no raid, and jumps in from the Arena's
rim - `docs/screens/raid-arena/`.
`welcomeHome.mjs <test-mode build url> <dir> <save.json> [--port=N] [--before]`
plays the Gym Guide outside the Arena on a save a real raid kept
(`raid.mjs --save-out=`): out of the door he wears no "!" and turns to follow
the player, walked up to he has one line on that raid, five more raids written
into the save's log each get their own, and Oak says what his signposts are the
first time his board would pin one up - `docs/screens/door-man/`.
`billCabinet.mjs <url> <dir> [--traded=N]` strikes a barter at Bill's counter,
backs out into his cottage and looks along his cabinet with the keys and the
pointer, failing if the goods paid are not on the shelf or the look moves the
player - `docs/screens/bill-cabinet/`. `bolthole.mjs <url> <dir> [--built=..]`
walks the player's own house: reads the garden sign, goes in with no name and
is asked nothing, gives the device `--name=` (OLLY by default) and checks the
door's caption carries it once outside, faces the telly,
climbs the stairs and checks it arrived on the matching mat facing away, reads
the bed, the PC, the console and the calendar, comes back down and leaves by the
mat - `docs/screens/bolthole/`. The house has no keeper, so `walkIntoBase`
never goes there; it leaves an upstairs floor by its stairs if it finds itself on one.
`sharedHarbour.mjs <url> <dir>` puts two players in one shared harbour: two
tabs of one browser over the local stand-in (`?harbour=local`, never the live
project), OLLY and AMY each seeing the other by name, AMY watching OLLY walk to
a tile, OLLY leaving the yard for Oak's Lab and AMY finding him there -
`docs/screens/shared-harbour/`. The tab being played is brought to the front,
because the one behind is slowed to a frame a second - and left behind for long,
throttled harder still: its game loop stops, so the last steps it walked are not
sent until it is in front again, and its stand-in heartbeat lapses, so the other
tab forgets where it stands until it steps. Keep a tab in front for a second
after walking it, and step it once before asking what the other tab sees
(playtest 49).
`names.mjs <url> <dir>` plays names one each over the local stand-in with ASH
taken: neither NEW GAME nor CONTINUE asks somebody with no name; a device under ASH is
asked for another at CONTINUE, *ash* is said to be taken and refused, MISTY is free and
kept, CONTINUE does not ask again, LATER goes in without one, and a new map in MAKE A MAP is named in the world's
words and REROLL draws another - `docs/screens/player-names/`.
`namePlate.mjs <test-mode build url> <dir> [--window= | --device=portrait|small|landscape] [--film]`
puts a name up on the plate over the player's own front door: asked the first time a
nameless game walks up to it, ASH refused, MISTY up and there another day, LATER once and
never asked again, and SPACE or a finger on the plate asking for it. On a phone it stands
in for the phone's own keyboard and fails if the plate or a button is under it
(`docs/screens/name-plate/`).
`houseName.mjs <url> <dir> [--look]` plays THE BOLTHOLE's name as a new player
(THE BOLTHOLE, nothing asked at the door) and as a save already named MISTY
(MISTY’S BOLTHOLE from the first look) - `docs/screens/house-name/`.
`knocking.mjs <url> <dir>` knocks from THE BOLTHOLE's garden sign (text box,
then the list of players): AMY is told OLLY is not home while he is
out, knocks again once he is, OLLY is asked with the cursor on NOT NOW and lets
her in, each sees the other in his house, she cannot pick his furniture up, and
down off the mat takes her to her own step - `docs/screens/knocking/`.
`nameOnTheList.mjs <url> <dir>` puts everybody named on the knock list, in two
tabs: CONTINUE under MATE, which the test says somebody else has, asks YOUR
NAME? before the harbour, saying who has it; MATE2 is kept, and OLLY finds
MATE2 on his knock list from the garden sign; then MATE home from a raid with no
name is asked, says LATER, and is asked again next raid home -
`docs/screens/knock-list-everyone/`.
`roomsFill.mjs <url> <dir> [after|before] [--rooms=bolthole]` stands in every room of the
harbour on two phones and the laptop, counts what of the picture is black, and
goes out by the street - `docs/screens/rooms-street/`.
`decorate.mjs <url> <dir> [--port=N]` decorates it: H, a pot plant carried with
the keys, a doll out of the box onto the table, a refusal on the door mat, a
mat and a doll put down and turned with the pointer, then reads the doll and
reloads to check every piece stayed where it was put - `docs/screens/home-decorate/`.
`decorateDone.mjs <url> <dir> [after|before]` takes a chair out of the box on two
phones and the laptop: DONE and the box's keys stand in one place whatever is in
hand, and DONE leaves the chair where it was shown - `docs/screens/decorate-done/`.
`chest.mjs <url> <dir> [--port=N]` plays THE CHEST: it stands at its own spot,
SPACE throws its lid back and opens the bag's screen headed CHEST, B opens
the same screen headed BAG, and decorating moves it while X is refused -
`docs/screens/vault-makeover/`.

`consoleRoom.mjs <test-mode build url> <dir> [--window=WxH | --device=small] [--starter=charmander] [--before | --moves]`
sits down at the console in THE BOLTHOLE, writes a name on the sheet, goes in
through the telly's glass and comes home, and fails when anything is off the
glass, cut off, over another or too small for a finger. `--moves` films the
telly playing to itself and the way in, `--before` a build from before 23 Dec
2026, when it was a page of rows.

`feedbackLetter.mjs <test-mode build url> <dir> [--window=WxH | --device=small] [--raid] [--before | --moves]`
writes a FEEDBACK letter as a player does, by key, pointer or finger: typed, said on to the tape, the
picture and the save left out and put back, the receipt read, and every ending it can come to. Nothing
it sends leaves the page. It fails on anything off the desk, cut off, under another or too small for a
finger; `--moves` films PIDGEY going, on the page's own clock held still between pictures
(`heldClock.mjs`, which `consoleRoom.mjs` films by too).

`consoleFilm.mjs <test-mode build url> <live build url> <dir> [--phone] [--only-film]`
films a go on the console in THE BOLTHOLE as it happens, with its sound: walks up
to the machine, plays PALLET BLOCKS, turns its sound off and on, leaves by QUIT
and walks away. It listens to the house and the game apart, and exits 1 if both
have a tune on at once, if the house's does not come back, or if their sound
settings part company. The live build wants `VITE_EPTW_MUSIC=on` while the
harbour's own music ships switched off.

`gameClip.mjs <cdp port> <url> <save.json> <dir> --room=game-corner --opens=pokemon-jump`
(or `--at=x:y --facing=dir` for a yard game: THE DIG, a board on THE PROMENADE)
records a harbour minigame from the thing that opens it - walks up, presses SPACE,
and keeps pressing at a reader's pace on a stepped loop - as `clip.webm`, its
frames and `play.json`, which says how long the press took to
reach the game with nothing over it. It is what the games contest's clips were
made with. `gamesStraightIn.mjs <cdp port> <url> <save.json> <dir> <scene key>` (the same
`--room`/`--opens` or `--at=x:y --facing=`) plays one from SPACE and holds each step: the
game standing ready with no list over it, P opening the list of who plays only when it has
another choice, ESC back to the game, the beat running out into play, the result card, and
PLAY on the list standing somebody else ready - `docs/screens/games-straight-in/`.

A raid ends back on the base's quay, not on a screen, so a driver that plays
two raids walks into Oak's Lab between them - `raid.mjs` does.

## The explorer run's kit, and a short cut to anything in the harbour

`?playtest` on the address goes straight into the explorer run (resumed if
there is one), with the kit `src/game/dev/playtestKit.ts` gives it: boxes of
Pokémon every harbour game is played with, and 5,000 tickets. The EXPLORER
BOARD on the lawn by the landing (`src/game/dev/playtestBoard.ts`) goes to any
room or part of the harbour, sets the hour, starts a new day and opens any
game, so a driver can click a `[data-board-row]` rather than walk.
`playtestKit.mjs <url> <dir>` plays all of it and fails on a broken promise.

## A half second, filmed

`feel/clip.mjs <build> <out> --moment=landing` plays the game to one moment and
films it at the speed a player sees it, 30ms a picture, by stepping the game's
own clock: a busy machine makes the same film as an idle one. It prints what a
step cost beside it. A moment is a file in `feel/moments/`, which gets the game
there and says when to start. `--device=portrait` and `--device=small` film a
phone (412x915, 375x667) and `--reduced` films a player who asked for less
motion. `--mash=150` is somebody tapping OK every so many ms all the way through, and
prints how long the raid's big moment was up for and which of them the save calls seen.

`feel/loop.mjs <out> <before frames> <after frames>` lays two of them side by
side as one loop, for a pull request.

A stepped film cannot say whether a moment is smooth. `--live` can: given the
game as it ships (`filmOnline.mjs --plain`), it leaves it on its own clock, times
the gap between every two frames and keeps what the browser showed. The machine
draws in software, so read its numbers beside the same moment of the build from
before, never alone.

A clip keeps the sounds the game asked for as well, in `sounds` in its
`<moment>.json`, and `npx vite-node tools/film/listen.mts -- --clip=<that file>`
says where in it there is nothing to hear. `--soundtrack` writes the music down with
them, in `<moment>-soundtrack.json`, for `tools/music/soundtrack.mjs` to play again. That plays it with the tunes of the
checkout it is run in, so a `--before` film's is run in `$RUNNER_TEMP/before`.

## Filmed on GitHub's machine, not this one

`filmOnline.mjs <driver> <out dir> [--before[=<commit>]] [--plain]` runs a driver
on a machine of GitHub's and puts its pictures in the folder asked for. It costs
this one nothing but the download, it is free because the repository is public,
and any number can be made at once: each gets back only what it started.

```bash
cat > "$SCRATCH/ember.sh" <<'FILM'
node tools/playtest/feel/clip.mjs "$FILM_BUILD" "$FILM_OUT/laptop" --moment=ember
node tools/playtest/feel/clip.mjs "$FILM_BUILD" "$FILM_OUT/phone" --moment=ember --device=small
FILM
git push                                              # it films what GitHub has
node tools/playtest/filmOnline.mjs "$SCRATCH/ember.sh" "$SCRATCH/ember" --before
```

- **What is filmed** is the commit this checkout stands on, into `after/`.
  `--before` films where the branch left `main` as well (`--before=<commit>` some
  other one) into `before/`, on a second machine, with the same driver and the
  branch's own tools. The build is `VITE_EPTW_TEST_MODE=pixels`; `--plain` is the
  game as it ships, for anything that has to run at real speed.
- **The driver** is a file. An `.sh` runs in the repository's root and finds
  `FILM_URL`, `FILM_BUILD`, `FILM_OUT` and `FILM_NAME` (`after` or `before`), so
  two lines run a driver that is already here. An `.mjs` is run as `node
  driver.mjs <url> <out dir> <name>`; kept outside the repository it imports the
  tools by their full path, as it would here.
- **A film that fails** says which step and the last forty lines of it, exits 1,
  and still hands back the pictures it had made.
- **A branch from before this was written** needs no merge. It runs `main`'s:
  `git show origin/main:tools/playtest/filmOnline.mjs > "$SCRATCH/filmOnline.mjs"`,
  then `node "$SCRATCH/filmOnline.mjs" ...` from the branch.
- **Everybody can read it**: the driver's text, its log and, for three days, its
  pictures. Nothing private goes in a driver, and it films only a commit you
  would run on your own computer.

**Every old driver at once:** `node tools/playtest/everyDriver.mjs <out dir>`
plays each driver here that needs only a page and a folder on the commit this
checkout stands on, nine machines side by side, and writes `table.txt`: what each
ended with, how long it took, and beside it the last words and last picture of
one that failed. A failure is a driver gone stale as often as a fault in the
game, so read its picture before either is changed. The live service is cut off
there, so a driver that needs it always fails.

It is `.github/workflows/film.yml`, started by hand and by nothing else, with the
same Chromium as `browser.mjs` finds here; a new one there is a new
`CHROME_VERSION`.

## Any map, any ending

A fresh save is offered one insertion, the Floodplain's front door. `deploy.mjs`
is the way in for every driver (`raid.mjs`, `tour.mjs`, `gridtour.mjs`, `whyHidden.mjs`),
and it goes the way a player does: the game writes its own save, `raidProgress`
is edited in it, the page is reloaded and the raid is deployed from the base
that save opens on - walking into Oak's Lab and clicking the insertion's own
row in the loadout.

- `--raids=N` - a save that has deployed N raids, every one home, so the next is
  raid N + 1: `--raids=5` is the first raid GIOVANNI, the hard hunter, keeps a
  district in (`hardHunterForRaid`). `hardHunter.mjs` plays that raid: it reads
  his patch, walks at him, and fights him with the best move or takes `--flee`
  (`--seed=1` lays him at THE CROSSING; `docs/screens/hard-hunter/`). `--again`
  hurts him, flees and is caught by him twice (`docs/screens/same-hunter-again/`).
- `--missions=N` - a save with the ladder's first N missions home and handed
  over (`MISSION_LADDER`), so the next is in hand and the portal's cloud lies over
  the harbour and Greystone Vale as far as N has not lifted it
  (`world/valeCloud.ts`): `--missions=0 --raids=1` is a raid held to Millbrook,
  `--missions=1 --raids=1` one with THE CROSSING open too. Without it a driver's
  save has the whole cloud gone.
- `--insertion=id` - `town-square`, `route-1`, `route-1-overlook`,
  `viridian-forest`, or a Floodplain drop-in. The save says the first contract
  is banked (which is what unlocks the other maps' front doors) and that the
  insertion has been stood on (which is what unlocks a drop-in).
- `--beaten=bossId,..` - those bosses are gone and their gates stand open:
  `--insertion=route-1-overlook --beaten=overlook-warden`.
- `--opened=gateId,..` - field-move doors already worked open, the other half of
  a save's door state (`world/gates.ts`): `--opened=forest-coppice-ride` deploys
  into a wood somebody has already cut, with a party that could not have cut it.
- `--stash=itemId[:n],..` - puts something in the vault. It is the only way to
  pack anything a fresh save does not own - an HM off Bill's table, say,
  which is the key to a field-move door - because `--pack` can only reach what
  the loadout is offering.
- `--completed=contractId,..` - those contracts are banked, so the board deals
  the next one: `--completed=survey-the-braid` puts the cordon ledger on Pallet
  Town and the warden's resupply on Viridian Forest.
- `--hp=N` - the team came home with no more than N HP each.
- `--level=N` - the team is at level N, with the moves that level knows. A boss
  is a fight a fresh starter cannot win (`tools/trainers/report.mts` prints how
  unwinnable), so this is how a driver gets to what is behind one:
  `--insertion=town-square --level=20 --fight`.
- `--team=speciesId:level,..` - more Pokemon in the vault beside the starter, and
  every one of them added to the raid party. Nothing else here deploys with two,
  and a double battle needs two: the engine refuses the second slot when the
  player has nobody for it, so a driver with one Pokemon plays WARDEN HOLT as a
  single battle and never sees the thing it was sent to look at.
- `--starter=Charmander` - which of the three balls Oak brings to the rail is taken. Anything
  measured per starter needs it; the default is Bulbasaur.
- `--stash=itemId[:n],..` - a player who has banked supplies, written into the
  save's vault before the lobby opens. The loadout's stepper cannot pack more
  than the vault holds, so this is what makes a pack filled to its **last
  square** reachable - which is the only state the pack-full refusals happen in.
- `--pack=itemId[:n],..` - packs exactly `n` stacks of a supply at BAG,
  which the hall's rack opens: BACKSPACE on it in the bag down to none, then
  ENTER on it in the chest once a stack. **The stash's medicine is packed by
  default** (`DeploymentFlow.packMedicine`, up to half the pack), so a driver
  that clicks through deploys with the vault's Potions, and `--pack=potion:0` is
  how a raid goes out with none.
- `--secure=species,..` or `--secure=bag` - takes the RESCUE detour on the way
  out and has it keep that friend, or what heals in the bag, by the arrows and
  SPACE, failing if they would not go up. Room left empty there keeps the first
  find that fits (`src/game/run/firstLootKept.ts`), which nobody chooses.

`raid.mjs` has four more. `--read=itemId` reads a disc in the raid's own bag -
the only place a machine is ever used - to the first party Pokemon FireRed lets
read it, answering the move chooser by giving up the first move where the
moveset is full. `--open=LABEL` works a **field-move door** (`--open=coppice-ride`,
`--open=shoal-crossing`): it walks to a tile beside the door, turns into it and
presses the interact key, and prints what the door said and whether the save
recorded it. Both run before the waypoints, because a disc and a door are
preparation for the walk rather than part of it - `--read=hm01-cut --open=coppice-ride
--work=coppicer` is the whole of a field move, played. `--work=LABEL` (`--work=sluice-wheel`) works a landmark
before leaving - stood on where it is ground, faced and worked with the interact
key where it is not - which is the only way an exit a landmark opens is ever
left by: `--insertion=town-square --work=sluice-wheel --exit=west-culvert`. A
landmark with a cache opens a search (`src/game/world/cacheSearch.ts`): the driver
lets it run to the end, takes everything with the interact key and prints how much
clock it took, and with `--shot` photographs it mid-search (`-searching.png`) and
searched (`-searched.png`); `--work=heron-hide` on Greystone Vale is a two-piece one.
`--via=x:y,x:y` walks through those tiles first, in order, for a walk that is not
to anything - the way along a reveal, which an exit once stood in.
`--grab=itemId,..` walks to every piece of that item **this** raid laid, read off
the run plan: a map's authored loot position is only a fallback, so nothing else
can send a driver to a thing on the ground. With `--shot` it photographs the thing
still on the ground (`-<itemId>-ground.png`), the pack once it is in
(`-bag.png`) and the map with it in hand (`-carried.png`), the compass turned to
the road home; `--carry-to=x:y` walks there first, to the fork where two roads
home part, say (`docs/screens/mission-walk-guards/`).
`--fight` stays in every fight instead of running from the wild ones.

`raid.mjs --arrange` lays the pack out by hand in the middle of the raid, its
first piece carried by a real mouse to the last free square - and prints what the save was left holding when the raid ended. It is the
only thing that plays the whole promise a laid-out pack makes: arranged in the
field, carried through every fight, and still that way next time.
`packArrange.mjs <url> <out dir> [--plain]` is the other end of it, at base:
the bag at the rack laid out by pointer drag and turned with R, carried into a
raid and read back there. Both are
how Olly's case of 2026-09-20 is walked rather than reasoned about.

`packFull.mjs <url> <out dir>` is the pack filled to its last square and walked
into each refusal that fullness causes: the catch a fight has to make room for
(`--drop`, the default, or `--keep`), the ground loot that will not go in
(`--loot`) and the gift the giver holds on to (`--gift`). `--potions=` and
`--balls=` are what fills the pack, `--plain` is the real-speed pass on a plain
URL. It is the only driver that reaches any of them, because a full pack needs a
vault that could fill it (`--stash`) and then a wild fight to be standing in.

`staleTab.mjs <url> [--shot=path.png]` is two tabs on one save:
TEAM left open in one while the other deploys a raid, then ENTER
pressed on the partner in the stale one. It fails if the stale tab wrote over the
raid the other recorded, or did not say the partner is out on it.
With `--title` it is the title left open while the other tab starts a game: NEW GAME
pressed there (`--mouse` clicks it) must leave the save letter for letter, turn the
menu to CONTINUE, and not go down as a button that was taken does.

`raidResume.mjs <url> [--shot=dir]` plays a raid surviving its page
(`src/game/run/raidResume.ts`): a reload mid-walk is the same tile, clock and
pack; mid-fight, the same fight as the last turn left it; after the turn that
lost it, the wipe; twice in a row, still held; and a second tab takes up
nothing the first is playing. `abandonRaid.mjs` plays the raid that cannot be
taken up, with storage refusing its record (`NO_RAID_RESUME` in `deploy.mjs`),
and so does `pokedexMet.mjs`. `docs/screens/raid-survives-reload/` is what
`--shot` photographs.
`jumpCutOff.mjs <build url> <out dir> [--device=portrait|small] [--ways=closed,reload,crash,locked]`
loses the page during the jump itself, at the rail, in the hop and in the fall,
and wants them to come down where they were falling to with everything they packed.

`twoTabRaid.mjs <test-mode build url> <out dir> [--port=N] [--before] [--frozen] [--title [--device=laptop|portrait|small]]`
is the other two-tab case: a fresh second tab, whose copy of the save is
current, at the base while a raid is out in the first. It leaves the deployed
Pidgey at the Day-Care and takes the deployed Charmander's Leftovers at BILL'S
PC, then runs tab A's clock out, and fails if the base touched either or the
wipe did not take the Pidgey. `--frozen` freezes tab A mid-raid instead, lets
tab B take the raid up (`run/raidResume.ts`) and then walks tab A out; nothing
may be banked and tab B's raid must still be out. `--title` only looks at tab
B's title, which has to say the raid is on in another tab until that tab closes.
`--before` reports what a build without the fix does rather than failing. A
plain build asks a name on the title, which it answers LATER.
`docs/screens/two-tab-raid/` is what it photographs.

`rimRefusal.mjs <url> <out dir>` is two tabs on one save too: one raiding, the
other pressing JUMP at the pit's edge. It fails unless the box says why, with
nothing of the jump left up behind it, and the edge can be stepped up to again.
The friend drivers (`friendRaid`, `friendHunter`, `friendTalk`, `friendBoss`,
`friendLoot`, `friendFollowers`, `knocking`) start from `friendTabs.mjs`;
`friendLoot.mjs --keep-going` says each fault and plays on, to photograph an old
build, and `friendFollowers.mjs` always does: each friend's lead walking at
their heel on the other's screen, and gone once their party faints
(`docs/screens/raid-friend-followers/`). `friendLanding.mjs <pixels test-mode
build url> <dir> [--jo=portrait|small] [--apart] [--film]` is SAM on a laptop
and JO on a phone, a save each in one browser, going over the edge together (or
JO after SAM): it fails unless they come down side by side and each sees the
other at once, and `--film` keeps every frame of both screens. On a loaded machine the stand-in
forgets a tab it has not heard from for four seconds while the watchdog pauses
the browser for ten, so a friend can blink out between a read and a picture:
give the drivers `EPTW_WAIT_MS=60000`, which `friendTabs.mjs`'s own waits now
honour too.

`friendReload.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small]`
reloads JO's page in the middle of a raid with SAM - on the map, in a fight, and
once SAM has gone for good - and fails unless JO is back in the room, both are
told, and SAM sees JO before JO has taken a step
(`docs/screens/back-with-a-friend/`). It and `friendLanding.mjs` start from the
same two players at the pit's edge (`samAndJo.mjs`).

`goAgain.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small]
[--sam=portrait|small] [--ends=home|lost] [--board]` plays a raid together, ends
JO's and then SAM's, walks both back to the pit, and fails unless they are in one
new room there with nothing typed, and come down side by side again. With
`--board` JO waits on the starting blocks and the new code comes in on them.

`friendAims.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small]
[--sam=portrait|small]` puts SAM in free roam and JO on THE BOLTHOLE KEY in one
room, and fails unless SAM's pit opens on JO's light, with JO's name by it, and
they come down side by side.

`friendWords.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small]`
has SAM say OVER HERE! and JO answer with SAY and the big OK, and fails unless
everything of SAM's on JO's phone is as big as the clock.

`friendGoes.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small]
[--ends=home|lost]` puts JO's phone to sleep beside SAM and wakes it, and then ends
JO's raid at a way out or by the clock: SAM must be told each for what it is, and
see it (`docs/screens/how-a-friend-goes/`).

`friendOk.mjs <pixels test-mode build url> <out dir> [--jo=portrait|small]` presses
OK in a raid room somebody has only just got into, on a phone and on a laptop, alone in
it and with a friend, and fails if it takes them out again (`docs/screens/lets-go/`).

`firstHour.mjs <url> [out dir]` prints the first lines a new player meets: where
the starter screen's cursor starts (a card, never CONFIRM), and two trainer
fights in the rain against a Splashing Swift Swim Magikarp - each weather
ability said once, "But nothing happened!", and "MAYA sent out PIKACHU!".

`teachShots.mjs <url> <out dir> [--window=WxH] [--hover-check]` reads TM13 Ice
Beam in the raid's pack to a party that answers it every way a disc can be
answered - cannot learn it, a free slot, knows it, four moves known - and
photographs the teaching screen, a card chosen, the move chooser and a move
marked to forget. `--hover-check` fails if resting the pointer on a card or a
move moves the cursor, which is the rule those two screens are held to
(`src/game/ui/pointerPreview.ts`) - `docs/screens/teach-a-move/`.

Nobody chooses the other two endings, so they are reached sideways. The clock
runs out on a driver sent to an exit that will not open - `--exit='RADIO EXIT'`
with no `--work` stands beside it for the whole five minutes (stepped, that is
ten seconds). The last Pokemon is lost by `--hp=1 --fight`. Either way the
driver reads the defeat's beats through, waits for the report, and goes back to
base, so every run ends on the lobby it would start the next raid from.

Three things to know before believing a run. **The hunter only moves when the
player does** - it takes `aggressionStepsPerPlayerStep` of a step for every step
the player takes, spent in `WorldScene.advanceStep` - so a driver that stands
still to be caught will never be caught, and will report a hunter that closes to
three tiles and stops. A landmark is worked by walking over
it, so an exit is only sealed for a driver whose road does not cross its
landmark: check that the road a driver takes does not cross the landmark before
believing it met the exit sealed. And the dev server reloads the page whenever anyone saves a
file under `src/`, which takes the raid with it - `raid.mjs` says so rather than
failing somewhere odd. With another worker editing, play the real-speed pass
against a snapshot: `npx vite build --outDir "$SCRATCH/dist"` (no
`VITE_EPTW_TEST_MODE`: that build is in test mode at every URL), served under
the Pages subpath it is built for ('Idle costs the machine' below) - `vite preview`
serves it at the root, where the page finds no script and the driver times out
waiting for a title that never comes.

`frameShots.mjs <test-mode build url> <dir> [--sizes=WxH[@dpr],...] [--raid]`
photographs the title and the harbour yard at the window sizes players bring
(2560x1440, 1920x1080, 1366x768, 1280x800, and a phone each way by default),
resizing one browser with the device metrics, and plays FULL SCREEN by its tile
and by ALT ENTER, in and out, at the first two sizes
(`display/stageFrame.ts`, `display/fullScreen.ts`, `docs/screens/fullscreen-frame/`).
Shrinking a 3440-wide window straight to a phone left the headless page laid
out for the wide one; take a phone picture in its own run.

`clippedWords.mjs` is a helper, not a driver: `clippedWords(selector)` is an expression for `page.evaluate` that names every run of text inside the element that a box clipping its overflow cuts part-way across ("THE CLASSIC LO", "+22 AT BAS"). `boutique.mjs` fails on what it names; a new screen's driver can ask it too (`docs/screens/cut-words/`).

`paleWords.mjs` stands beside it: `paleWords(selector)` names every word, and every tick or cross cut out of a flat colour, under 3 to 1 against the colour it stands on. `menusAudit.mjs`, `boutique.mjs`, `lossFrames.mjs` and `resultMoment.mjs` fail on what it names; words over a picture or a canvas it leaves out, so a clean run is no word on those (`docs/screens/too-pale/`). `EPTW_PALE_WORDS=1` in front of any other driver asks it of every picture `page.screenshot` takes, and fails the run on what it names.

`bag.mjs <test-mode build url> <dir> [after|before] [--at=third,twentieth,rich] [--sizes=1280x720,portrait,small] [--flight]` stands at the rack in the Arena's kit room on a save that far on and packs the bag, by key or - on a phone - by finger alone: everything to press on the screen and a fingertip big, no word cut, one press putting a thing where it was drawn pale with nothing else moving, and back; the arrows never leaving the things; a full bag saying so; another pack on with one press; the chest's pages; TEAM and RESCUE a press away; all of it there after a reload; and what stays home in THE CHEST alone. `--flight` films one thing hopping in. `rescue.mjs` below and this share `hallScreens.mjs`, which stands a page in the hall (`docs/screens/bag/`).

`team.mjs <test-mode build url> <dir> [after|before] [--at=lone,third,twentieth,rich] [--sizes=1280x720,portrait,small,landscape] [--hop]` stands at the bench in the Arena's kit room on a save that far on and chooses who comes, by key or - on a phone - by finger alone: everybody can be pressed, a fingertip big, with nobody's box over anybody else's; one press brings them along to the place they were drawn pale on and writes it down with nobody else at home moved, and the next sends them back to their own place; L puts them first; with the bench full they are held up over who they would go in for; somebody fainted will not come and the foot says why; E brings them up close; the lawn turns its pages; something is given and taken back; BAG and RESCUE are a press away; the garden at THE CHEST; and all of it there after a reload. `--hop` films somebody coming along (`docs/screens/team/`).

`rescue.mjs <test-mode build url> <dir> [after|before] [--at=lone,second,third,twentieth,full] [--sizes=1280x720,portrait,small] [--hop]` stands at RESCUE in the Arena's kit room on a save that far on and chooses who comes home whatever happens, by key or - on a phone - by finger alone: everything to press is a fingertip big and on the screen, one press puts a friend up on the cap and it is written down, another takes its place, somebody too big slides off, a friend is dragged up and down, TEAM and BAG open and come back with the X and the big button still under the same thumb (and nothing in the frame of the three moved by a pixel, but on a phone on its side), and it is all there after a reload. `--at=lone` has no RESCUE to open, and `--at=second` photographs its board being hung up, a step at a time (`docs/screens/second-friend/`). `--hop` films a friend going up. The saves are quickest side by side, one `--at` each (`docs/screens/rescue/`).

`workshop.mjs <test-mode build url> <dir> [after|before] [--at=first,nothing,partway,ready,standing,all] [--sizes=1280x720,portrait,small] [--knocks]` stands before BROCK'S PLANS in his room with that many parts and machines and opens his workshop, by key or - on a phone - by finger alone: all seven can be turned to, a fingertip big, over no other and with no word cut; one that cannot be built goes nowhere and spends nothing, and what it is short of jumps; one that can goes out into the yard, spends nothing until it is put down, and with BACK is come back to; it hangs in its colours after, with MOVE for its press; the way out is his room where they stood; and the X, and on a laptop the big button, are where BAG has them. A phone keeps OK and BACK on the glass, with nothing under them. `first` is the day BROCK's crate comes home: full, built by one press, and never full again. `--knocks` films BROCK coming over and knocking parts in (`docs/screens/workshop/`).

`billShop.mjs <test-mode build url> <dir> [after|before] [--at=first,short,full] [--sizes=1280x720,portrait,small] [--moves]` stands before BILL'S LIST with that much money and opens his shop, by key or - on a phone - by finger alone: every thing on his counter can be turned to and is in his hands, a fingertip big, over nothing else and with no word cut; what there is no money for spends nothing; BUY only holds it out, a double press buys nothing, BACK spends nothing, and PAY buys one that is in the bag; a trade is asked twice too and is off the counter once struck; and the way out is his room where they stood. `--moves` films a thing going up into his hands and down into the bag, on a page opened with `menumotion` (`docs/screens/bill-shop/`).

`overTheShoulder.mjs <test-mode build url> <dir> [--at=first,offer,third,twentieth,lone] [--sizes=1280x720,small,portrait,narrow] [--save=<save.json>] [--hour=13] [--quick] [--through] [--far] [--port=N]` plays the moment before a jump on a save that far on, or on somebody's own (`src/game/save/realSave.*.fixture.json`), at each window, by key or - on a phone - by finger alone: a mash of the press that opened it jumps nowhere, every way in, job and sky goes round and back, the way back is one step out of the gate, and a rested press lands on the way in chosen; `--through` films it on to the ground and holds that only the landing's own drop moves the raid's view, and `--far` (with `--at=twentieth`) goes up to it by the telescope: the way in farthest away is picked through the glass with a move waiting to be asked about, and it is still the one at the edge, after a step back, and where they land (`docs/screens/over-the-shoulder/`). `deploy.mjs` has the pieces for any other driver: `atTheEdge`, `edgeShows`, `landOn` and `goOver`.

`lookBubble.mjs <test-mode build dir> <dir> [--port=N] [--window=WxH] [--before] [--shots]` lands on Mill Square. From nine tiles it holds L, has every townsperson in reach say every one of their lines, and fails any bubble seated over a caption on the screen (`docs/screens/cut-words/`).

`quietRide.mjs <pixels test-mode build url> <dir> [--phone] [--before]` stands by the rides home at CHARCOAL TRACK and LOW WATER STAIR with the compass on each, listens for thirty seconds, and fails anything said by somebody there - or nothing said, once the compass is off it (`docs/screens/quiet-by-the-ride/`).

`lookAnswer.mjs <test-mode build url> <dir> [--device=small|iphone] [--before]` taps the pad's LOOK in the harbour and in a raid, once on open ground with nothing named on the screen, which must be answered and the answer gone when the glance is over, and once beside something with a name, which must be named and nothing else said (`docs/screens/look-answer/`).

`tabClear.mjs <test-mode build url> <dir> [--port=N] [--windows=WxH,..] [--before]` measures the canvas, the FEEDBACK tab, TEAM, FAVOURS and BAG in the harbour at four window sizes, and photographs the harbour with the tab. It fails where the tab overlaps the game, its words run past the tab's ends over the harbour or over a screen (where the small windows' corner tabs stand), the tab stands on a screen's words, or a screen's edges are not the game's (`docs/screens/tab-clear/`, `docs/screens/feedback-tab-case/`, `docs/screens/feedback-plz/`).

`pokedexShots.mjs <test-mode build url> <dir> [--window=WxH] [--before]` photographs
THE POKéDEX on a save 37 kinds in (21 more only met, two shinies, a legend), walks
all 151 tiles by arrow key, opens a page by ENTER, turns it by LEFT and RIGHT, goes
back by ESC and BACKSPACE, asks an empty ball for a page it does not have, closes
by X and opens it again from Oak's PC, and prints the glance measure
(`docs/screens/pokedex/`); `--before` drives a build of `main` from before it had a
screen. It waits for the screen's own cursor to land before moving it: a screen
places its cursor a frame after it is drawn, and a driver that focuses first is
overruled. `pokedexMet.mjs <test-mode build url> <dir>` plays the save rule the
pictures cannot show: a wild Snorlax appears on a raid, the save holds it as met
before a move is chosen, and it is still met - its tile a shape - after the page is
loaded again and the raid abandoned.

(BILL'S PC's own walk, `stashShots.mjs`, went with its screen: everything it
held is THE CHEST's, which `chest.mjs` and `team.mjs` play.)

`resultShots.mjs <test-mode build url> <dir> [--window=WxH] [--before] [--port=CDP port]` opens
the raid's result screen straight from the title on a report it makes (walked out
with a haul, lost, and settled in another window), photographs each and prints the
glance measure: a raid played to its end only to photograph its last screen is minutes
of a loaded box. A raid that got out opens on its stage, so its full report is opened
from there with L, as a player opens it. It fails a list whose first entry - a row or a
tile - is under MORE.

`tippedOut.mjs <test-mode build url> <dir> [after|before] [--at=first,good,big,bare,last]
[--sizes=1280x720,portrait,small] [--moves]` plays that full report, the bag tipped out on
the floor of THE RAID ARENA, on reports it makes: everything on the screen and clear of
everything else, a fingertip big on a phone, what somebody asked for stamped, every thing
and everybody reached by the arrows and named in the foot, and one press on from anywhere.
`--moves` photographs the bag landing and the things coming out of it.

`learnAMove.mjs <test-mode build url> <dir> [--window=WxH | --device=portrait|small|landscape]
[--machine] [--before]` plays a fifth move and which of the four to forget for it, asked by a
PIKACHU's level at the end of a real fight on a raid, or with `--machine` by a disc read in the
raid's bag: everything on the glass and its words whole, presses made on the run answering
nothing, one press changing the two about, another one looked at or ESC putting them back, a
tap never forgetting, and only FORGET forgetting. A robot that is asked in passing answers with
`forgetMove.mjs`.

`menuShots.mjs <url> <dir> [--window=1920x950] [--raid] [--resize] [--scrollbars]`
photographs every DOM screen at a real window size and prints, per scrolling
pane, how many rows it holds and how many of them a player can actually see -
the number the menus-against-the-window change (`src/game/display/menuStage.ts`)
is judged by. It fails the run on a row cut through its waist, anything drawn
outside its screen, a scrollbar down the side of the browser, a game pixel that
is not a whole number of screen pixels, a screen standing on half of one, or a
picture drawn at anything but a whole multiple of its own size. What escaped is
named with the first of its text, because a class name alone never said which of
five `SPAN`s it was. `--raid` adds
the three screens only reachable inside a raid, `--resize` drags one screen
through every window size without reloading, and `--scrollbars` gives Chromium
its scrollbars back so a pane's own track can be seen.

`cameHome.mjs <url> <dir> [--phone=portrait|small|laptop] [--missions=1,2] [--reward]` comes home with each
mission's thing and says how much of the place won back was in the picture as they got their
feet back, and fails where the view leaves the player (`docs/screens/feet-at-once/`); `--reward` pictures
the line that says what whoever wanted it gave, on the walk before the piece comes home (`docs/screens/paid-every-time/`).

`newPhoneThree.mjs <url> <dir> [--device=portrait|small|laptop]` plays three things a new
phone player tripped on: BROCK's screen with nothing put by, TEAM at the pit while the team is
up, and BACK over a bag being searched (`docs/screens/new-phone-three/`).

`interior.mjs <url> [out dir] [--interior=id]` walks in and out of a roofed
place (`src/game/world/interiors.ts`) and reports the four things about one that
are the scene rather than the map: the lid comes off and goes back on, a hunter
outside is hunting a sighting that is no longer true, a hunter standing in the
cave with you is not fooled by it, and with one mouth blocked the other is still
there. `docs/screens/interiors/` is what it photographs. **A lid is a tween, and
Phaser advances a tween on the real clock** rather than on the game time a
stepped frame hands it, so a stepped check has to step several seconds' worth of
frames before reading an alpha - the same thing the battle screen's HP bars do.

`buildingInside.mjs <url> [out dir] [--inside=press-house] [--port=N]` walks
into a building on a shipped map by one door and out by the other
(`src/game/world/buildingInsides.ts`): pressing up into the door goes through it
onto the room's mat, the hunter outside walks to the doorstep instead of to the
player, and stepping off the other mat comes out of the other building, seen
again. It clears the save first, so it can be pointed at an attached browser
that has run it before. `docs/screens/building-insides/` is what it photographs.

`worldAnchors.mjs <url> [--window=WxH]` prints the canvas box, the stage, the
dialogue box and every caption the world has on screen, so the one thing the two
boxes must never change - where anything anchored to a tile sits - is diffed
rather than eyeballed.

`raid.mjs --progress=path.json` writes what a raid left in the record at base,
survey included, and `tools/tileset/minimap.mts --survey=` draws the ground it
walked big enough to criticise without a browser. `--save-out=path.json` keeps
the whole save the raid banked, which is what a taught move or anything else
that has to survive a load is checked against: seed it back and CONTINUE from
the title.

`makerCollisions.mjs <url> <dir> [--attach=PORT] [--case=a,b] [--before]` puts
one thing where another already is, in the real map maker, for every pair of
kinds: a Gym dropped on a wood, a house on a house, on clutter, on a berry tree,
in water or with its door on a pond, a berry tree on a roof or boxed in, a stroke
of water across a house, and the rest (`maker/placement.ts`). Each case shoots
the ghost before the click and the map after it, and passes or fails on what the
map holds. The check list of a map made before the rules is clicked and pressed
Enter on, to be taken to its tiles. `--before` only photographs, for a build of
an older commit; `--attach` drives a browser somebody else started.
`makerCollisionSheets.mjs <before dir> <after dir> <out dir>` puts each case's
shots from the two builds into one picture: `docs/screens/maker-collisions/`.

`phrasesPlayed.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH]` plays
THE HARBOUR's T phrases where a player trips over them: tapped mid-step, a row clicked
in the great hall, the partner's note beside the bubble, and every door's name from
its own step with regulars about.

`partnerPlace.mjs <test-mode build url> <out dir> [--port=N]` plays the partner's own
place beside the secure container (`DeploymentFlow.partnerOnRaid`) where the hunt of
11 Nov 2026 found an evolved partner deleted: a Charmeleon partner and a level-6 Rattata
with no locker built, through the rim, the raid's pack and a raid lost to the
clock, and reads the save after. `docs/screens/partner-place/`.

`packDown.mjs <test-mode build url> <out dir> [--window=WxH | --device=portrait] [--alone] [--grass] [--insertion=id] [--before]`
plays PACK and TEAM on a raid, the bag put down open with the team round it, by keys or by finger: a POTION
in three presses with the clock and every hunter where they were, a thing put down and had back, somebody
sent out first, a look close up. `docs/screens/pack-down/`.

`raidPackFixes.mjs <test-mode build url> [out dir] [--attach=PORT]` plays the raid pack's
small fixes on Greystone Vale: X drops a Potion, it lies on the tile and comes
back by stepping on it, a disc says what it teaches, and
reading TM39 plays the two-second moment. `docs/screens/raid-pack-fixes/`.

`menuDrag.mjs <test-mode build url> <out dir> [--port=N] [--window=WxH] [--screens=team,arena,games,daycare,trader,moves,yard,prizes,pack,use,search]` (every screen when left out)
plays the one mouse rule (hover to look, press-drag-release to move, a release leaves
nothing carried, a click moves nothing) with Chrome's own mouse: `team` is TEAM, `arena` the Battle Arena counter, `games` the harbour games' lists of who plays, `daycare` and `trader` hand a Pokémon over in the harbour, `moves` drags a new move onto the one it replaces, `yard` drags a build between its places, `prizes` double-clicks a prize;
`pack` is PACK on a raid, its squares and the ground in front of it; `use` drags its things onto the team round it, and one of the team to the front; `search` drags a cache's piece onto PACK. `docs/screens/menu-drag/`.

## On a phone

`phone.mjs <test-mode build url> <dir> --device=portrait|landscape|iphone|small|narrow|tablet|desktop
[--save=file.json] [--steps=file.json]` opens the game as a phone sees it: a
mobile viewport at the phone's own pixel ratio (`DEVICES`: a 412x915 Android at
2.625, the same on its side, a 390x844 iPhone at 3, a 375x667 iPhone at 2, a 360x740 Android at 3 - `narrow`, the narrowest), `(pointer: coarse)`, and
real touches through `Input.dispatchTouchEvent`. A step is `{ "tap": [x, y] }`,
`{ "touch": "selector" }`, `{ "hold": [x, y, ms] }`, `{ "key": "Space" }`,
`{ "wait": ms }`, `{ "eval": "js" }` or `{ "shot": "name" }`; `emulateDevice`,
`touchTap` and `centreOf` are exported for a driver of its own.
`roomTaps.mjs <test-mode build url> <dir> [--device=iphone|small|narrow] [--only=room,room,raid] [--before]` plays every room of the base by finger alone: something in each tapped and wanted to answer, then its mat, staircase or arch tapped and wanted to let the player out, then the mat of a raid's POKéMON CENTER. The rooms are the doors' own and whatever their stairs lead to, so a new room is played without being named; it fails if one ignores a finger (`docs/screens/room-taps/`).

`boxTaps.mjs <test-mode pixels build url> <dir> [--device=iphone|small|iphone-landscape] [--before]` reads somebody to the end by finger on one spot of open floor, in a room and in a raid, taps that spot once more at the same pace and wants the player where they stood, then taps a moment later and wants them walking there; and taps NOT NOW twice at a question that leaves nothing on the screen (`src/game/input/tapRun.ts`).

`clockGrows.mjs <test-mode build url> <out dir> <name> [--phone=portrait|small]` plays the landing of a save's second raid and of its third, and pictures the third as its clock winds itself up from 2:30 to 5:00 (`docs/screens/clock-grows/`). It steps the loop, so every picture is of a known moment.

`labelTaps.mjs <test-mode build url> <dir> [--device=iphone|small|narrow] [--before]` taps the keys the game draws on itself, by real touches on a phone: LOOK DOWN at THE RAID ARENA's rail, BACK on the coin telescope, "stop" and "leave" on POKéMON JUMP, and the ring of a second raid's landing. It fails if one does not do what it says (`docs/screens/label-taps/`). A phone must be emulated before the page opens: Phaser listens for touches only on a page that had them when it started, and a driver that turns them on later is ignored without a word.

`tapToWalk.mjs <build url> <dir> [--device=portrait|desktop-touch] [--port=N] [--only=raid|harbour]` plays a fresh save by finger in the yard, THE RAID ARENA's hall and a first raid: a spot round something tapped and walked to, a spot nobody can get to refused with the red cross, the pad pressed against a walk, and on a desktop window a mouse click on the ground that must walk nobody; run it at real speed on a plain build and on `main`'s for the before pictures (`docs/screens/tap-to-walk/`). A driver tapping the world waits for the camera to stop (it leads the way the player faces) and makes one touch first, because the first touch after a key puts the game in touch play and the view moves under the finger; a picture of the moment of a tap sleeps Phaser's own loop (`game.loop.sleep()`) while it is taken, which works in any build.

`tapThePit.mjs <test-mode build url> <dir> [--device=portrait|small|desktop] [--ways=<id>,<id>]` taps THE RAID ARENA's gate, the pit beside it and the light of a way in from the hall's door, and says where each walked the player (`docs/screens/tap-the-pit/`).

`tapInstruments.mjs <test-mode build url> <dir> [--device=name]` plays a new save's first raid by finger on a phone held sideways (740x360 by default) and taps the clock and then the compass where the HUD seated them: neither may walk the player, nor draw a ring or a cross (`RaidHud.holds`; `docs/screens/tap-instruments/`).

`compassOverFigure.mjs <pixels test-mode build url> <dir> [--device=portrait|window|...]` plays a new save's first raid on an upright phone (or a 1280x720 window with `--device=window`) and stands the player on walkable ground that brings a townsperson out under the compass's dial, the camera worked out rather than stood on, so no exit or trainer is set off on the way. It reads the person's own ink off their frame and fails if any pixel of the dial or its plate lands on it, with a picture of the screen and of the corner four times over (`docs/screens/compass-over-figure/`).

`townspersonGivesWay.mjs <pixels test-mode build url> <dir> [--device=window|portrait|...]` plays a new save's first raid in a 1280x720 window (or on a phone) and stands the player just above NAN BIRCH, in MILLBROOK's one gap between the green's tree and its bench, then holds DOWN a frame at a time. It passes once the player is below her tile and fails if three seconds of DOWN leave them above it, with a picture as they push and one after (`docs/screens/townsperson-gives-way/`).

`stubStep.mjs <pixels test-mode build url> <dir> [--device=portrait|window|...]` plays a new save's first raid in THE WEST BANK, photographs the small stump Rosa was stopped by (134,165) from two tiles south, then stands the player on the tile south of it and presses up once, the frames stepped by hand. It reads the stump's ink off the tile the game draws there: PASS when the step is refused and the stump fills most of its tile, FAIL otherwise (`docs/screens/small-stumps/`).

`phoneTour.mjs <url> <dir> --device=...` photographs every screen the touch pad
changes - the title, the harbour, BAG and TEAM opened from the pad,
a raid and its pack, DROP pressed, and a fight out of the raid with its tray - pressing everything after the deploy with a finger.
`minigameTouch.mjs <test-mode build url> <dir> [--phone=portrait|landscape|small] [--before]` opens POKéMON JUMP on a phone from a new save, reads the plate and the touch pad's keys, taps WHO PLAYS and fails unless the list of who jumps opens; `--before` only reads (`docs/screens/minigame-who-plays-touch/`).
`harbourNoticeTouch.mjs <test-mode build url> <dir> [--phone=portrait|landscape|small] [--before]` puts the harbour board's LOOK notice in the dialogue box on a phone and photographs it, with `--before` for its old "Hold L" (`docs/screens/harbour-notice-touch/`).
`libraryBookTouch.mjs <test-mode build url> <dir> [--phone=portrait|landscape|small] [--before]` opens THE GREAT LIBRARY's golden book on a phone and fails a pad still offering the harbour's keys under it, or a hint asking a phone to click (`docs/screens/library-book-touch/`).
`cornersTouch.mjs <test-mode build url> <dir> [portrait|narrow|small|landscape]` opens SETTINGS and FEEDBACK from the corner buttons on a phone, from a new save, and photographs each with the keys line it says (`docs/screens/feedback-tab-touch/`).
`hurtPartner.mjs <pixels test-mode build url> <dir> [--only=raid,both,potion,harbour] [--starter=Name] [--phone] [--before] [--still]` walks the same road with the partner well, hurt and spent, has Oak ring while it is hurt so both keys are lit, gives it a Potion out of the pack, and walks it round the harbour; it films each and fails one that does not fall behind, does not come up again, slows the player or puts up a box (`docs/screens/hurt-partner/`).
`phonePause.mjs <plain build url> <dir>` hides a raid's page as a phone does going
to another app, photographs the pause plate and taps OK to play on; it needs a
build that is not in test mode, which never pauses.

## The stranger's memory test

Whether a map reads as places is not something its author can judge: they know
where everything is. `gridtour.mjs <url> <out dir> --insertion=id` tiles a map
with playable-view frames knowing nothing about it, and the frames go - once
each, in order - to someone who has read nothing else: a fresh agent told to
open no other file and to draw the map from memory afterwards. Compare the
sketch with `tools/tileset/renderMap.mts`. What comes back placed is what holds
an object of its own; what comes back as "the same as everywhere else" is a
name plate over nothing. `whyHidden.mjs` answers the other half - a thing the
stranger saw and could not name.

## Idle costs the machine, so do not idle live

- Thinking or editing with a game page open: `pauseLoop()` (or never resume -
  drive the whole check with `stepFrames`).
- `page.freeze()` / `page.thaw()` stop a page outright and keep its state, but
  only on a **built** game: Vite's dev client reloads a page whose socket went
  quiet, so a frozen dev page thaws as a fresh load. `freeze()` refuses there.
  A build is `VITE_EPTW_TEST_MODE=1 npx vite build --outDir "$SCRATCH/dist"`,
  served under the Pages subpath it is built for (`vite.config.ts`), which
  `vite preview` does not do - copy it into `$SCRATCH/root/escape-from-pallet-town-web/`
  and serve `$SCRATCH/root` (`python3 -m http.server "$FREE_PORT"`), then open
  `/escape-from-pallet-town-web/?testmode=1`.
- Logic checks run in `LOGIC_WINDOW` (400x256, 1x zoom); `PIXEL_WINDOW` is 3x
  and nine times the pixels, for screenshots only.
- Close the browser and stop the dev server when the session ends.
- A driver's `page.waitFor` gives up after 15 seconds unless the call names its
  own wait. On a loaded machine whose watchdog pauses the browser ten seconds
  at a time, `EPTW_WAIT_MS=60000` raises that default for every call that does
  not, without editing the driver.

## Memory: photograph a build, not the dev server

A browser's memory is its PSS summed over the process group
(`/proc/<pid>/smaps_rollup`), never its RSS summed: Chromium's processes share
pages, and summed RSS reads 1.1GB on a blank tab. Measured that way at 1x with
`?testmode=1`, a **dev-server** page passes 1GB on the title screen - the
renderer grows 400MB in half a second as the unbundled module graph evaluates,
on `main` as much as on any branch - while a **test-mode build** of the same
code sits at 590MB on the title and 700-760MB standing in a raid on any of the
four maps (22 Nov 2026, Greystone Vale at 1200x768: 520-550MB on the title, about 1GB in a raid, the raid's JavaScript heap about 200MB once its tile layers were chunked - `world/layerChunks.ts` - against 255MB before; a heap sampling profile, `HeapProfiler.startSampling` over the jump in, is what found them). A tour at `PIXEL_WINDOW` over `?testmode=pixels` on the dev server is
the one that took the machine down (2026-09-23). So a screenshot session runs
against a build, one map per launch, with the browser closed between them; a
dev server is for checking that it serves, not for photographing.

## Measured

The same raid (`--seed=7`: Floodplain Relay, the first contract, two wild fights
run from, out by the South Gate, 52 tiles) on a 12-core WSL2 box with no GPU,
CPU summed over the browser's whole process group from the step into the world
to the result screen:

| mode | window | CPU seconds | wall seconds |
|---|---|---|---|
| plain (WebGL, 60fps) | 3x | 51.4 | 18.2 |
| plain (WebGL, 60fps) | 1x | 40.0 | 17.3 |
| `?testmode=pixels` | 1x | 9.5 | 19.6 |
| `?testmode=pixels`, stepped | 3x | 8.3 | 2.2 |
| `?testmode=1` | 3x | 3.6 | 19.9 |
| `?testmode=1` | 1x | 2.9 | 20.0 |
| `?testmode=1`, stepped | 1x | 1.2 | 1.2 |

Every row played the same raid to the same result screen: the same two
encounters at the same escape odds, the same loot, and 0:11 to 0:13 on the raid
clock - the spread is how long each driver run left a dialogue box open, not the
mode. Stood still in stepped mode at 100ms and at 16.7ms frames, the hunter
arrives on its planned 57.9s and the raid expires at exactly 300,000ms in both. Idle, a title screen costs 5.8 CPU-seconds per 5s plain, 0.27 in test
mode, and 0.02 frozen.

`replay.mjs <test-mode build url> <recording> [--out=dir] [--look-for=regex] [--pixels]` plays back the last two minutes a player sent with a feedback message (a collected folder's `recording.json`, or the `.json.gz`): a window their size, the game's storage as it stood at the recording's first frame, the raid taken up where it was written, then every key, mouse move and press sent into the frame it landed in and every frame stepped as long as it was. It sets what the page showed beside what the player's did, frame by frame, and calls out anything that showed for two frames or fewer and went (`replayReport.mjs`); exit 0 is the problem appearing again. `flightRecorderProof.mjs <dev server url> <out dir>` plays the whole loop against `tools/feedback/standIn.mjs`: a held arrow walked onto a cache, F, SEND, a session piece, and the collector writing the folder a replay reads (`docs/screens/flight-recorder/`).
