# Oak's wireless

Olly, 3 Dec 2026: "a key mechanic of this game is calling Oak and I feel like just
getting walls of text isn't a good way to achieve that ... it's just way too wordy,
way, way too wordy. It just doesn't flow with the style of the game."

**The feeling.** When the player presses O mid-raid, a wireless set comes up over
the bottom of the map, they see at a glance where everything is, tune to the one
thing they want, and run. They tell a friend "you call the Professor on this little
radio and it points at stuff".

## Before: boxes of sentences, then a screen of them

O in a raid said six boxes one after another (87 words, three raids in, with one
favour in hand), and O again opened the field notes over the whole map.

| O | O again | On a phone |
|---|---|---|
| ![A dialogue box: Oak here! You are in Greystone Vale. The next stop is to the south, 114 steps away.](before-radio-box.png) | ![The field notes: a job panel, four cards and a paragraph under them](before-field-notes.png) | ![The same dialogue box on a phone held upright](before-phone.png) |

## After: a set with a dial, a window and a row of keys

| Three raids in, the job | The way home |
|---|---|
| ![The wireless over the bottom of the map: a compass dial with pins, SEALED DISPATCH 114 steps, By the river to the south. Go and get it!](after-job.png) | ![The same set tuned to WAY HOME, the needle on the green house pin](after-home.png) |

- **The dial** has a pin for everything Oak can speak of, and the needle swings to
  the one the set is tuned to. Gold is a thing to get, green is a way home, red is
  a hunter, blue is a favour.
- **The window** holds one thing: its picture, its name, how many steps, and two
  rows of Oak's words at most. He says where it is and what to do, and nothing else.
- **The keys** are pictures, one a thing. Left and right tune between them and
  wrap round; a click on a key or on a pin tunes straight to it. O, BACK, OK or a
  click off the set puts it away.
- The world and the raid clock hold still while it is up, as they did under the
  radio's boxes. It comes back up on whatever was asked last.

There is no second screen: the field notes are gone from the game.

| A new save's first raid | A favour in hand |
|---|---|
| ![The set tuned to the first catch: a Pokemon's name, the way, Go and catch it!](after-first-raid.png) | ![The set tuned to OAK'S PARCEL: My PARCEL! and where it is](after-favour.png) |

### Oak never says a name the player has not seen

A place is a direction and what it looks like ("By the river to the south") until
the player has stood in it, and its name after. A gym is THE GYM until its leader
is met. A way home is its ride: a bike, the boat, the PIDGEOT. A hunter is A HUNTER
with no face until one has caught the player.

| A hunter about, not yet seen | A hunter four steps off |
|---|---|
| ![A HUNTER, 33 steps away, To the north-east. Hasn't seen you yet. A dark shape of its Pokemon beside the words](after-hunter-about.png) | ![A HUNTER in red, 4 steps away, Just east of you. RUN!](after-hunter-run.png) |

| With Brock's radio mast | Met before, with the mast |
|---|---|
| ![A HUNTER, its Pokemon in colour, Their best is Lv 4. Yours is Lv 5. A fair fight!](after-hunter-mast.png) | ![AGATHA by name and face, 4 steps away, her Pokemon in colour, RUN!](after-hunter-met.png) |

Without the mast a hunter's team is dark shapes; with it the team is in colour and
Oak weighs its best level against the player's ("A fair fight!", "Careful!",
"Keep away!"). The set's aerial is Brock's mast once it is built. Inside eight
steps the name and the steps turn red, Oak says RUN! and the alarm sounds.

### Phone and the smallest window

| Phone, upright | Phone, on its side | 800x600 |
|---|---|---|
| ![The set whole above the touch pad, whose OAK key brought it up](after-phone-portrait.png) | ![The set whole between the pad's two halves](after-phone-landscape.png) | ![The set whole in the smallest window](after-800x600.png) |

On a phone the pad's OAK key brings it up and puts it away, the D-pad tunes, and a
tap on a key or a pin tunes to it. The driver plays a phone by touch only: a key
pressed from a driver is a keyboard, which takes the pad away.

### What Brock says the mast does

Brock's build screen drew the mast as the old radio's report ("HUNTER LV6 x2",
then "Lv 9 x3 IN 1:20"). It now draws what the wireless shows: a shape, then the
Pokemon and its level.

| Before | After | After, at a phone's width |
|---|---|---|
| ![The radio mast's card: HUNTER LV6 x2, an arrow, Lv 9 x3 IN 1:20](before-mast-build.png) | ![The radio mast's card: a pale shape of a Pokemon, an arrow, the Pokemon in colour and Lv 9](after-mast-build.png) | ![The same card in a window 412 wide](after-mast-build-phone.png) |

## What was kept and what was not

- Every fact the radio and the field notes said that a player acts on has a key:
  the job and what is left of it, the only way home that pays it, each favour, the
  next gym and how its leader's level compares, GIOVANNI, the hunter, a shut gate
  and who opens it, a locked box, the glitter, the omen, the chest, a shiny caught,
  and YOU (the clock, the bag, a hurt team).
- Dropped: the hunter's shouts for a few seconds after a thing happened ("BRUNO
  heard that fight!", "MISTY has lost you."). The map shows both (the "!" and the
  green "?"), and the set says what to do about it now ("The flat grass gives you
  away. Move!", "You got away! 7 seconds to hide. Go!").
- A hunter's steps do not count down on the set: the world holds still while it is
  up.
- The mast no longer counts down to the hunter's next, stronger team. Nothing on
  the set says it, so Brock no longer promises it.

## Directions weighed

- **A wireless set with a dial** (built). The compass is the one picture a raid
  already teaches, so a pin on a dial reads as "that way"; a key is a picture, so
  nothing is a menu of words.
- A menu of questions in a dialogue box ("Where's the job?", "Who's after me?").
  It is what was asked for in words, and it is FireRed's own YES/NO box grown to
  eight rows: still reading a list before getting an answer.
- THE MAP with Oak's pins on it. M already shows the raid map (the ruling of 26
  Nov stands), and a map cannot show a hunter's team or what a favour is.

## How they were made

`node tools/playtest/oakWireless.mjs <url> <dir>` against a
`VITE_EPTW_TEST_MODE=pixels` build of this branch, in the WSL Chromium helper, one
browser at a time: a new save (`--at=3,45`), four raids in with two favours
(`--raids=4 --at=3,40 --errands=oaks-parcel,brocks-crate`), a hunter four tiles off
(`--raids=3 --at=5 --hunter=4`, and with `--met --mast`), a phone
(`--phone=portrait`, `--phone=landscape`), the smallest window
(`--window=800x600`) and one pass on a plain URL at real speed (`--live`). The
hunter who has not seen the player, and the mast's weighing of one, are
`raidCompass.mjs --only=job,nojob`. The before pictures are a save three raids in
on `main` at 51e981d4. Brock's card is
`menusAudit.mjs --only=brocks-workshop` at 1280x800, and with `--fit` at 412x915
and 800x600 (nothing outside its screen at either).

The driver fails unless the arrows reach every key and wrap round, the raid clock
stood still while the set was up, a click on a key and on a pin tunes to it, a
click off the set puts it away, it comes back up on what was asked last, and O
puts it away. Every run above ended with no faults.
