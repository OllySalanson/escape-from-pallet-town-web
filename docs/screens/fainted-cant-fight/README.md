# A fainted Pokémon "can't fight"

With the cursor on a fainted Pokémon in YOUR TEAM (and the refusal when you try to take one), the line read as a rule: **Squirtle has fainted and cannot fight. Joy can revive it.** When it was your only Pokémon, it said **Joy can revive your only Pokémon.** Now:

| When | Before | After |
|---|---|---|
| Any fainted Pokémon | Squirtle has fainted and cannot fight. Joy can revive it. | Squirtle has fainted and can't fight. Joy can revive it. |
| Your only Pokémon | Squirtle has fainted and cannot fight. Joy can revive your only Pokémon. | Squirtle has fainted, and it's your only Pokémon. Joy can revive it. |

| Before | After |
|---|---|
| ![](before.png) | ![](after.png) |

The pictures were taken with a one-off copy of `tools/playtest/menusAudit.mjs <url> <dir> --only=your-team`, not committed. It sets the first Pokémon in the stored save to 0 HP, opens YOUR TEAM and moves the cursor onto it. The runs used `VITE_EPTW_TEST_MODE=pixels` builds without this change (before) and with it (after). The before build is an older `main` that still said "Nurse Joy", which `main` has since shortened to "Joy".
