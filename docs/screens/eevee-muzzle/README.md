# Eevee without the red plus

The fresh-phone hunt (2 Dec 2026, finding 6) saw a pure red (230,0,0) 3x3 plus
on the muzzle of Eevee's front sprite in BLUE's first fight: `before-battle.png`
is the hunt's close-up. It came with PokeAPI's FireRed/LeafGreen rip. No other
front or back sprite has that red.

`before-133.png` is `public/assets/pokemon/front/133.png` as it was on `main`;
`after-133.png` is the sprite after `scripts/repaint-pokemon-sprites.mjs`, which
paints the five pixels in the muzzle's own colours. `fetch-pokemon-sprites.mjs`
runs it after every fetch, so a re-fetch cannot bring the plus back.
`spriteAssets.test.ts` fails any shipped sprite carrying that red.
