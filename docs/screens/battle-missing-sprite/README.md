# A Pokémon whose picture never arrived

The captain's LORELEI fight (1 Dec 2026): her SHELLDER stood on its platform as a black square with a green line across it - Phaser's missing-texture square - while its plate said SHELLDER Lv 13.

![](reported.png)

The game fetches all 302 battle pictures as it boots. Shellder's front picture was on the published site and fine, so one of those fetches had failed on the player's line (Phaser tries a file three times, back to back), and nothing ever asked for it again: every fight with a SHELLDER for the rest of that session drew the square. The pale shape beside the WARTORTLE on the player's side is WARTORTLE's own curled tail, part of its back picture, not a second Pokémon.

Now a fight asks again for any picture it could draw that is not there (`battleTexturesFor` in `src/game/pokemon/battleTextures.ts`): both sides of every Pokémon's whole line on the field, a few times, two seconds apart, while the fight lasts. Until it comes the Pokémon is drawn from nothing rather than the square, and the moment it arrives it is drawn from its own picture.

| before (main, f80c9a79) | after |
|---|---|
| ![](before.png) | ![](after.png) |

Both are the same fight: a new save's SQUIRTLE caught by LORELEI's hunter, with `front/90.png` refused by the server from the game's boot until the fight had been on screen for two and a half seconds, so the boot's three tries and the fight's own first ask all fail.

Made with `tools/playtest/missingSprite.mjs` against test-mode builds of `main` (`--before`) and of this change:

    VITE_EPTW_TEST_MODE=1 npx vite build --outDir <build>
    node tools/playtest/missingSprite.mjs <build> <out> [--drop=front/90] [--before]
