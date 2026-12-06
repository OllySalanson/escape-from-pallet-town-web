# A new save's first loss says what Oak is about to do

While Joy's Center is still under the harbour's cloud, a team that comes home with nobody standing is brought round by Oak at the rail, for nothing: "They gave it everything! Here, let me see to them... There - right as rain." Before this change, the loss screen just before that told the player "Nurse Joy must revive somebody before you can raid". That's untrue, and a newcomer has no idea where Joy is yet. Now the screen reads the same rule Oak does, and says the starter kit is waiting.

| Before (`main`) | After |
|---|---|
| ![](before.png) | ![](after.png) |

Both come from `tools/playtest/ai-player/act` on a `VITE_EPTW_TEST_MODE=pixels` build at 1280x800, playing a brand-new save into its first raid. Each then sets the partner to 0 HP and calls `WorldScene.resolveExpiredRun()`, the clock running out. The before raid had also caught the Pidgey and picked up the medicine bag. The last line, under the "This raid" box, is the change. In both, pressing ENTER brings the player to the hall, Oak says his line and the partner is at full HP.
