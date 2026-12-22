# A fight taken up on CONTINUE, drawn at once

A reload mid-fight, then CONTINUE, showed a plain blue screen. The fight was running underneath with its first line up, unseen (playtest of 10 Dec 2026, fault 3).

The blue is the portal's cloud the title passes through into the game (`src/game/ui/cloudPass.ts`). It clears only when the scene it went to says it has landed, and only `BaseScene` ever said so. CONTINUE on a raid in flight goes from the harbour, before it draws, straight into the fight (or the raid) it was taken up at. So the cloud stood there until its 30 s fallback. Test mode never plays the cloud, which is why the same resume looked fine in a test-mode build. `BattleScene` and `WorldScene` now say they have landed.

- `before-3s.png` - main, 3 s after CONTINUE on a reload in the first raid's Pidgey fight: the cloud.
- `before-30s.png` - main, the same fight once the cloud's 30 s fallback ran out: there all along.
- `after-2s.png` - this change, 2 s after CONTINUE: the fight, its line up.
- `after-world-2s.png` - this change, a raid reloaded on the street rather than in a fight: drawn at once too.

Made on the plain dev URL at 1280x720 (not test mode, which skips the cloud): a fresh origin, NEW GAME, a partner, the jump, walk to the Pidgey and into its fight, reload, CONTINUE.
