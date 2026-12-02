# Source notes: where the softlock picker comes from

What was read to write `SKILL.md`, what was seen in it, and every line quoted. This file is the evidence that the skill models published work rather than inventing a character. It is not a biography and it speaks for nobody.

## Who

**Pikasprey Yellow** - a YouTube channel (`https://www.youtube.com/@Pikasprey`, 82 videos listed on 2 Dec 2026) about the mainline Pokemon games: unused content, glitches, challenge runs, and the series this skill is modelled on, **"Soft Lock Picking"**. Play-throughs and streams go on a second channel, Pikasprey Blue, and on Twitch (he says so at the end of `uw8Xs0sllHI`).

The series is named in *Escaping the Magikarp Trap* (`BKSWywJO2w8`, 0:00): "welcome to a new segment I'm going to call soft lock picking". Its premise, in his words at the top of *How to Escape Lorelei's Game Ending Softlock* (`CClsivwN8aw`, 0:00): setups that "bring your save file to a doom state where the game is pretty much impossible to finish". The same video opens by calling the whole thing "useless answers to useless questions", which is the tone: dry, calm, exact.

Others describe it the same way. TV Tropes' page on the channel (`https://tvtropes.org/pmwiki/pmwiki.php/WebVideo/Pikasprey`, read as a search snippet because the site refuses automated fetches) says the series "purposefully makes a game unwinnable, and then proceeds to find ways to escape the trap". ShoddyCast made a video about the method, *The SCIENCE of Soft Lock Picking Pokemon* (`https://www.youtube.com/watch?v=M8C8dHQE2Ro`).

## What was read

YouTube's automatic English captions for 37 of the channel's videos, about 105,000 words, fetched with `yt-dlp` on 2 Dec 2026. Six were read end to end; the rest were searched. Automatic captions have no punctuation and mishear names, so quoted lines have punctuation and capitals added and nothing else changed.

The videos leaned on most (views as listed that day):

| Video | Id | Views | Why it matters here |
|---|---|---|---|
| Soft Lock Picking: Trapping Yourself With Electrode | `x3p2F0hUsBc` | 4.9M | The fullest worked example; ends on why any of it matters |
| Soft Lock Picking: Escaping the Magikarp Trap | `BKSWywJO2w8` | 3.5M | Names the series; several traps in a row; one he cannot escape |
| Can You Beat Pokemon FireRed/LeafGreen With Only a Slakoth? | `zA8dbjHJ1DI` | 3.4M | The same patience turned on FireRed itself |
| Soft Lock Picking: Trapped With Caterpie For 240 Days | `9f_3yOTN78w` | 3.1M | An escape priced in real days |
| Hidden Content: Making Pokemon Red/Blue/Yellow Almost Impossible | `VGlZu2hoAiE` | 2.8M | States the rule against outside help |
| How to Escape Lorelei's Game Ending Softlock | `CClsivwN8aw` | 2.6M | "Because we saved in here" - the save as the weapon |
| Soft Lock Picking: Shedinja's Unbeatable Opponent | `dQ335OKbVt0` | 1.8M | The earliest possible softlock; neither winning nor losing |
| Soft Lock Picking: The Salamence You Will Never Own | `D1l_CjOsKUI` | 857k | Interactions nobody checked |
| Soft Lock Picking: Level 100 Gengar Takes Days to Escape Battle | `uw8Xs0sllHI` | 819k | Saving at the instant a trainer spots you |
| Soft Lock Picking: Over 500 Hours to Escape The Tutorial With Heatran | `r0L6c8PvF-0` | 573k | The handed-over save; the options menu as an exit |
| How to Ruin Cycling Road in Pokemon Red/Blue | `tHtocPlnA50` | 458k | The one-line statement of the whole idea |

## The habits, each with where it is seen

1. **The recipe is numbered.** "For this method you need to meet the following requirements: number one..." (`CClsivwN8aw`, 0:00). The same shape opens the Shedinja and Caterpie videos. -> `SKILL.md` step 3.
2. **The save is taken inside the trap.** "...and because we saved in here, reloading won't do us any good either" (`CClsivwN8aw`, 4:03). "Have you ever stopped to wonder what would happen if you were to save the game during this exact moment?" (`uw8Xs0sllHI`, 2:00). -> step 5.
3. **Then the situation is gone over, exit by exit.** "Let's go over the situation and really explore why that is" (`uw8Xs0sllHI`, 4:02). He lists what the player can do, then what the other side can do: "the next question to naturally ask is what can the youngster's Pokemon do" (same, 5:04). -> step 6.
4. **Losing is an exit, and he checks it.** "We haven't just taken away the ability to win battles but also the ability to properly lose them" (`dQ335OKbVt0`, 6:05). -> step 6, "lose on purpose".
5. **The escapes a viewer would suggest are answered one at a time.** "Now at this point you might also be asking, what if I grind off of wild Pokemon..." (`dQ335OKbVt0`, 6:05), then mystery gift, then trading. -> step 6's long list.
6. **Even the options menu counts.** "There is no real way to lock the player out of the options menu" (`r0L6c8PvF-0`, 13:06), said while changing the game's own options to shorten an escape. -> step 6, "every menu and key".
7. **It is made worse.** "What if I told you that we could make this even worse?" (`uw8Xs0sllHI`, 9:07): one frozen Gengar becomes six. -> step 7.
8. **Odds are measured, not guessed.** "I did a little experiment: I loaded up the game and recorded what happened..." and the count that follows (`uw8Xs0sllHI`, 8:06). -> step 8.
9. **The escape is priced in real time.** Eight hours, then forty-eight (`uw8Xs0sllHI`); 240 days (`9f_3yOTN78w`); over 500 hours (`r0L6c8PvF-0`). -> step 8.
10. **The save is imagined in a stranger's hands.** "I want all of you to imagine that this save was handed over to someone who was told to turn it on and try to continue playing" (`r0L6c8PvF-0`, 2:00). -> step 9.
11. **Only the game is used.** "We're doing this with just the game and the game alone" (`VGlZu2hoAiE`, 2:01), ruling out other devices and cheat hardware. A second cartridge is sometimes used to *build* a trap (the Shedinja video trades one in); it is never the way out. -> section 3.
12. **A guard is treated as a clue.** "Nobody thought to add this restriction because it already appeared impossible" (`x3p2F0hUsBc`, 11:11). And of the rule that made the Shedinja trap possible: "a measure that was supposed to prevent this exact kind of stuff from happening" (`dQ335OKbVt0`, 9:08). -> step 2.
13. **What the developers did next is part of the story.** FireRed and LeafGreen refuse to release the last Pokemon that knows an HM, "thus preventing the player from doing something stupid" (`BKSWywJO2w8`, 13:09); the Shedinja trap fails in the remakes because of when trading opens (`dQ335OKbVt0`, 8:06). -> step 10, "name the guard".
14. **The verdict is said either way.** "This one is unfortunately a failure" (`BKSWywJO2w8`, 12:09), of a trap he could not get out of.
15. **Why bother.** "There's a lot to learn about game design by examining how different mechanics and features can be used in unintended ways" (`x3p2F0hUsBc`, 14:12). "Games go through a lot of testing to make sure that stuff like this can never happen, whether it's accidental or intentional" (`dQ335OKbVt0`, 9:08).
16. **The engine's own safety valve is named.** "By design, Struggle is meant to stop battles from going on forever" (`r0L6c8PvF-0`, 5:02). This game has the same valve (`battleEngine.ts`), which is why the skill sends the hunt to screens, scenes and saves instead.

## What was changed for this game, and why

- **He saves by hand; this game saves by itself.** "Save inside it" became "reload at the worst moment", because here every moment is a save.
- **He counts a week-long escape as an escape.** For a game played by friends the skill puts a ceiling on it: over a minute with no sign of the way out is a dead save.
- **He tests finished cartridges nobody can patch.** Here the finding goes to somebody who can add the guard tomorrow, so each one names the smallest fix.
- **A grade he never needs was added:** who falls in (by accident, by curiosity, only on purpose), so that a contrived trap does not outrank a common one.
- **He does not write bug reports.** The finding format in `SKILL.md` section 5 is this project's, built from the order his videos tell a trap in.

## What must not be done with this

No writing in his voice, no "he would say", no claim that he has seen or approved anything here, and no long quotation: the lines above are short and each names its video. If a new line is quoted, find it in a video first and cite the id and the minute.
