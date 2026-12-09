# A hurt team shows on the rim's card in every window

**The feeling.** You step up to the pit for a second session, and before you jump you see your partner is still hurt from last time, and you go to JOY first because you chose to.

**The fault.** A second session can start with the partner still hurt: the save after mission 3 held CHARMANDER at 6/18. The rim's card already knows. The rail calls a team hurt below half its HP (`hub/railWarning.ts`), and the card's TEAM tile draws each Pokémon with its HP bar and a red HURT (`rimTeamTile`). But a card in a small window (1280x720 among them, and every phone) keeps all four tiles behind DETAILS, so the card showed only LAND, JOB, SKY and the clock. Nothing between CONTINUE and JUMP IN said the partner was hurt, and the landing was the first place its HP showed (the first session's look, 9 Dec 2026).

**The fix.** A hurt team's card is marked `is-hurt`. Where the tiles wait behind DETAILS (a short card along the foot, or a folded one down the side), that card keeps the TEAM tile out, alone, across the card's width, with its HP bars and HURT. It is the rule the second raid's short card already follows for its team. A card whose team is well is unchanged, and so is every card that already showed its tiles. No words were added.

## Pictures

From test-mode `pixels` builds of `main` (6faa60946) and of this change, both seeded the same way: the team's lead, a level-8 SQUIRTLE, at 9 HP, about a third of its HP and below the half the rail calls hurt. At 1280x720 the card stands down the side, folded; on the phone it stands along the foot, short.

| Window | `main` | This change |
|---|---|---|
| 1280x720 | ![before, 1280x720](before-1280x720.png) | ![after, 1280x720](after-1280x720.png) |
| A phone held upright (412x915) | ![before, phone](before-phone-portrait.png) | ![after, phone](after-phone-portrait.png) |

`menusAudit.mjs --fit` found nothing outside its screen in either window, before or after, and one text size on each.

## How they were made

```bash
VITE_EPTW_TEST_MODE=pixels npx vite build --outDir <dir>/escape-from-pallet-town-web
python3 -m http.server <port> --bind 127.0.0.1 --directory <dir>
node tools/playtest/menusAudit.mjs http://127.0.0.1:<port>/escape-from-pallet-town-web/ <out> --only=hall-rim --hurt --window=1280x720 --fit
node tools/playtest/menusAudit.mjs http://127.0.0.1:<port>/escape-from-pallet-town-web/ <out> --only=hall-rim --hurt --phone=portrait --fit
```

`--hurt` is new: it leaves the team's lead at 9 HP.
