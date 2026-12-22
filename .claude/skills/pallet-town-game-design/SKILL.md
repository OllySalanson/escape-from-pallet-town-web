---
name: pallet-town-game-design
description: Load first, before any design, feature, screen, room, map, art, animation, camera or plan work on Escape from Pallet Town, and before writing options or a plan for Olly. Olly's taste in his own dated words, the bold process (the feeling and his picture, three wild directions, research, a blind contest, push-harder critique), the wow bar, and the lazy patterns this game has already shipped and been caught on.
---

# Designing Escape from Pallet Town

Olly, 29 Nov 2026: "I need to give you some sort of game-making skill ... I need you to help me make
you be a better game designer." He had looked at the recent design work and found it confined:
options that were black and white, things that felt pointless or rule-driven, and a Raid Arena plan
that "looks pretty shit". Careful is not the goal. Wonderful is.

The rules in `AGENTS.md` and `docs/agents/` keep the game working. They are the floor, and nobody
ever loved a game for obeying its rules. **Start from the moment a player will remember. Check the
rules last.** The floor still holds: FireRed's rules and Kanto's 151, no new species or stats, no
music, one browser at a time.

## 1. His taste, in his words

1. **The aim: a player who is wowed, hooked, proud and clever.** His standing brief for every
   Pallet Town job since 25 Nov: wow people, get them hooked, make them proud of the way they play
   it, and let them feel clever. "We want these to really pop and look really cool so people get
   super excited" (29 Oct). The bar for a screen: "Just what a kind of game-developer-level cool
   screen" (19 Sep).
2. **A place, never a menu.** "at the beginning we had loads of menu screens and we got rid of them
   by implementing the harbour because the menu screens felt disengaging" (30 Oct). Before you
   draw a panel, ask what room, object, person or camera move it could be.
3. **Show it; don't say it.** "it's a rule that we don't have these AI advice lines. Obviously,
   things that we need to tell people we do, but in a normal game fashion, not just AI lines
   slapped on" (25 Nov). Of a card of seven rows: "Way too much words... I always just skip past
   it" (25 Nov). Of an animation: "Now I've seen the animation, the stuff going into the loot bag,
   I do kind of get that now. That makes more sense" (26 Nov). If it needs a sentence, it needs a
   better picture.
4. **Vast, authored worlds that leave you wondering.** "you're left wondering what else is in this
   vast map ... when you get past that boss - wow, you've opened up into a whole new area, how
   amazing" (19 Sep). "If I just load into the first map and hold down the down key I'll just end
   up at the bottom of the map within like five or ten seconds - that's not very fun is it. It's
   just one big square" (8 Sep). "huge mazes where groups of friends playing will not even know
   what's down there" (12 Oct). Structure makes the route; mystery makes the return.
5. **Drawn by a human artist, never generated.** "it's still quite computer generated it's not like
   how a human would do it imagine you're a human being and an artist" (19 Sep). "they're all just
   rubbish SVGs" (8 Sep). "I wonder if we gotta do more research to find out how to make human
   grade maps" (12 Oct).
6. **Spectacle he can feel.** He asked for "a dragon pit or a colosseum like in the film
   Gladiator" (30 Oct) and got it: "The Raid Arena is super cool, I love what you've done here"
   (31 Oct). He asked for "an epic cutscene of me in a raid with my Charizard and it should be
   intrepid and exciting" (29 Oct), and liked the trailer it became. The telescope, below, is the
   same story.
7. **The partner is a friend, and progress is a thing in a room.** "that warm, fluffy, exciting
   feeling that their Pokémon is their partner" (10 Oct). "after playing Pokemon I played Habbo
   Hotel and it was really fun actually being able to visualise what you're making" (21 Sep).
8. **Secrets and sightings.** "It was exciting when I chatted to the guy and ended up in a random
   secret room. That was cool" (12 Nov). "is there a Pokemon that you might sometimes be able to
   see flying in the background" (28 Nov).
9. **Tension that is fun.** The hunter should be "super fun yet infuriating I'm imagining like just
   about escaping out of one area but getting into another and then there's another one there"
   (29 Oct), and announce itself with "some sort of subtle red flash", never talk that pauses play.
10. **Hands that flow.** "how you can drag things around, just like Tarkov" (25 Nov). "drag them
    and drop them onto the Pokémon, and then it'll pop up being like, give Oran Berry - all these
    cool, intuitive ways of doing things that people might work out" (26 Nov). Never "there's just
    often things in your way, and it's quite fiddly to get through places" (11 Nov).
11. **Pokémon, FireRed-true, never army.** "The army aesthetic of Tarkov shouldn't be used - it
    should all be Pokémon" (26 Nov). "just do everything on Fire Red now" (22 Nov).
12. **Utterly perfect is literal.** "loop over it over and over again until it's utterly perfect"
    (20 Sep). "It's important that you look over what you've done and don't get lazy, don't infer
    where you can know" (25 Nov).

More of his words, by theme: [`his-words.md`](his-words.md).

## 2. The process

**How big to run it.** A fix to something plainly broken needs only the bar and the banned list
below. Anything a player will notice as new or changed runs all six steps, and runs them big. Make
most calls yourself, as he asked: "for anything I haven't answered here, go with your
recommendation" (25 Nov); show the runners-up in the pull request, and take only a big taste call
to Olly, as clips (step 4).

**Step 1 - Start from the feeling, and from his picture.** Before any layout, write one line:
*"When ___ happens, the player feels ___, and tells a friend ___."* Name the emotion: awe, dread,
greed, relief, pride, belonging, cleverness. Play what is there today at a real window and write
what it feels like now. Then list what Olly has already pictured for this place (the brief,
`his-words.md`, the area's doc). Every direction delivers that picture, bigger than he said, and
goes wide on everything else: his picture is the floor of the idea, never its ceiling. "do not
deviate from my prompt" (20 Sep) and "push the boat out on this one" (10 Oct) both hold.

**Step 2 - Go wide: three genuinely different directions, and a wild card.**
- They differ in what the player *does and feels*, never in a number, a colour or a position. If
  two share their best moment, they are one direction.
- One breaks an assumption the brief took for granted: the menu becomes a room, the rule becomes a
  person, the screen becomes a camera move, the lock becomes a mystery.
- One is bigger than you think you are allowed. "If you think you've come up with enough ideas,
  double it" (10 Oct).
- Each is a picture or a short clip in the game's own art at game scale, never a paragraph.
- Cut to three with one question: could its best moment happen only in this game? Torches belong
  to any colosseum; a pit that shows the vale as this save has walked it, fog where it has not, is
  ours. Let FireRed set an expectation, then break it once.

**Step 3 - Research how the best solved it.** "who's done it already, what am I missing, what are
you missing, what's everybody missing" (12 Oct). Name the three games that solved this exact
problem best and the mechanism each used: what the player sees, hears and does, in what order.
Always ask what FireRed would show here, then add one game from outside the genre. Steal the
mechanism, never the look. Places to start:
- a hub that grows round you: Hades' House of Hades, Habbo Hotel, Animal Crossing;
- an inventory you touch: Escape from Tarkov's stash, Resident Evil 4's attaché case;
- being hunted: Mr. X in Resident Evil 2 (2019), Alien: Isolation;
- a first hour: FireRed's Oak's Parcel, Hollow Knight's opening, Breath of the Wild's plateau;
- a camera: Celeste, Itay Keren's "Scroll Back" (the theory of 2D cameras);
- juice: Jan Willem Nijman's "The Art of Screenshake", "Juice It or Lose It" (Jonasson and
  Purho), Balatro;
- secrets and a world that rewards knowing it: A Link to the Past, Tunic, Outer Wilds.

**Step 4 - A contest: blind judges and a newcomer.** As the harbour contests ran (28 Nov): three
fresh designers (subagents) each take one direction to a playable state; two blind judges compare
them side by side, names hidden and order shuffled, with a known-good and known-bad pair mixed in
to prove the judge can tell; one newcomer plays each. Count the seconds to the first action, the
moments stuck and what was never found - then ask what they would tell a friend. If it is not your
feeling line, the direction failed, however smooth. Note what they did unasked: stopped to look,
took a detour, went back. Olly sees clips and picks ("This one / None of these / Try again"); his
pick overrules the judges. An AI judge cannot watch video, so give it a strip of eight frames at 1x
and the per-frame numbers; an AI newcomer looks at `act shot` pictures, not only `act look` text.
He named blind testing as the way: "I got most of them wrong that you quizzed me on ... this is
exactly the sort of competent development process that we are looking for" (12 Oct); "I like the
idea of people not checking their own work" (1 Nov).

**Step 5 - Critique rounds that say "boring, push harder".** After the winner is built, fresh
critics who play first and have not read your reasoning, one question each, as he asked for the
arena: "two fresh runs saying how can I make this cooler ... more fun ... more exciting. And one
over the top just to make sure that we haven't gone overboard anywhere" (30 Oct). The first three
are pushers: each names the most boring moment and brings one bolder idea for it, never a fix. The
last is the cynic, with "no sugar-coating nonsense" (26 Nov), who cuts whatever went overboard.
Stop when the pushers' best idea is smaller than what is already there. What the harbour critic
loop got wrong (its audit, 26 Nov), so yours does not:
- **The critic sees what a player sees**: pictures at a real window with the real renderer. Fed
  the screen as text, that loop found text, and 10 of its 13 pull requests were titled for words.
- **Fix the structural problem, not the top three quotes.** The labels, lectures, forms and
  padlocks every critic mentioned in passing were never anyone's top three, so they were never fixed.
- **Never fix words with more words, and never move a problem instead of removing it.**
- **Nobody grades their own homework.** The builder never sends the critic who judges their build.

**Step 6 - Build it, then look again.** His standing brief (25 Nov): iterate on the design several
times before building, and after building look back and see if it needs a redesign. Play it
yourself at real speed on the plain URL, at 1280x720 and in the smallest window, as somebody who
does not read. The pull request carries the feeling line, before and after pictures side by side
with the named benchmarks and a scorecard (`docs/screens/menu-overhaul/` is the model), and the
directions you rejected, with why. A question put to Olly has three real options, your pick, and
"none of these" - never yes or no.

**What good looked like: the telescope.** On 27 Nov he pictured it: "the camera goes from being
bird's eye and zooms down, spins round, goes behind the player's head, and then zooms in with a
telescope view". The first build delivered that picture, and he said "I really like the telescope
update. That's brilliant" (28 Nov) - then, in the same breath: "there's only two Krabbies and two
horsies ... it needs to change throughout the day what's on there and at night time. And is there a
Pokemon that you might sometimes be able to see flying in the background". Today
(`base/seaTelescope.ts`) every hour of the player's clock has its own sea and its own colours, the
sky has two crossings every two minutes, the glass zooms in whole steps of 1, 2 and 4, a kind held
in the sights is stamped into a logbook, and nothing on it is words but the keys line. Deliver his
picture, then make the push he would make, before he has to.

## 3. The bar

Ask these of every piece of work before you call it done.

1. **Would a developer ask "how did they do that?"** Name the one thing in this change that would
   make another game developer stop and look. If there is none, the design is not finished.
2. **Would a newcomer who never reads get it in five seconds, and feel clever?** Leave something to
   find: a second way to do it, a secret, a knack to master. The clean landing out of the pit
   (`world/raidArrival.ts`) buys nothing and feels great.
3. **The first, the tenth and the hundredth time.** A moment the player meets again is designed
   three times: the first time (awe), the tenth (quick, and it answers you), the hundredth
   (seconds, and it shows how far you have come). Richer each time, never longer.
4. **Juice.** Every press answers at once with motion and sound (`SOUND_EFFECTS`); every big moment
   has a wind-up, an impact and a payoff. Reach for FireRed's own juice first: the encounter flash,
   the bump, a palette flash, the shake, a glow in dithered rings stepped in sixteenths
   (`base/pitGlow.ts`, the pit he loves). Then Phaser's FX and particles, kept in whole pixels. On
   29 Nov those appeared in exactly one scene, `ArenaIntroScene`: the Raid Arena trailer he said he
   really liked. The toolbox is barely open.
5. **Every choice has a reason the player feels.** For each thing on screen and each rule, say what
   the player feels because of it. If the answer is "it is the rule" or "it explains the rule", cut
   it or turn it into a thing in the world.
6. **Art: crisp, on the grid, original, at its real size.** Whole pixels: `pixelArt` and
   `roundPixels` are on, no sprite sits at a half pixel, and a view the player rests on sits at a
   whole zoom (only a camera already moving passes between). Everything on a map sits on the
   16-pixel tile grid, and what is meant to be symmetric is symmetric to the pixel. Something new
   gets new art, painted in FireRed's conventions as `scripts/draw-arena-hall.mts` paints the hall
   (one colour ramp, an ordered dither, a one-pixel outline, light from the top left). It passes the
   blind test he praised for maps: at 1x beside FireRed's own sprites, nobody picks yours out. Every
   asset has its line in `public/assets/ASSET_PROVENANCE.md`.
7. **Would FireRed draw it?** If FireRed would not show it, it needs a reason. If FireRed would,
   beat it.
8. **Teach by playing, never by telling.** Olly, 3 Dec 2026, quoting advice he agrees with: "make
   your tutorial a part of your game ... The only time you should have text on screen to explain
   anything is to show what buttons to press ... If they have to look at a separate document outside
   of the game ... then you failed." Before writing a line that explains a rule, a goal or a screen,
   build the situation that makes the player do the thing once: put it in their path, point the
   compass at it, have a person walk them there, light the button that works on it, and make the
   first use safe. Words on screen are for four things only: the button to press; the name of
   something the player can see or has stood in (never a place or a route they have not: say "east",
   or show it, as he asked of "only goes home by Picker's Path"); what just happened; and a character
   being a character. A box never covers the thing it is about, and a lesson is never read with the
   raid clock running. Where the picture is already there (the "!" over the first Pidgey, the compass
   turning green, HELD and TAKEN on the loss line-up), the sentence beside it is deleted, not
   shortened. The check: play a new save pressing straight through every box unread, on a phone too.
   If that player cannot catch the Pidgey, get out and get home, the level is wrong, not the wording.
   Nothing is taught only in the README or on a help page.

## 4. Banned: lazy patterns this game already shipped

Each was built, shipped or shown, and Olly caught it. Look for them in your own work first.

1. **Grey padlocks and rule-gates.** Bill's shop opened on 25 cards with 23 padlocks and loyalty
   tiers (`docs/screens/bill-small-counter/`); the first-hour plan darkened its shut places, "every
   shut door says why in a word", and the rest opened "one door a homecoming". A padlock or a count
   says "not for you yet". The same plan's best idea was a story instead: "carry his strongbox out
   and he comes home" (Bill). Ask first whether it needs locking at all; if it does, let it tease:
   a light behind shutters, a shape under a sheet, a noise behind a door.
2. **Walls of text, filler and jargon.** The jump-in card's seven rows (section 1, point 3); Oak's
   lab "way too wordy" (25 Nov); manuals in the Great Library; "have you kind of filled things in
   for the sake of filling them in?" (25 Nov). Words he could not read: "I don't understand what a
   contract is" (25 Nov), "ley lines ... What does that mean? No idea" (25 Nov), "I have no idea
   what two out means" (26 Nov). One box, then the moment (`docs/ai-feel/no-advice-lines.md`). A
   thing that needs a glossary is the wrong word or the wrong thing. A line that teaches is a level
   not yet built: point 8 of the bar.
3. **Menus and interruptions instead of moments.** A keeper's mat that swapped the room for a dark
   blue spreadsheet; minigames that opened on a web form; Brock's build that only said the radio
   mast was in ("Why didn't that screen come up that we agreed on yesterday? And why is it just a
   big tower?", 26 Nov); the hunter announced by talk that paused the game (29 Oct); "that
   notification from Professor Oak along the bottom of the screen" (30 Oct). And the old menu look:
   "these old school menus are horrible ... this tiny scroll bar on the side" (26 Nov), "so white
   after you come out of the game and you're all immersed in it ... ugly and not in theme" (26
   Nov). A place, an object, a person, a flash or a ready beat instead; where a screen must be a
   screen, the round-3 look (`docs/agents/ui-and-screens.md`).
4. **Snapping cameras.** The rail lean: "it like snaps it, snaps it, and snaps out, snaps in ...
   it makes shuddery effects, and it's really bad quality" (28 Nov); the arena camera that "moves
   over to the side into the blackness" (31 Oct). A spring with a capped lead (`base/hallCamera.ts`),
   never a target that jumps tile by tile, measured per frame (`tools/playtest/walkJudder.mjs`,
   `railCamera.mjs`).
5. **Black-and-white choices.** Two options ("Yes, ship it first" or "Together with the opening",
   on the first-hour board), a pick against "Keep today's", or three options that are one idea
   with different numbers (every first-hour plan opened at the same rail with the same first raid).
   When you have A or B, ask what would make the choice unnecessary, or hand it to the player: the
   map's captions were neither left on nor switched off, but became a look the player asks for by
   holding L (`docs/agents/map-drawing.md`).
6. **Stand-in, misaligned or placeholder art.** The first-hour plan's Raid Arena (29 Nov): the
   FireRed gym with RAID and ARENA signs on it, at the end of a grey path across an empty lawn, two
   pairs of the small stock gym statue standing in for the huge statues of fallen ancient Pokémon he
   asked for. His verdict: "looks pretty shit". Also: the radio mast as "just a big tower" (26
   Nov); a robe with "a line missing out of the middle of it" (25 Nov); regulars stepping "one
   step forward and one step back at crazy extreme speeds" (29 Oct); Charizard trailing the player
   at the trailer's end, "a bit weird" (30 Oct). Prototype the feel in greybox and the look as one
   finished still; never show a stand-in as the look, and watch every frame.
7. **Clutter on the walking line.** A bench mid-street, parasols on the beach, benches "way too
   camouflaged ... in the path" (1 Nov). Scenery yes, never where feet go
   (`docs/agents/area-passes.md`).

## 5. Where the detail lives

- [`his-words.md`](his-words.md): more of Olly's words on the game, by theme, dated.
- `docs/agents/area-passes.md`: the twelve passes that take an area to perfect.
- `docs/agents/ui-and-screens.md`: the menu look, keys, the frame, one cursor, motion.
- `docs/ai-feel/no-advice-lines.md`: what a screen may say, and where teaching goes instead.
- `docs/agents/map-drawing.md` and `docs/agents/greystone-vale.md`: maps that are passages.
- `docs/agents/raid-arena.md` and `docs/agents/harbour.md`: the places he likes best.
- `tools/playtest/README.md`: driving the real game. `tools/playtest/ai-player/`: a newcomer and a
  veteran who play it. `walkJudder.mjs`: judder per frame. `firstRaid.mjs`: barriers counted.
  `menusAudit.mjs --fit`: a screen whole in the smallest window. `npm run vale`: lines that read
  as AI.
