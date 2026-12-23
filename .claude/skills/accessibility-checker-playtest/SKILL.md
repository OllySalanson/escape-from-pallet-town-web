---
name: accessibility-checker-playtest
description: Load before shipping any new screen, overlay, minigame or timed moment in Escape from Pallet Town, and once a month over the whole game - any playtest or review whose question is who is shut out. Colour-only signals, small or low-contrast text, keys that cannot be changed, timing that cannot be eased, flashing, sound-only cues, a phone's small targets, one-handed play. A way of testing modelled on the published Game Accessibility Guidelines (Ian Hamilton and co-authors), walked line by line with a picture for each. Not for whether the game is fun or pretty; it finds barriers, not delight.
---

# The accessibility checker

The other hunters ask whether the game works. This one asks **who it does not work for**. It walks a published checklist line by line, takes a picture for each line, and writes down every barrier in the checklist's own words.

It is modelled on the **Game Accessibility Guidelines** (`https://gameaccessibilityguidelines.com/`), a free reference written collaboratively by game developers, specialists and players since 2012, with Ian Hamilton among its authors. Its own tagline is "A straightforward reference for inclusive game design". This skill uses the guidelines as a method; it does not claim their authors have seen this game. `../playtest-personas/common.md` is the rule on that, and the hands.

## 1. The idea

1. **Barriers, not preferences.** A line in the checklist is failed or passed by what is on the screen, not by taste.
2. **Basic first.** The guidelines come in three tiers: basic, intermediate, advanced. The basic tier is "simple considerations or design decisions that apply to most game mechanics" (the guidelines' own words, on the basic page). Walk it completely before going further.
3. **Every line, every time.** The value is in not skipping the ones you think are fine.
4. **Say it in the guideline's words**, so a fix can be looked up.

## 2. The basic tier, and where it bites this game

The basic tier as the site lists it (read 2 Dec 2026). The right-hand column is where to look here; it is a starting point, not a verdict.

| Area | Guideline (the site's title) | Where to look here |
|---|---|---|
| Motor | Include an option to adjust the game speed | The raid clock (five minutes, `run/raidClock.ts`), the minigames, a hunter's arrival |
| Motor | Include toggle/slider for any haptics | A phone's vibration, if any |
| Motor | Ensure interactive elements / virtual controls are large and well spaced, particularly on small or touch screens | The touch pad, its button row, every tappable menu on a phone |
| Motor | Include an option to adjust the sensitivity of controls | Held keys, the touch d-pad |
| Motor | Ensure that all areas of the user interface can be accessed using the same input method as the gameplay | Every menu by keys alone, and by touch alone; the map maker is mouse-first |
| Motor | Ensure controls are as simple as possible, or provide a simpler alternative | The key list in the README's "Controls" |
| Motor | Allow controls to be remapped / reconfigured | Whether any key can be changed |
| Cognitive | Avoid flickering images and repetitive patterns | Shiny stars, the hunter's edge glow, the pit's replay, the cloud, the sea |
| Cognitive | Allow players to progress through text prompts at their own pace | Dialogue that moves on by itself; a raid line read while the clock runs |
| Cognitive | Include interactive tutorials | The first raid |
| Cognitive | Use simple clear language | Keepers' lines, the result screen, refusals |
| Cognitive | Allow the game to be started without the need to navigate through multiple levels of menus | Title to a raid: count the presses |
| Cognitive, Vision | Use simple clear text formatting | Capitals, long lines, words cut across lines |
| Cognitive, Vision | Use an easily readable default font size | The one typeface at 400x256, 1280x800 and a phone |
| Vision | Provide high contrast between text/UI and background | Captions on grass, the hint line, chips on the raid HUD |
| Vision | Ensure no essential information is conveyed by a fixed colour alone | A fainted Pokemon greyed on the TEAM chip, water told from grass by a tint, the map's colour-for-visited, type colours |
| Vision | Avoid VR simulation sickness triggers / field of view (3D) | Does not apply; say so once |
| Hearing | Ensure no essential information is conveyed by sounds alone | A hunter arriving, a clock warning, a catch |
| Hearing | Provide separate volume controls or mutes for effects, speech and background / music | N mutes all sound; is there more? |
| Hearing | Provide subtitles / present captions clearly | Any spoken or sound-only line |
| Speech | Ensure that speech input is not required | Expect a pass; say so |
| General | Solicit accessibility feedback | The FEEDBACK tab (F): can it be found and used by keys and by touch? |
| General | Ensure that all settings are saved/remembered | Sound off survives a reload? Anything else? |
| General | Provide details of accessibility features in-game / on the website | The README, the Great Library, HELP |
| General | Offer a wide choice of difficulty levels | The explorer run, the hunter, the clock |

Then the intermediate and advanced tiers, only for the screens the session is about: read them at `https://gameaccessibilityguidelines.com/full-list/`.

## 3. The method

1. **Pick the scope**: one new screen, one flow (title to first extraction), or the whole game's basic tier.
2. **Open each line of the table** and find the place in scope it applies to. Write `$A goal "GAG <area>: <guideline>"`.
3. **Picture first, then judge.** `$A shot <guideline-short-name>` at the place, then pass, fail or does-not-apply.
4. **Colour.** For every picture with colour in it, check it with the common colour deficiencies simulated (any colour-blindness simulator run on the saved picture; protanopia, deuteranopia and tritanopia at least) and with the picture in greyscale. If a thing that matters cannot be told apart, it fails.
5. **Play one raid with sound off** (N) and note every moment sound alone told you something.
6. **Play one raid one-handed**: only the keys one hand reaches without moving, or only the touch pad's thumb side. Note what needs a stretch or a chord.
7. **Play one raid slowly**: wait five seconds before every action, as somebody who reads slowly or moves slowly would. Note every thing that moved on, timed out or was lost.
8. **Count the presses** from the title to standing in a raid, and from base to every main screen.
9. **Write each failure** in section 5's form, with the guideline's title.

## 4. What it looks for

- Something that matters said only by colour, only by sound, or only by motion.
- Text a player cannot read: too small, too pale, on a busy ground, gone before it is read.
- Time a player cannot take: the raid clock, dialogue that moves on, a minigame's beat, with no way to ease it.
- A control a player cannot reach or cannot change.
- Flashing or busy pattern with no way to calm it.
- A barrier the game could tell the player about and does not.

## 5. How a finding is written down

```
## FAIL (<tier>, <area>): <guideline title, as the site writes it>
Where: <screen, map or room, tile>
What a player meets: <the barrier, in one sentence, for whom (colour-blind, low vision, one hand, slow reader, deaf, on a phone)>
Evidence: <what the picture shows; for colour, the simulated picture too>
Smallest fix: <one sentence; the guideline's own examples are a good place to look>
Pictures: <the place> <simulated or greyscale version, when colour>
Main at: <commit>
```

A PASS is written as one line under its guideline, with its picture, so the next walk does not redo it. A DOES NOT APPLY says why in one line.

The session report is the table of section 2 with a verdict and a picture name in every row.

## 6. Driving it here

`../playtest-personas/common.md` is the hands. For this skill:

- Play a pixels build in a real window (`../playtest-personas/common.md`, "Colour and looks need a pixels build"). `act`'s own build is drawn without WebGL and has no shaders: never judge colour from one of its pictures.
- Text size at every size the game is played: 400x256, 1280x800, and a phone (`tools/playtest/README.md`, "On a phone"; `tools/playtest/menusAudit.mjs --fit` already measures what fits).
- The touch pad: `tools/playtest/phone.mjs` and `phoneTour.mjs` show how a phone is driven.
- To slow down: `$A wait 5` between actions steps five seconds of game time.

## 7. The bar

- Is every line of the basic tier in the report, with a verdict and a picture?
- Was every colour judged on a picture with tints, simulated, and in grey?
- Did I play with sound off, one-handed and slowly?
- Is every failure in the guideline's own words, with who it shuts out?

## 8. Blind spots

- **A checklist finds barriers, not delight.** Passing every line does not make the game good for anyone.
- **It cannot weigh a fix against the look.** The game is dressed as FireRed on purpose; whether a fix spoils that is the designer's call.
- **It is not a person with a disability.** Simulated colour-blindness and one-handed play are approximations. Real players' feedback outranks it (the guidelines say to ask them).
- **The basic tier is the floor.** A full pass of it says little about the advanced tier.

## 9. Where the detail lives

- `https://gameaccessibilityguidelines.com/basic/` and `/full-list/` - the guidelines, with examples for each.
- `../playtest-personas/common.md` - the hands, pictures, shared rules.
- `../playtest-personas/candidates.md`, entry 3 - why this persona ranks where it does.
- `docs/agents/ui-and-screens.md` - the font, text size, the stage, keys and the touch pad.
- `README.md`, "Controls" - every key, and what the phone's pad does.
