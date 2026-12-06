# A Pokémon waiting by YOUR THINGS always comes home

A newcomer's first raid was lost with the PIDGEY it had caught. The PIDGEY waited one raid by YOUR THINGS where they fell (`run/lostHaul.ts`). Their second raid packed the smaller Satchel from Oak's starter kit and walked over everything on the way, so when the bag opened the PIDGEY met "No room in the pack! PIDGEY needs 4 squares, and 1 is free." Nothing said what to do. The bag listed only the things, and the PIDGEY was meant to come when the bag was opened again with room made. But a player standing on the bag opened only its search, so the PIDGEY never came at all.

Now the pack makes room for it, as it does for a mission's thing. It puts down the workshop's materials first, then money, then whatever frees the most squares, and never a favour's thing. What goes lies where the player stands, to take back later, and the same box says so. The PIDGEY comes however the bag is opened, and a bag searched empty stays where it is while a Pokémon still waits by it.

| | |
|---|---|
| Before: refused, and the bag lists only the things | ![](before.png) |
| After: "PIDGEY was waiting by your things! You put down 2 POTIONS here to make room for it." | ![](after.png) |

Both are from `tools/playtest/ai-player/act` as the portrait phone (412x915) on `VITE_EPTW_TEST_MODE=pixels` builds of this branch: before without the change, and after with it. Each comes from a new game whose first raid was lost with the PIDGEY by setting the team's HP to 0 and ending the clock (`WorldScene.resolveExpiredRun`). The second raid then walked to the bag picking up what lay on the way.
