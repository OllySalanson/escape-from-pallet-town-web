# Softlock picker: losing missions 1 and 2 on a new save

One session of the softlock-picker playtest (`.claude/skills/softlock-picker-playtest/`), 6 Dec 2026, on a test-mode pixels build of `main` at `8759c9aba`, 800x600, played with `tools/playtest/ai-player/act` from NEW GAME with nothing seeded. The question: can a newcomer who loses the first two missions in the worst ways, and reloads at the worst moments, always get back into a raid, and does the screen say how?

Six traps, six HELD. The rows are in `traps.md` beside the skill.

1. **Mission 1 lost on the clock by a player who never moves.** Standing on the landing tile from 5:00 to 0:00, answering only what forces itself up. Oak's lines came at 0:50 and 0:37, then "At 0:00 the hunters turn ENRAGED..." At 0:00, with 0:11 of the fifteen left, BLUE walked up ("Time's up, loser!"). His level 8 SQUIRTLE against a level 5 CHARMANDER, with FLEE: RAID LOST on the menu (`shots/last-stand-blue.png`). Lost; the line-up said CHARMANDER HELD, RAID PACK and the three Poké Balls TAKEN, the Potions HELD, which is what the save wrote. HELD.
2. **Reload on that wipe's line-up.** CONTINUE put the player outside the Arena with CHARMANDER at 0/18, and the gold chevron over the door (`shots/reload-after-first-wipe.png`). Into the hall, Oak: "They gave it everything! Here, let me see to them... There - right as rain." The rim offered mission 1 again, with the PIDGEY to catch and two Poké Balls in the pack. HELD; the 2 Dec toll in this spot is closed.
3. **Mission 2 lost at MEOWTH'S HOARD.** CHARMANDER GROWLed until "won't go lower!" and went down to a critical hit. PIDGEY knows only TACKLE, so it cannot lose on purpose with status moves. RUN (35%) got away first time, back beside the hoard with the bar saying SPACE FIGHT MEOWTH LV 3 (`shots/ran-from-the-hoard-guard.png`). Then PIDGEY alone, and the wipe. Home, Oak walks the player to Joy. HELD.
4. **Reload during that walk, both Pokémon fainted** (`saves/mission-2-lost-everybody-fainted.storage.json` boots here). CONTINUE puts the player on FOSSIL AVENUE with nothing on screen pointing anywhere (`shots/reload-everybody-fainted.png`). Walking into the hall, as a newcomer would, the rim says why and where: "NOBODY CAN JUMP YET: Everyone you have has fainted. Joy can revive them, out of the door and across the yard." (`shots/rim-nobody-can-jump.png`). Joy: "Shall I heal both of them? It's on the house!" HELD, at the price of a walk to the rim and back, about 20 seconds.
5. **Reload as the jump is pressed.** The act hands stepped the frames too coarsely to stop in the air: by the stop the raid had landed. CONTINUE: "Back where you left off, with 5:00 on the clock." HELD; a reload truly mid-fall is still untried.
6. **The pack's line-up after each wipe** agreed with the save each time (`raidLog`: what went, what came home, what was lost).

One thing seen on the way, not a trap: after trap 4's reload, the avenue shows no chevron. Before the hall the player has no sign that Joy is the way, and the rim is the first thing that says so. It costs one wasted walk.

## Later the same night

Six more traps, on a fresh save each time a new one needed it, and two of them did not hold. Both were fixed the same night.

- **TOLL, by accident: the chevron pointed at a rim that refuses.** A save that won mission 1 first try has begun only two raids, so the yard's gold chevron still shows. Mission 2 lost with everybody fainted, and a reload during Oak's walk to Joy, left it over THE RAID ARENA's door. Now it stands over Joy's door while she is the only way on (`docs/screens/way-to-joy/`).
- **TOLL, by accident: the lost bag beside MEOWTH'S HOARD never opened.** The bag lies where the player fell, beside the guard, so walking back onto it starts the guard's fight on the step that would have opened it. After the fight the compass said BOLTHOLE KEY: HERE and SPACE answered nothing. Now a never-opened bag underfoot opens on standing still (`docs/screens/bag-underfoot/`).
- HELD: giving the raid up with FLEE: RAID LOST at the last stand, the key in the pack. The key waits, and the team comes home standing.
- HELD: a search left open until 0:00. BLUE's line puts it away and holds the raid.
- HELD: reload as Oak sets off with the key. FAVOURS names the Policeman and where he is.
- HELD: reload as the cloud lifts off THE BOLTHOLE. The house opens and mission 3 is in hand, but Oak's scene at the door is skipped.
