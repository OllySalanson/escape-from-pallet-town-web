# Asset provenance

Every file under `public/assets` is listed here with where it came from and what
licence it carries. **Add the entry in the same change that adds the file.** The
alternative is what happened before this file was complete: answering "where did
this come from" required hashing shipped bytes against upstream downloads.

Provenance is recorded from the source, never inferred from a filename, a
folder, a mirror, or the fact that something is widely reused. Where a licence
could not be confirmed at the publisher, this file says so rather than guessing.

The build's `assets/packs/*.pack` files are not new assets: each is the PNGs
of one folder listed here, byte for byte, behind an index of their names
(`src/game/assets/assetPacks.ts`). They carry each file's own provenance and
licence, and are made from `public/` on every build rather than kept here.

## Verifying a claim in this file

Every "byte-identical to upstream" claim below is a Git blob SHA, so it can be
re-checked without downloading the file:

```sh
git hash-object public/assets/tileset.png
gh-axi api "repos/OllySalanson/escapeFromPalletTown/git/trees/main?recursive=1"
```

The two SHAs match when the file is byte-for-byte the upstream one.

## Carried over from the Unity original

`OllySalanson/escapeFromPalletTown` is the repository owner's own Unity game and
the source of this port's art. The owner has stated that the art in that project
is their own work and that this port may use it. One file below is the noted
exception - it came through that project but is not the owner's own work.

Every file in this table is byte-for-byte identical to the upstream path named,
verified by Git blob SHA on 2026-09-08 against `main`.

### Overworld

| File here | Upstream path | Blob SHA |
| --- | --- | --- |
| `Overworld.png` - the wide object sheet (`overworld`), **CC0, see below** | `Assets/Art/gfx/Overworld.png` | `c03c380c04a7e234c9cb681cc84ed2e097431706` |
| `tileset.png` - the ground tileset every map is drawn on (`classicTiles`), **origin not established, see below** | `Assets/Art/gfx/tileset.png` | `05325c7e049e20c11e82256029cc7a35623a15a5` |
| `character.png` - the walk and attack sheet every overworld figure is drawn from, **CC0, see below** | `Assets/Art/gfx/character.png` | `a50ceb040f5ad2821d1b4976c19ef2a849dd8fb3` |

### `Overworld.png` and `character.png` are ArMM1998's, and they are CC0

Both came through the Unity project, and both are traced past it to their real
author. They are **byte-identical** to `gfx/Overworld.png` and `gfx/character.png`
inside the author's own `gfx.zip` download:

> **Zelda-like tilesets and sprites**, ArMM1998, OpenGameArt, 2017-02-16.
> <https://opengameart.org/content/zelda-like-tilesets-and-sprites>
> **Licence: CC0 1.0 Universal**, <https://creativecommons.org/publicdomain/zero/1.0/>.
> The submission carries no Copyright/Attribution Notice: the author left no
> requirement beyond CC0.

```
2172a3629161c3c4a8c319efa5584f77d2ec28d6bf498b1d04e3e548e7717697  Overworld.png
```

Verified by downloading the author's own distribution and comparing bytes
(`curl -sSL https://opengameart.org/sites/default/files/gfx_3.zip`, then `cmp`).
CC0 requires no attribution; the credit above is voluntary, and it is here
because it is the only thing that makes the answer legible to the next person
who asks. Corroborating detail: both PNGs carry a 2016 GIMP `tIME`/`iTXt` chunk
matching the zip's own timestamps.

**One caveat, stated rather than hidden.** A commenter on that page in 2017
suggested the pack's *trees* were too close to Zelda: Minish Cap's, the author
disagreed and identified himself, and the commenter withdrew the accusation
("I take away my accusations"). Nobody has ever substantiated it, the pack has
over 165,000 downloads in nine years with no takedown, and it is recorded here
only so it is met knowingly rather than cold.

**How it is used.** `src/game/world/tileset/pokemonGround.ts` takes ground from
`tileset.png` and objects from this sheet, and that split is not a matter of
taste. Counting exact GBA 15-bit colours (every channel divisible by 8),
`tileset.png` is 30/33 = 91% and this sheet is 15/136 = 11%; their grass sits at
hue 152 and hue 123 respectively - a different colour of green rather than a
different shade - so the two **grounds cannot meet**. Objects travel between
them perfectly well, which is not a theory: `character.png` is from this pack and
every figure in the game has stood on `tileset.png` grass since the first commit.

`docs/tilesets/overworld-contact-sheet.png` is this sheet rendered readable, and
`tools/tileset/contactSheet.mjs` regenerates it for any sheet.

**`tileset.png` is very probably not original work, and this file should say so.**
30 of its 33 colours (91%) are exact GBA 15-bit values - multiples of 8 in every
channel - which is the signature of art taken off a Game Boy Advance rather than
drawn on a PC. Its grass is `#40b080`; FireRed/LeafGreen's grass shadow is
`#40b088`, the same hue to within 2 degrees. `Overworld.png`, which is known-CC0
PC art, scores 11% on the same test. This is not proof of a specific rip - no
byte-identical source sheet was found - but "the owner's own work" above is not
a safe reading of it either. The question is live, not closed.

### Battle

| File here | Upstream path | Blob SHA |
| --- | --- | --- |
| `battle/hud-box.png` - HUD panel, no longer loaded by the web client | `Assets/Art/Battle/hud-box.png` | `9efe8d233a2ce115d0b46134443772e1aa5b0601` |
| `battle/dialog-plain.png` - dialogue panel, no longer loaded by the web client | `Assets/Art/Battle/dialog-plain.png` | `4e9eb7ddb7def477a33e4b044f6692265b4508b4` |

Neither panel texture is loaded any more. Both are 32x32 frames, and every panel
in this game is drawn at a size those frames smear at, so `src/game/ui/pixelWindow.ts`
reproduces the shape at any size instead. They are kept here because
`hud-box.png` is the authority for that shape - its border colour and its clear
corners are what `pixelWindow` is sampled from.

`battle/background-grass.png` is the one derived file, so it matches no upstream
SHA: it is a single grassland panel cropped out of the montage sheet
`Assets/Art/Battle/Battle Backgrounds.png` in `c488ea6` ("Fix battle backdrop
asset", #30).

### Species sprites - replaced, see below

The seven species sprites used to be carried over from
`Assets/Art/Pokemons/{Front,Back}/<dexId>.png` in the Unity project. **They no
longer are.** They were replaced wholesale on 2026-09-19 with the
FireRed/LeafGreen sprites from PokeAPI - see "Ripped from commercial Pokemon
titles, knowingly" below for the source and its terms.

The reason was consistency as much as coverage: the Unity sprites shipped at
three different sizes (`front/1.png` was 64x64 while `front/4.png` was 36x44 and
`front/7.png` was 37x35), because each had been cropped to its own art. The
replacements are uniformly 64x64, which is what `spriteAssets.test.ts` bounds.

## `battle/orange-kid.woff2` - the UI typeface, CC0 from its designer

Orange Kid is Ray Larabie's 1999 replica of the EarthBound lettering, and it is
the typeface every battle line, HUD banner and field-guide heading is set in
(`src/style.css` declares it; `BATTLE_FONT` in `BattleScene.ts` and
`.objectives-menu` both name it).

- **Shipping.** `Orange Kid.woff2`, **version 4.001**, taken byte-for-byte from
  the WOFF2 webfont package on Typodermic's own public-domain page,
  <https://typodermicfonts.com/public-domain/> (the per-font desktop download
  beside it is `/assets/downloads/cc0-fonts/orange-kid.zip`). Downloaded
  2026-09-08.
- **Licence: CC0 1.0 Universal.** Confirmed at the publisher for *this* version,
  not carried over from the previous one. The page states the collection is
  released "under the official CC0 1.0 Universal public-domain dedication, with
  no rights reserved" and that you may "embed them in software, redistribute
  them, or sell them"; the WOFF2 package is the one it routes live website text
  to. The file's own name table says the same - name ID 0 is "Released in 2024
  under CC0 license. No rights reserved." and name ID 14 is
  <https://creativecommons.org/publicdomain/zero/1.0/>. Its `fsType` is 0, where
  the old build's was 4. No attribution is required; the credit above is
  voluntary.

### `battle/orange-kid-signs.otf` - the three signs Orange Kid lacks, three figures and a letter of our own

Orange Kid has no Pokedollar sign (U+20BD) and no female or male sign (U+2640,
U+2642, in NIDORAN♀ and NIDORAN♂), and its 6 and 9 read as its 0 and its 3 as
its 8, and the games write POKéMON with a small é however the words round it are
capitalised, so this is a seven-glyph OpenType face drawn here by
`scripts/draw-orange-kid-signs.mjs` and joined to the Orange Kid family for those
characters alone by `unicode-range` in `src/style.css`. The Pokedollar
is Orange Kid's own P, cell for cell on its grid, with the stem moved in a cell
and two bars through it; the female and male signs are its O's ring on the same
grid, with a cross under it and an arrow out of it; the 3, the 6 and the 9 are
drawn new on that grid, no wider than the ones they stand in for; and the capital
É (U+C9) is drawn as Orange Kid's own small é. The vertical
metrics, alignment zones and stem widths are copied from Orange Kid's tables;
the file is written by hand in the script, so it is byte-stable and has no other
source. It was `battle/pokedollar.ttf`, the Pokedollar alone, until 9 Dec 2026,
and `battle/orange-kid-signs.ttf`, the three signs, until 22 Dec 2026. **Licence: CC0 1.0**, as the face it is drawn after is, and
its name table says so.

### `src/game/ui/generated/orangeKidGlyphs.json` - the two faces above, cut to pixels

Not a file under `public/assets`, but shipped in the bundle: every glyph of the
two faces above at the sizes the game sets text in, cut to one-bit masks by the
game's own `ui/pixelText.ts` in a headless Chromium and written by
`tools/pixelText/bakeGlyphs.mjs` (`ui/bakedGlyphs.ts` says why it is shipped).
It holds only characters those two faces draw - a character they lack would be
the system's fallback font, which is not ours to ship, and is left out. **Licence:
CC0 1.0**, as both faces are.

### What this replaces, and why the licence question is now closed

The file that shipped until 2026-09-08 was `battle/orange-kid.ttf`, version
4.000, carried over from `Assets/Art/Battle/Orange kid.ttf` in the Unity project
(blob `8c1b9b2a1feca5e460ff9424d18556149fc8cd7b`). That build predates the CC0
release: its name table still carried the 1999-2009 Larabie copyright and pointed
at Typodermic's commercial licence page, which routes live website text to a
separate **webfont** licence - and `@font-face` is exactly that case. This file
recorded that as an open question rather than guessing.

Version 4.001 answers it at the publisher rather than around it, so the question
is closed by shipping the licensed build, not by reinterpreting the old one. The
4.000 TTF is deleted.

**The swap is metrically identical, which is what made it safe.** Both builds are
1000 units/em with the same `hhea` ascender/descender (978/-222) and the same
`usWin` metrics, and neither sets `USE_TYPO_METRICS`, so the one OS/2 field that
did change (`sTypoAscender`, 778 to 599) is not a field browsers read here. All
551 codepoints the old build mapped are present in the new one with **identical
advance widths**, verified again in Chrome: `measureText().width` matches to the
float across every battle string and all 100 characters at 8, 13 and 16px. Only
the rasterisation differs, because 4.001 is CFF where 4.000 was `glyf`. This
mattered because #64 had fixed battle dialogue losing the first character of
every line; that fix is `DialogBox` padding, and identical advances mean nothing
about it moved.

## `src/game/console/vendor/` - the house console's games, the owner's own

Not under `public/assets/`, but shipped all the same: each game the console in
the player's room plays is the owner's own work in a repository of its own,
built there and vendored here as built by `scripts/fetch-console-games.mjs` at
the commit that script names. Each folder carries the game's `LICENSE` and a
`SOURCE.json` with the repository, the commit and the module's sha256, which
`src/game/console/vendor.test.ts` reads back against the committed file.

- **`pallet-blocks/`** - [Pallet Blocks](https://github.com/OllySalanson/pallet-blocks),
  by Olly Salanson, MIT. Its module inlines the Orange Kid face (CC0, see the
  typeface section above) and synthesises every sound; it has no other assets.
  The vendored build is byte-identical to the module its GitHub Pages publishes
  at that commit.

## Site icons and link preview (`public/`, beside this folder)

- `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png` and `icon-512.png` are `icons/poke-ball.png`
  (below) scaled by whole numbers, one square per pixel, by
  `scripts/draw-site-icons.mjs`; the touch and home-screen icons sit on the title's cream
  (`#f8f5d7`) because iOS paints transparency black. Same authorship and licence
  as the icon. `manifest.webmanifest`, which names the two home-screen icons, was written here.
- `stolen-town.png` is byte-identical to `docs/readme/social-preview.png`,
  which `tools/readme/art.mts` draws from the game's own parts and writes to
  both places: the ship, sky and cloud are drawn in code (`src/game/film/`), and
  it carries the provenance of what else it draws from (the title's lettering as
  authored here, the houses from the harbour's tilesets, the figures from
  `characters/protagonist-red.png` and `followers/`). It is what a shared link to
  the published game unfurls as (`index.html`'s `og:image`).

## Pixel icons, authored for this repository

`icons/*.png` - the item, objective and raid-marker icons - were drawn for this
repository and are covered by it, except the furniture icons, which are
Emerald's own pieces shrunk (see `home-furniture.png` below). They replaced vector glyphs (a `✦` character in
the menus, tinted rectangles on the map) that read as placeholders inside a pixel
game.

- **Format.** Every icon is a 16x16 RGBA PNG: one map tile, and a whole divisor
  of the boxes the menus draw them in, so nothing is ever resampled.
  `src/game/ui/icons.test.ts` enforces the size and the file list.
- **Palette.** One shared outline (`#241f2e`) and a shade/base/light triple per
  hue, picked to sit on both the bright overworld tiles and the dark menu
  surfaces. A replacement icon only has to match the 16x16 size; matching the
  palette is what keeps the set looking like a set.
- **Contents.** `potion`, `super-potion`, `antidote`, `poke-ball`, `great-ball`,
  `field-kit`, `supply-crate`, `supply-cache`, `radio-mast`, `sign-post`, `oak-post`,
  `extraction-open` (the beacon rung's, since a raid's exits are rides), `landmark-worked`, the four packs
  `satchel`, `raid-pack`, `ranger-pack` and `hauler-frame`, plus the six
  Brock materials
  `radio-valve`, `cable-coil`, `parts-crate`, `lamp-oil`, `mooring-rope` and
  `linen-roll`, the held items `leftovers`, `focus-band`, `life-orb`,
  `quick-claw`, `never-melt-ice`, `charcoal`, `spell-tag` and `smoke-ball`, the
  `poke-flute`, the five evolution stones `thunder-stone`, `fire-stone`,
  `water-stone`, `leaf-stone` and `moon-stone`, `money`, the Pokedollars,
  the seven berries `oran-berry`, `sitrus-berry`, `pecha-berry`, `cheri-berry`,
  `rawst-berry`, `chesto-berry` and `aspear-berry`, the `pickaxe` and the
  `rubble` a buried exit is drawn as, the two fishing rods `old-rod` and
  `good-rod`, the `lockpick`, the five keys `weir-key`, `paddock-key`,
  `forester-key`, `garden-key` and `market-key`, the `card-key`, and the `locked-gate` and
  `locked-crate` a keyed exit and a locked cache are drawn as, the four crates with
  their lids up `supply-cache-ajar`, `supply-cache-open`, `locked-crate-ajar` and
  `locked-crate-open`, the
  `bicycle`, and the `repel`; and the jump-in card's `raid-clock`, `sky-day`,
  `sky-dusk`, `sky-night` and `padlock`, and the `home` the first jump's
  question stands beside what stays at home (a red roof over cream walls),
  drawn in code by `scripts/draw-briefing-icons.mjs` on the same palette (the
  sun in the Thunder Stone's gold).
  The materials are
  drawn in code by `scripts/draw-material-icons.mjs` and the held items by
  `scripts/draw-gear-icons.mjs` (character art and small shapes on the same
  palette, written out as PNG), so they are original to this repository and can
  be regenerated byte for byte; the `never-melt-ice` among them is redrawn at
  16x16 after FireRed's own 24x24 icon and coloured from its palette
  (`graphics/items/icon_palettes/never_melt_ice.pal` in pret/pokefirered at
  `037335f`), original drawing in FireRed's colours, and the `charcoal` and the
  `spell-tag` the same way after FireRed's own icons and `charcoal.pal` and
  `spell_tag.pal`, and the `smoke-ball` and `poke-flute` (drawn by the same
  script, the flute being the one key item in it) coloured from `smoke_ball.pal`
  and `poke_flute.pal` at the same commit. The five stones are drawn the
  same way by `scripts/draw-evolution-stone-icons.mjs`: one cut stone lit from
  the top left, five times, each in its own shade/base/light triple with its own
  mark cut out of it in the shared outline colour rather than added in a second
  hue - a bolt in yellow (`#b0781c`, `#f0b830`, `#ffe078`, chosen to stand beside
  the set's existing red and blue ones), a flame in orange (`#a02c14`, `#ec5a24`,
  `#ffa864`), a drop in blue (`#14548c`, `#2c94dc`, `#84d8f8`), a leaf in green
  (`#1c7434`, `#44b848`, `#9ce87c`) and a crescent in violet (`#443c6c`,
  `#7c74ac`, `#c4bce4`). The Thunder Stone's own rows are unchanged, so its file
  is byte-identical to the one that shipped.
  `money` is `scripts/draw-money-icon.mjs`: two pale sheets offset behind each
  other with the Pokedollar sign (a P with two bars) printed on the face, in a
  bleached green (`#9aa77e`, `#cfd8b6`, `#e8eed2`) and one warm ink
  (`#9c5b3a`). Flat and square-cornered on purpose - every shaded, rounded draft
  of it read as a tin or a jar, which is what every other icon in the Other
  pocket already is. It was `scrip.png`, with a plain seal where the sign is,
  until the money became the Pokedollar on 2026-09-23.
  `trainer-bag` is `scripts/draw-trainer-bag-icon.mjs`: a tan leather shoulder
  bag (`#7c4a24`, `#b8743a`, `#e0a05a`) lying on its side with its strap up and
  a Poke Ball rolled out of its mouth, the bag a beaten trainer drops. Drawn
  lying down so it never reads as one of the four packs, which stand up.
  `things-bag` and `things-bag-front` are `scripts/draw-things-bag-icon.mjs`:
  a blue canvas sack (`#24386c`, `#3a5ca8`, `#6a94dc`) standing up with its
  mouth open and dark (`#1a1424`, `#3a2c48`) and its neck tied with a gold cord
  (`#d8a030`, `#f8d870`, `#fff0c0`), YOUR THINGS on the raid's result card. The
  second file is the same sack from its lip down, drawn over the things so each
  is seen to go in. Blue so it never reads as a trainer's tan bag or a pack.
  `bell-rope` is `scripts/draw-bell-rope-icon.mjs`: an iron bollard (`#4a4f5c`,
  `#8a93a6`) with a coil of pale hemp round its neck (`#d9a75e`, `#a0743c`) and
  the rope running off the foot of the tile into the sea below. It is what THE
  DROWNED BELL's nook is drawn as on the map, in place of a signpost. Original
  to this repository.
  `oak-post` is `scripts/draw-oak-post-icon.mjs`: the wooden `sign-post`'s own
  post (`#6b4222`) under a board painted as a Poke Ball is, red over white
  (`#ff917b`, `#e25345`, `#a82f2c`; `#eff4fa`, `#9db0c4`, the `poke-ball` icon's
  own) with a button on the seam. It is one of Professor Oak's signposts, the
  three a THREE POSTS job sends a raid to, painted so it is never taken for a
  map's own wooden sign. Original to this repository.
  The twelve machines - `tm09-bullet-seed`, `tm11-sunny-day`, `tm13-ice-beam`,
  `tm18-rain-dance`, `tm23-iron-tail`, `tm28-dig`, `tm39-rock-tomb`,
  `tm40-aerial-ace`, `hm01-cut`, `hm03-surf`, `hm04-strength` and
  `hm06-rock-smash` - are `scripts/draw-machine-icons.mjs`:
  **one disc shape drawn twelve times**, lit from the top left, in the type colour
  of the move each teaches (Grass, Fire, Ice, Water, Steel, Ground, Rock, Flying,
  Normal, Water, Normal and Fighting; Rock is a khaki, `#756a2a`, `#b3a03c`, `#e2d68e`,
  kept clear of Dig's brown; Sunny Day's orange, `#b4561c`, `#ef8f2c`,
  `#fbd27a`, is held yellower than Rock Smash's; Rain Dance's blue, `#243f86`,
  `#3f6fcc`, `#93b8ee`, is deeper than Surf's), because that is how these games have always told one disc from
  another; Strength is Normal like Cut, so it is a warmer grey (`#8c6f5a`,
  `#c9a488`, `#efd6bf`) and the two never draw as one picture. An HM's centre
  is a slot rather than the TM's pinhole, so the four machines that are never
  used up do not read as the same object as the eight that are; the eight that
  shipped before HM04, the nine before TM39 and the ten before the weather
  discs are byte-identical.
  The vale's secret finds - `chart-piece-1`, `chart-piece-2`, `chart-piece-3`,
  `helix-fossil` and `dome-fossil` - are `scripts/draw-relic-icons.mjs`, drawn
  here as character art on the set's own outline: three torn corners of one
  parchment chart (`#f2e3b6`, `#d9c28a`, `#b39a5e`) with blue sea (`#5b8fd6`,
  `#9cc3ea`) and a red dotted course (`#d9442b`), and two shells set in stone
  (`#6b604f`, `#9a8d7a`, `#c9bda5`, `#e8dfcc`; shell `#8a5a3a`, `#c48a52`,
  `#e6b77d`). Original to this game; nothing is cut from FireRed.
  The treasure map's two - `bottled-chart` (a sea-green bottle, `#2f7a5c`,
  `#5fb38a`, `#b8ead0`, with a rolled chart inside and a cork) and `sea-chest`
  (iron-bound oak, `#5a3820`, `#8c5a2e`, `#b98048`, bands `#4a4a58`,
  `#8a8aa0`, and a brass lock `#d9a520`, `#f6d860`) - are drawn in the same
  script on the same outline. Original to this game.
  The four errand things - `oaks-parcel`, `medicine-bag`, `brocks-crate` and
  `old-amber` - are `scripts/draw-errand-icons.mjs`, character art on the set's
  own outline in palettes of their own: brown paper and white string with a
  red-stamped label, a white doctor's bag with a red cross, steel-banded planks
  with a grey stone on their face, and a lump of amber (`#f6c45a`, `#e8962e`,
  `#b5641b`) with something dark (`#4a2a14`) inside. The two asked by people
  about the harbour - `ships-log` and `gold-teeth` - are the same script: a
  log in navy cloth (`#3d5d92`, `#283f68`, `#6489c2`) with a gold anchor and
  the pages' edge, and a plate of gold teeth on a pink gum (`#ef8fa4`,
  `#c25c76`) open on a dark gap - and `favour-ask`, the favours list's mark
  for somebody who wants a word: the cream bubble with a red "!" the harbour
  draws over them. Original to this repository; the names are
  FireRed's where FireRed has the thing (OAK'S PARCEL, OLD AMBER, GOLD TEETH),
  the drawings are not.
  The harbour's six missions (`src/game/base/bankMissions.ts`) are the same
  script on the same outline: `tackle-box` (green-painted tin, `#5aa864`,
  `#3c7a48`, `#9ad8a0`, a steel handle and clasp and a red-and-white float),
  `watering-can` (the same green, with its spout), `ships-bell` (brass in the
  amber's golds on a wooden yoke, a dark clapper under it), `champion-belt` (a
  red strap through a gold plate with a red stone), `coin-case` (brown leather
  with a steel clasp and a gold coin) and `sun-hat` (straw, `#f0d890`,
  `#d8b060`, `#a8803c`, with a red ribbon). Original to this repository; COIN
  CASE is FireRed's name for the thing, the drawing is not.
  The ladder's other four missions (the guided-missions plan, 4 Dec 2026) are
  the same script on the same outline: `bolthole-key` (a brass key in the
  amber's golds with a red tag on a string), `pattern-book` (a book in the
  tackle box's green, a pinned paper pattern on its cover and a steel needle
  through it), `library-book` (brown leather with a gold label and a red
  ribbon) and `feed-sack` (straw sacking, tied at the neck, with a green
  sprig). Original to this repository.
  `favour-pin.png` (beside the set rather than in it, because it is 7x10, not
  16x16) is the same script too: the red pin the favours list puts a favour's
  place on - a pushpin's round head in the
  Center's reds (`#d94848`, `#a83030`) with a white lit edge (`#fbf8ef`), on a
  steel point (`#7d8794`), in the set's outline. Original to this repository.
  The seven berries are `scripts/draw-berry-icons.mjs`: each redrawn by hand at
  16x16 after FireRed's own 24x24 berry icon, because about twenty pixels of
  fruit will not go into sixteen without resampling, and coloured with that
  icon's own palette (`graphics/items/icon_palettes/<berry>_berry.pal` in
  pret/pokefirered at `037335f`), so what ships is original drawing in
  FireRed's colours rather than a cut of its pixels. The `pickaxe` (steel on a
  wooden haft) and the `rubble` (a heap of warm grey stones, a colour of its own
  so it never reads as FireRed's Rock Smash rock) are
  `scripts/draw-dig-icons.mjs`, on the set's own palette. The `old-rod` and
  `good-rod` are `scripts/draw-rod-icons.mjs`: one rod drawn twice with its
  line hanging from the tip, told apart the way FireRed tells its rods apart -
  plain cane (`#d9b46a`, `#9c7438`) with a steel reel, and blue (`#7fb4e0`,
  `#3f6f9d`) with a red one (`#c8443c`, `#ff8a70`).
  The `bicycle` is `scripts/draw-bicycle-icon.mjs`: drawn by hand at 16x16,
  side on, because FireRed's own bag icon is 24x24 and will not go into the set
  without resampling, and coloured from that icon's palette
  (`graphics/items/icon_palettes/bicycle.pal` in pret/pokefirered at
  `037335f`): the dusky red frame `#b46262` with its pale highlight `#f6acac`,
  grey rims `#b4b4b4` and hubs `#626262`. Original drawing in FireRed's
  colours, not a cut of its pixels.
  The `ride-bike`, `ride-boat`, `ride-minecart` and `ride-bird` are
  `scripts/draw-ride-icons.mjs`: a raid's four ways home as the compass and
  Oak's wireless show them, drawn by hand at 16x16 on the set's own outline, in
  colours near those of the ride standing on the map (`exit-vehicles.png`,
  `rides/pidgeot.png`). Original drawing, not a cut of either sheet's pixels.
  The `repel` is `scripts/draw-repel-icon.mjs`: drawn by hand at 16x16 on the
  set's own palette, a spray can (`#2c6c78`, `#48a4b0`, `#9cdce0`) with a white
  label, a grey nozzle and a puff of mist off it. Teal rather than FireRed's
  colours so it is never taken for the purple `antidote` in the same pack.
  Original drawing, nothing cut.
  `supply-cache-ajar`, `supply-cache-open`, `locked-crate-ajar` and `locked-crate-open` are
  `scripts/draw-open-crate-icons.mjs`: the set's own two crates with the lid coming up and
  tipped back, redrawn from their shut pictures' own colours. Original drawing, nothing cut.
  The `lockpick`, the five keys, the `card-key`, the `locked-gate` and the `locked-crate` are
  `scripts/draw-lock-icons.mjs`, on the set's own palette: a hooked steel pick
  on a bound violet grip; **one brass key drawn five times** (`#f1d27a`,
  `#c79a3a`, `#8a6420`) with its bow in a colour of its own - blue, tan, green,
  pink and red - so five keys in one vault are five things; the `card-key`, a
  white plastic card with a blue stripe (`#3f5f8f`) and the padlock's brass for
  its chip, after FireRed's own Card Key rather than cut from it; and a plank gate
  between posts and an iron-bound crate, each carrying the same brass padlock
  (`#f1c84a`, `#b8862a`, steel shackle `#97a3b2`) so a lock reads as a lock
  wherever it is drawn. Original to this repository; `--preview=` writes the
  set side by side at eight times its size.
  The four packs - `satchel`, `raid-pack`, `ranger-pack` and `hauler-frame` - are
  `scripts/draw-pack-icons.mjs`: **one silhouette drawn four times**, each a
  little taller and a little more built than the last, in oilcloth
  (`#5b4e39`, `#7a6a4f`, `#9c8a68`), canvas (`#3a5c44`, `#4f7d5c`, `#6fa37c`),
  ranger blue (`#2d5069`, `#3f6f8d`, `#5f97b6`) and steel (`#454c58`, `#6d7684`,
  `#9aa4b2`), over one shared strap and buckle brown. Which pack you are wearing
  is the decision the loadout screen exists to ask, so the four have to be
  legible against each other at 16px and without reading the word beside them.
  The same four **on a figure's back** are no file at all: `src/game/look/wornPack.ts`
  draws them as rows of pixels in those colours and lays them into the player's
  sheet at run time. Original to this repository.
  `landmark-worked` is `scripts/draw-worked-landmark-icon.mjs`: the same mast
  `radio-mast` draws, with the one difference a player has to read at 16px and
  at a glance - the beacon lit green (`#9be27a`, the colour a door you opened is
  already drawn in) with the signal coming off both sides of it, instead of one
  dark red lamp and a broken pair of arcs.

### `storage-chest.png` - THE CHEST in THE BOLTHOLE, shut and open

Drawn for this repository by `scripts/draw-storage-chest.mjs`, pixel by pixel:
two 16x16 frames side by side. The shut chest is the `sea-chest` icon's own
art (same outline `#241f2e`, oak `#5a3820`, `#8c5a2e`, `#b98048`, iron bands
`#4a4a58`, `#8a8aa0`, brass lock `#d9a520`, `#f6d860`); the open frame is drawn
on the same colours with the lid's dark inside raised and the chest's mouth
`#1a1418` catching the brass light. Original to this repository; nothing is cut
from any Pokémon game.

### `great-library.png` - THE GREAT LIBRARY, its front and its room

Drawn for this repository by `scripts/draw-great-library.mjs`, pixel by pixel
in FireRed's manner (15-bit colours, a dark outline, light from the top left),
and nothing in it is taken from anywhere: the building's front (a portico of
four columns under a pediment, GREAT LIBRARY cut into its frieze in the
script's own 3x5 lettering), the room's boards, panelled walls, bookcases,
stacks, back windows (one each for day, dusk and night), globe, fern, runner
and mat, the librarian's desk, a
wooden lectern in each of six book colours, and the golden plinth open and
chained shut, and for the treasure map the end bookcase swung open on its hinge
onto a lamp-lit arch and the smugglers' chest standing open. The board the
treasure map is pinned on in THE CHART ROOM is no file either:
`src/game/treasure/chartWall.ts` paints the chart from the vale's own map file
(SMUGGLERS' COVE, its lettering the script's own), and its frame and what is
pinned from the save. The open book read full screen, its plinth and the reading room
behind it are no file at all: `src/game/library/bookArt.ts` paints them at run
time to the size of the window. Original to this repository.

### Third-party packs considered and not used

Kenney's [Roguelike/RPG pack](https://kenney.nl/assets/roguelike-rpg-pack) was
downloaded and its licence confirmed CC0 at source, both on the asset page and in
the `License.txt` inside the archive. It was not used: its 16x16 props are drawn
in a muted medieval palette that fights this game's bright tiles, and it has
nothing for a Poke Ball, an extraction pad or a radio mast, so half the set would
have had to be drawn anyway and the result would not have read as one set.
Nothing from it ships here.

## `characters/*.png` - RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly

The twenty-one overworld character designs are **Pokemon FireRed/LeafGreen art,
ripped from the commercial game**. The rights holders are Nintendo, Creatures and
Game Freak. This is not the repository owner's work, it is not CC0, and no licence
from the rights holder covers it. It ships because the owner ruled on 2026-09-19
that ripped commercial Pokemon art is accepted knowingly for this personal,
non-commercial fan game, with FireRed/LeafGreen as the adopted art direction
(`eptw-adopt-art-direction`). It is recorded here in those words so the decision
stays visible rather than becoming an assumption.

- **Source.** The Spriters Resource, Pokemon FireRed / LeafGreen, "Overworld
  NPCs" - <https://www.spriters-resource.com/game_boy_advance/pokemonfireredleafgreen/asset/3698/>,
  uploaded by **FrenchOrange**, 238x2967, fetched 2026-09-19 from
  `https://www.spriters-resource.com/media/assets/4/3698.png`. The two
  protagonist designs are the Red and Leaf rows of that same sheet.
- **The publisher's terms**, read at <https://www.spriters-resource.com/page/tou/>
  on 2026-09-19 and quoted exactly:
  > "Content on these sites may not be used in any commercial works. These
  > include, but are not limited to, paid games, free games with in-app purchases
  > or advertisements, monetized videos, and other websites displaying
  > advertisements. This also includes anything 100% free being published to an
  > established market place (e.g. Steam, Apple's App Store, or Google Play)."

  and:
  > "Taking content in its original format from this website and distributing it
  > elsewhere without prior consent or credit to its origin will also result in
  > contact being made with those seen fit to have it removed as this is also
  > viewed as theft."

  Those are the publisher's terms for their rips. They are not a licence from the
  rights holder, and nothing here should be read as one.
- **What that means here.** The game is non-commercial, carries no advertising
  and is on no marketplace, which is inside the first clause - and putting it on
  one would put it outside. The second clause is why **the source sheet is never
  committed**: what ships is cut and rearranged frames, credited to their origin
  in this entry. Do not add a sheet from that site in the format it was
  downloaded in.
- **How they were cut.** `scripts/cut-frlg-characters.mjs` is the whole method and
  names the source row of every design. Each 16x24 cell is keyed out of the
  sheet's orange ("used") or green ("unused") backing and placed on a 16x32 frame
  with the soles on row 27, in the rows and columns `src/game/playerFrames.ts`
  reads from `character.png`: a row each for down, right, up, left; columns idle,
  step, idle, step. Every file is 64x128 RGBA. `characterDesigns.test.ts` holds
  the file list, the size, the sole line and the absence of any backing colour.

| File | Row on the source sheet (top edge, px) |
| --- | --- |
| `characters/protagonist-red.png` | 42 |
| `characters/protagonist-leaf.png` | 67 |
| `characters/lass.png` | 192 |
| `characters/heavy-man.png` | 217 |
| `characters/scientist.png` | 242 |
| `characters/boy.png` | 267 |
| `characters/youngster.png` | 292 |
| `characters/woman.png` | 492 |
| `characters/bald-man.png` | 642 |
| `characters/old-man.png` | 725 |
| `characters/old-woman.png` | 775 |
| `characters/straw-hat.png` | 800 |
| `characters/bug-catcher.png` | 825 |
| `characters/hiker.png` | 875 |
| `characters/cooltrainer.png` | 1184 |
| `characters/beauty.png` | 1309 |
| `characters/sailor.png` | 1334 |
| `characters/prof-oak.png` | 117 |
| `characters/nurse-joy.png` | 342 (standing) |
| `characters/bill.png` | 984 |
| `characters/brock.png` | 1709 (standing) |
| `characters/blue.png` | 92 |
| `characters/misty.png` | 1734 (standing) |
| `characters/lt-surge.png` | 1759 (standing) |
| `characters/koga.png` | 1809 (standing) |
| `characters/sabrina.png` | 1834 (standing) |

The second cast - twenty-eight more classes of person, for the map maker - was
cut on 2026-10-10 by `scripts/cut-frlg-people.mjs` from **pret/pokefirered**
(commit `037335f`, the FireRed decompilation the nine named figures above were
checked against): one file per person in
`graphics/object_events/pics/people/`, in the game's own frame order, the
right-hand facing drawn as the left one mirrored exactly as the game draws it,
on the same 16x32 grid and sole line, colours left as pret's palettes write
them (which is how this sheet's came). Nothing from pret is committed; same
ruling, same rights holders.

| File | pret file |
| --- | --- |
| `characters/black-belt.png` | `black_belt.png` |
| `characters/camper.png` | `camper.png` |
| `characters/picnicker.png` | `picnicker.png` |
| `characters/fisherman.png` | `fisher.png` |
| `characters/swimmer.png` | `swimmer_m_land.png` |
| `characters/swimmer-woman.png` | `swimmer_f_land.png` |
| `characters/tuber-boy.png` | `tuber_m_land.png` |
| `characters/tuber-girl.png` | `tuber_f.png` |
| `characters/little-boy.png` | `little_boy.png` |
| `characters/little-girl.png` | `little_girl.png` |
| `characters/rocker.png` | `rocker.png` |
| `characters/channeler.png` | `channeler.png` |
| `characters/gentleman.png` | `gentleman.png` |
| `characters/rich-boy.png` | `rich_boy.png` |
| `characters/crush-girl.png` | `crush_girl.png` |
| `characters/cooltrainer-woman.png` | `cooltrainer_f.png` |
| `characters/poke-maniac.png` | `poke_maniac.png` |
| `characters/rocket-grunt.png` | `rocket_m.png` |
| `characters/rocket-grunt-woman.png` | `rocket_f.png` |
| `characters/policeman.png` | `policeman.png` |
| `characters/captain.png` | `captain.png` |
| `characters/chef.png` | `chef.png` |
| `characters/clerk.png` | `clerk.png` |
| `characters/gym-guide.png` | `gym_guy.png` |
| `characters/worker.png` | `worker_m.png` |
| `characters/worker-woman.png` | `worker_f.png` |
| `characters/man.png` | `man.png` |
| `characters/cameraman.png` | `cameraman.png` |
| `characters/lorelei.png` | `lorelei.png` |
| `characters/bruno.png` | `bruno.png` |
| `characters/agatha.png` | `agatha.png` |
| `characters/lance.png` | `lance.png` |
| `characters/giovanni.png` | `giovanni.png` |

Lorelei, Bruno, Agatha and Lance were added on 2026-11-22, when the Elite Four
took over from the gym leaders as the four hunters after Blue
(`src/game/world/hunters.ts`). They are named people, and pret's file is that
person by construction. Lorelei walks; Bruno, Agatha and Lance are three
frames, one a facing, because FireRed only ever stands them in their rooms, so
the cut repeats each as its own step. Giovanni was added on 2026-11-28 on the
same terms, as the one hard hunter from a save's fifth raid; pret's file has
his stride, so he walks.

Seventeen of the file names describe what the figure looks like on screen. They
are this repository's labels, not a claim about what the game calls that sprite.

The last nine are the exception, and they are a claim. Professor Oak, Nurse Joy,
Bill and Brock are the base's four people (`src/game/world/characterDesigns.ts`,
kind `named`), so casting a lookalike would have been worse than no art. Which
row of an unlabelled sheet holds which person was settled against
`pret/pokefirered`, the FireRed decompilation, whose object-event graphics are
one file per character and named (`graphics/object_events/pics/people/`):
`prof_oak`, `nurse`, `bill` and `brock` were each matched frame for frame
against the sheet, and the match is exact. **Nothing was taken from the
decompilation** - it was read to identify a row and no pixel of it ships; every
byte here is cut from the sheet above by `scripts/cut-frlg-characters.mjs`, as
the other seventeen are.

The five hunters (`src/game/world/hunters.ts`) were added on 2026-09-23 on the
same terms and by the same method: Blue, Misty, Lt. Surge, Koga and Sabrina are
named people, so each row was matched frame for frame against
`pret/pokefirered`'s `blue`, `misty`, `lt_surge`, `koga` and `sabrina`
object-event graphics, and again nothing of the decompilation ships. Blue is
the rival and walks; the four gym leaders stand in their gyms all game and are
*standing* figures like the two below. Since 2026-11-22 the hunters after Blue
are the Elite Four (above); Misty and Koga still stand in their gyms, and Lt.
Surge and Sabrina wait for theirs.

Two of the four are marked *standing*: the sheet gives them four cells, one a
facing, and no walk cycle, because the game draws them at a counter all day. The
cut repeats each cell across that facing's idle and step columns, and gives back
the one pixel the sheet draws a standing figure higher inside its cell, so all
twenty-six stand on the same sole line. Nurse Joy's fourth cell is her bow, not a
right facing, so since 2026-12-06 her right row is her left cell mirrored
(`MIRRORED_RIGHT` in the cut script), as FireRed flips it; before that she bowed
whenever she turned right. The bow itself is no longer shipped.

## Flagged: `tileset.png`, the sheet every map's ground is drawn from

Its origin is **not established**, and it is the file with the most exposure
because it is the one that ships in every frame of the overworld.

- It is 128x208 - 8 x 13 = 104 tiles - and it is not in ArMM1998's pack; it was
  compared against all nine files there.
- It carries a Photoshop ICC profile where the two ArMM1998 files carry GIMP
  metadata, and it arrived in the same unnamed "basic assets" Unity commit.
- **The pixels say it is GBA Pokemon-family art**: 30 of its 33 colours (91%)
  are exact GBA 15-bit values - every channel divisible by 8 - which art drawn
  on a PC essentially never is by accident, and its grass base `#40b080` differs
  from the FireRed/LeafGreen grass `#40b088` by 8 in one channel. It is not
  byte-identical to any FRLG sheet, so it is a fan set drawn in the GBA palette
  or a recolour rather than a straight rip - but it is not independent work in
  an independent style, and no licence has been found for it.

This is recorded so the decision is made deliberately rather than by omission.
Replacing it is a change to `CLASSIC_TILESET`'s tile numbers and to nothing else:
maps name materials and roles, never tiles.

## Flagged: one file that is not the owner's own work

Unlike `characters/*.png` above, which the owner has ruled on, this one came
through the Unity project and is not settled. It is recorded here so the
decision gets made deliberately rather than by omission. The typeface used to sit
beside it; that question is closed above.

### `battle/background-grass.png` is ripped from a commercial game

The montage sheet it was cropped from carries an attribution painted into the
image itself: *"Pokémon Platinum Battle Backgrounds, ripped by Professor Valley,
for use only at The Spriters Resource and Pokemon Valley"*. That is a commercial
game's asset, and the stated permission does not cover this repository.

## Ripped from commercial Pokemon titles, knowingly

The repository owner ruled on 2026-09-19 that this is a personal fan game, that
fan assets are acceptable for it, and that the repository stays public. **These
files are therefore here on purpose, and this section is what "knowingly" means:
the source and the publisher's own terms, quoted rather than summarised, so the
position can be re-read rather than remembered.**

This is not a new exposure. `tileset.png` and the previous species sprites were
already Game Boy Advance Pokemon art - the GBA renders 15-bit colour, so every
colour it can display lands on an exact multiple of 8 in 8-bit RGB, and 91% of
`tileset.png`'s 33 colours and 100% of the old sprites' do. For contrast, 11% of
`Overworld.png`'s do. That test is reproducible against any file here.

### `frlg-tiles.png` - the second overworld sheet

- **Source.** Pokemon FireRed/LeafGreen outdoor tileset, from The Spriters
  Resource: <https://www.spriters-resource.com/game_boy_advance/pokemonfireredleafgreen/>,
  asset 3863 ("Tileset 2", 477x800), submitted by **fabnt**. Downloaded
  2026-09-19. That sheet carries the ripper's own note painted into the image:
  *"Pokémon FireRed/LeafGreen outdoor tileset. Ripped by fabnt. No credit
  needed."*
- **Rights holder.** Nintendo / Creatures / Game Freak. The ripper's "no credit
  needed" is the ripper's position, not a licence from them.
- **Licence, exactly as The Spriters Resource states it**
  (<https://www.spriters-resource.com/page/tou/>):

  > "Content on these sites may not be used in any commercial works. These
  > include, but are not limited to, paid games, free games with in-app purchases
  > or advertisements, monetized videos, and other websites displaying
  > advertisements."

  > "Taking content in its original format from this website and distributing it
  > elsewhere without prior consent or credit to its origin will also result in
  > contact being made with those seen fit to have it removed as this is also
  > viewed as theft."

- **How this repository sits against those two clauses.** The first is satisfied:
  this game is non-commercial and carries no advertising or purchases. The second
  is why **no Spriters Resource sheet is committed here in its original format.**
  `frlg-tiles.png` is a cut: the tiles this game needs, lifted individually and
  rearranged onto a new 20x31 grid that matches nothing on the source sheet. The
  source sheet is not in this repository and must not be added to it.
- **One pixel edit, recorded.** The trees, the tree column and the 1x1 bush were
  cut from a part of the source sheet where the ground under them is FireRed's
  *shaded* forest grass, `#38a898`, while every ground material and every other
  object uses the route grass `#70c8a0`. Standing one on the other drew a hard
  teal rectangle round the foot of every tree. `scripts/reground-frlg-objects.mjs`
  moves that one colour - 1415 pixels, and it appears nowhere else on the sheet -
  leaving the tree's own shadow (`#388860`) untouched. The script is idempotent
  and `--check` fails if the file ever regresses.
- **One strip added, recorded.** FireRed draws the broadleaf's crown five pixels
  taller than its 3x3 block, over the grass of the tile above it, and the cut
  took only the block - so every tree stood with the top of its crown sliced
  flat. `scripts/cut-frlg-tree-brim.mjs` lifts that strip off the same source
  sheet (the three cells above the first tree of its tree column), keeps the
  crown's own four colours and makes the grass round them transparent, and
  writes it to three cells of the cut that were empty (`FRLG_OBJECTS.TREE_BRIM`).
  Nothing is drawn: every pixel is the source's. `--check` compares the strip
  with the source again.
- **What was cut.** Eight ground materials with a complete 13-tile edge set;
  three 3x3 nine-slices (shallow water, deep water, tall grass); sixteen
  multi-tile objects (trees, a ledge run, a cliff face, a bridge, a market stall,
  a shop front, a plaza stair, boulders, crates); and fifteen single tiles.
  `src/game/world/frlgSheet.ts` names every one of them and
  `frlgSheet.test.ts` reads each coordinate back out of the PNG, so this list
  cannot drift from the file.

### `frlg-base.png` - the base's four rooms and Bill's cottage

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-tiles.png` and `characters/*.png` above: Pokemon FireRed/LeafGreen art,
rights holders Nintendo / Creatures / Game Freak, no licence from them.

- **Sources.** Five uploads to The Spriters Resource's FireRed/LeafGreen page
  (<https://www.spriters-resource.com/game_boy_advance/pokemonfireredleafgreen/>),
  all downloaded 2026-09-24 from `https://www.spriters-resource.com/media/assets/4/<id>.png`:
  - asset **3724**, "Pokémon Center / Mart" (523x760), uploaded by **FrenchOrange** -
    the Pokémon Center room;
  - asset **3729**, "Bill's House" (250x200), contributor **Sam Webster**, whose note
    is painted into the image: *"Bill's house ripped from Fire Red by Sam Webster.
    No credit needed"* - Bill's cottage inside;
  - asset **3733**, "Rocket Warehouse" (480x464), uploaded by **FrenchOrange** -
    Brock's workshop;
  - asset **3771**, "Pallet Town" (1032x376), uploaded by **FrenchOrange** -
    Professor Oak's Lab, and the bed from the player's house upstairs;
  - asset **3862**, "Tileset 1" (1096x1090), contributor **fabnt** (*"Pokémon
    FireRed/LeafGreen buildings tileset. Ripped by fabnt. No credit needed."*) -
    the blue-roofed cottage Bill's door is in, and the corrugated-iron shed
    that is Brock's workshop from the yard.

  A "no credit needed" is the ripper's position, not a licence from the rights
  holder.
- **The publisher's terms** are the two clauses quoted under `frlg-tiles.png`
  above, and this file sits against them the same way: the game is
  non-commercial, and **none of the five source images is committed**. What ships
  is a cut: named pieces lifted out of the renders and packed onto a new 20x17
  grid that matches none of them.
- **How it was cut, and the edits made.** `scripts/cut-frlg-base.mjs` is the
  whole method: it names the source cell of every piece and writes
  `src/game/base/generated/basePieces.ts`, which is the only thing in the game
  that knows where a piece sits on the sheet. Four kinds of change are made, each
  named in the script where it is made: a floor an object was drawn on is made
  transparent where the object travels to another room (Oak's machine into
  Brock's workshop, a lab bookcase and the bed into the others); the lab
  bookcase standing in Bill's cottage has its books painted out with the
  bookcase's own back panel, so the shelves are empty; two plain wall tiles are
  put back together where the source only ever has something hung on them; and
  a door mat, which every render draws hanging half a tile off the room's foot,
  is cut from its own top edge. Some pieces are assembled a cell at a time
  from cells of the same render rather than cut as one rectangle - the Center's
  side walls, the warehouse's two side walls, and the warehouse generator,
  whose shadow cell beside the render's west wall is given the half shade its
  other two columns throw. Two 7-pixel Poké Balls, set on Joy's counter,
  are drawn by the script rather than cut.

### `frlg-home.png` - THE BOLTHOLE, the player's own house

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-tiles.png` and `characters/*.png` above: Pokemon FireRed/LeafGreen art,
rights holders Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** pret/pokefirered, the community decompilation of FireRed
  (<https://github.com/pret/pokefirered>), pinned at commit `037335f` - the same
  commit the battle rules are read from. The files read are the interior
  tileset every FireRed house is drawn from, `data/tilesets/primary/building/`
  (`tiles.png`, `metatiles.bin`, `palettes/*.pal`), the player's house's own
  secondary tileset `data/tilesets/secondary/generic_building_1/`, and the two
  maps of that house, `data/layouts/PalletTown_PlayersHouse_1F|2F/map.bin`,
  fetched 2026-10-10 from `https://raw.githubusercontent.com/pret/pokefirered/037335f/`.
  The repository is a reconstruction of the game's own data, so the pixels are
  Nintendo's; nothing in it licenses them.
- **None of the source files is committed.** What ships is drawn pieces packed
  onto a new 16x13 grid that matches nothing in the source.
- **How it was drawn, and the edits.** `scripts/cut-frlg-home.mjs` is the
  whole method: every piece is named by the 16x16 metatiles FireRed's own map of
  the player's house lays it out in, and drawn the way the Game Boy Advance
  draws a metatile - four 8x8 tiles on a bottom layer and four on a top, each
  with its own palette and flips, colour 0 clear. It writes
  `src/game/base/generated/homePieces.ts`, the only thing in the game that
  knows where a piece sits on the sheet. Two edits are made: the upstairs rug is
  drawn twice more with its green palette entry swapped for the red and the blue
  FireRed's own palettes already hold, so the rug can be the colour of the
  player's starter. The door mat, which FireRed hangs half a tile across the
  foot of the room, is drawn across both rows and cut from its own top edge, as
  the base's other mats are. The front-room window is drawn twice more in the
  same way, its panes and their edges (the second palette's white and palest
  blue, on the window's own layer, above its sill) turned to dusk and to night,
  with five star pixels set on the night one.
- **Two pieces are not FireRed's**: the October jack-o'-lantern and the
  December tree are drawn by `scripts/cut-frlg-home.mjs` itself as pixel tables
  (written for this game, 2026-10-10, no source), in FireRed's outline weight
  and lit from the top left like the rest of the house.

### `frlg-kanto.png` - Kanto's own outdoor art, for Viridian City

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-tiles.png` and `characters/*.png` above: Pokemon FireRed/LeafGreen art,
rights holders Nintendo / Creatures / Game Freak, no licence from them.

- **Sources.** Six uploads to The Spriters Resource's FireRed/LeafGreen page
  (<https://www.spriters-resource.com/game_boy_advance/pokemonfireredleafgreen/>),
  all downloaded 2026-09-27 from `https://www.spriters-resource.com/media/assets/4/<id>.png`
  and all uploaded by **FrenchOrange**:
  - asset **3736**, "Route 01" (400x672) - the route conifer in every one of its
    lattice rows, the four grass tiles FireRed weaves a lawn from, and one fence run;
  - asset **3737**, "Route 02" (648x1312) - Route 2's timber posts;
  - asset **3764**, "Route 22" (1032x416) - the grey post-and-rail's uprights and
    corners;
  - asset **3769**, "Cerulean City" (1496x672) - the town paving's inner corners;
  - asset **3777**, "Viridian City" (1360x672) - the paving, the rock mound
    Diglett's Cave is cut into, the Pokemon Center, the Mart, the Gym and its sign,
    the town's houses, the Pokemon League Front Gate and the Route 2 gatehouse;
  - asset **3698**, "Overworld NPCs" (238x2967) - the same sheet the character
    designs above were cut from - gives the small tree Cut clears.

  Every one of the five map uploads is a whole FireRed map drawn out tile for
  tile, which is why they were cut from rather than a tile sheet: a map shows the
  conifer's overlap rows, the fence's corners and the paving's inner notches where
  the game itself puts them.
- **The publisher's terms** are the two clauses quoted under `frlg-tiles.png`
  above, and this file sits against them the same way: the game is
  non-commercial, and **none of the six source images is committed**. What ships
  is a cut: 57 named pieces lifted out of the renders and packed onto a new 20x25
  grid that matches none of them.
- **How it was cut, and the edits made.** `scripts/cut-frlg-kanto.mjs` is the
  whole method: it names the source cell of every piece and writes
  `src/game/world/generated/kantoPieces.ts`, the only thing in the game that
  knows where a piece sits on the sheet. Three changes are made, each named in the
  script where it is made. Every colour is read back to the five bits a channel
  the Game Boy Advance showed and written the way `frlg-tiles.png` writes it
  (`x << 3`, where these renders scale), so the two sheets meet without a seam.
  The ground behind a standing piece is made transparent - the ground tile
  sharing most pixels with the cell is the one it was painted over - on a piece's
  outer ring only, so a roof never loses a pixel it happens to share with grass.
  And on the fence and the Gym, which have no green of their own, whatever green
  that match missed is lifted too: thirteen grass specks on Route 22's east rail
  and a tuft by the Gym door, both of which showed on paving.

### `frlg-towns.png` - Kanto's town buildings and field objects, for the map maker

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-tiles.png`, `frlg-kanto.png` and `characters/*.png` above: Pokemon
FireRed/LeafGreen art, rights holders Nintendo / Creatures / Game Freak, no
licence from them. It was cut because the owner asked for "as much stuff in the
map maker as possible" (the palette board, 2026-10-10).

- **Source.** <https://github.com/pret/pokefirered>, commit `037335f` - the
  disassembly of the game, the same commit this game already reads FireRed's
  battle and move rules from. Read 2026-10-10: the general tileset and the
  tilesets of Pewter, Cerulean, Vermilion, Lavender, Celadon, Fuchsia, Saffron,
  Cinnabar and Viridian (`data/tilesets/`), those eight towns' block data and
  that of Routes 2, 5 and 7, where FireRed's gatehouses and the Underground
  Path's hut stand, and of Route 10, where the Power Plant does
  (`data/layouts/<Town>/map.bin`), and their warps (`data/maps/<Town>/map.json`,
  read for where each building's doors are and nothing drawn, together with
  each warp cell's behaviour in the tilesets' `metatile_attributes.bin`, which
  says whether FireRed fires it and how it is gone through), and seventeen of the game's field-object
  graphics (`graphics/object_events/pics/misc/` - the Rock Smash rock, the
  Strength boulder, the item ball, signs, the Gym statue, the S.S. Anne and so on). The Spriters Resource renders the first Kanto
  cut came from now answer an automated fetch with a browser challenge.
- **pret's terms.** pret publishes the disassembly's code under no licence that
  reaches the extracted graphics, which are the game's own; the repository says
  nothing that makes them anyone's but the rights holders'. So this file sits on
  the owner's ruling and nothing else, exactly as the other FireRed sheets do,
  and **nothing from pret is committed**: no tileset, palette or map file. What
  ships is a cut - 40 named buildings drawn from the towns' and routes' own
  metatiles and 17 objects' first frames, trimmed and packed onto a new 20x103
  grid that matches nothing in the source.
- **How it was cut, and the edits made.** `scripts/cut-frlg-towns.mjs` is the
  whole method, and names the town and rectangle of every piece. Each town is
  drawn from its metatiles; every colour is put on the `x << 3` footing the other
  FireRed sheets use; a town's common walkable ground (eight or more cells of
  it) is made transparent where it reaches a piece's edge, and on a building's
  outer ring the pixels matching the ground beside it are lifted, as
  `frlg-kanto.png`'s were; the 8x8 tiles of the town's own forest (the shared
  tileset's solid cells on the map's outer two rings, used twenty times or more)
  are left out of every piece, so a crown hanging over a roof comes off and the
  roof stays; specks of fewer than 48 pixels touching nothing else are swept up;
  and the cells named in a piece's `drop` - the Museum's garden ledge and sign,
  the Game Corner's two bushes, a tuft or a sign beside three Cinnabar
  buildings, the fence posts either end of a gatehouse, the sand's edge by the
  Power Plant - are left out. The Power Plant is built against a cliff whose
  bottom row its chimney caps are drawn into, so that row is cut `behind` the
  cliff: every pixel matching the cliff face drawn alone is lifted, and the
  caps are kept. A
  metatile the building itself draws solid is never counted as ground (Route 2
  has enough of one gatehouse roof marked walkable to count it otherwise). The
  cells a gatehouse is walked onto from - the ridge of its roof, its porches -
  are drawn over the path that leads to them, and every pixel in them coloured
  like the ground round the building is lifted. A gatehouse whose far side is
  drawn on the map beyond it as well has that side's doors read off that map,
  where it draws the same cell. The script writes `src/game/world/generated/townPieces.ts`, the only
  thing in the game that knows where a piece sits on the sheet and which of its
  cells are drawn.
- **Re-cut on 2026-11-09**, from the same commit: the Fuchsia Gym's rectangle
  was a row short and left its door off, so it was cut 7x5 as the other gyms
  are, and the sheet repacked. Every other piece's pixels are unchanged.

### `arena-hall.png` - THE RAID ARENA's great hall

- **What it is.** The tiles of the round hall behind the Arena's door: its stone
  floor, outer wall, banners, runner, fence, pillars and the sticks of its torches.
- **Who made it.** Drawn for this game by `scripts/draw-arena-hall.mts`, a pixel
  at a time, in FireRed's 15-bit colours and its conventions (one shading ramp,
  ordered dither, hard outlines, light from the top left). Nothing is taken from
  any other source; FireRed has no round room to cut one from.
- **Licence.** This project's own work. The cloud and the vale from the air in
  the pit, and the flames, are painted at run time and are no file; the pit's
  steps and the stands are the next entry.

### `arena-stands.png`, `arena-podium.png`, `arena-tier-0.png` to `arena-tier-3.png` - THE RAID ARENA's still pictures

- **What they are.** The stands round THE RAID ARENA's hall (seats, arcade and
  roof, with nobody in them), and the pit's podium and four rings of steps, each
  a picture the size of what it covers, transparent round it.
- **Who made them.** Painted for this game by `paintStands`
  (`src/game/base/arenaStands.ts`), `paintPodium` and `paintTier`
  (`src/game/base/arenaPit.ts`), a pixel at a time in the hall's own stone, and
  written to these files by `scripts/draw-arena-still.mts`, so the hall loads
  them rather than painting them as the player walks in. Nothing is taken from
  any other source. `src/game/base/arenaStillArt.test.ts` holds each file to its
  painter byte for byte.
- **Licence.** This project's own work.

### `oak-wireless.png` - Professor Oak's wireless, the set a raid calls him on

- **What it is.** Two frames, one above the other, of the wooden wireless set that
  rises over the bottom of the map on O: its strap and aerial, its case, the brass
  compass dial, the cream window Oak's words are read in, the row the picture keys
  sit in, the speaker grille and the Poke Ball knob. The second frame has Brock's
  radio mast in place of the plain aerial.
- **Who made it.** Drawn for this game by `scripts/draw-oak-wireless.mts`, which
  writes down what `src/game/ui/oakWirelessArt.ts` paints, a pixel at a time, in
  FireRed's conventions (one shading ramp a material, hard outlines, light from the
  top left). Nothing is taken from any other source: FireRed has no such object.
- **Licence.** This project's own work. The needle, the pins, the sweep and the
  lit key are painted at run time by the same painter and are no file; the pictures
  on its keys are the game's own icons and figures, which have their own entries.

### `planet-fishing.png` - the float TEAM PLANET fish with, and the boots they are towed out of

- **What it is.** Three cells of 16x16 for the raids out for the ANGLER's tackle box
  (`world/planetFishing.ts`): his float, VENUS's boots with nobody in them, and PLUTO's.
- **Who made it.** Drawn for this game, every pixel, by `scripts/draw-planet-fishing.mjs`.
  Nothing is taken from any other source. Edit the script and run it again; never the picture.
- **Licence.** This project's own work. The rod, its line, whatever has hold of it and the
  foam behind them are painted at run time and are no file.

### `planet-granny.png` - TEAM PLANET as one old lady, and MEOWTH as another

- **What it is.** Seven cells of 48x48 for the raids out for the boutique's pattern
  book (`world/planetGranny.ts`): her on one pair of her four feet and on the other,
  her found out, the dress and its hat empty, and MEOWTH in it, sat down and off in it.
- **Who made it.** Drawn for this game, every pixel, by `scripts/draw-planet-granny.mjs`
  with the colours, hats and shading `scripts/planet-ink.mjs` holds for all of
  TEAM PLANET's pictures. Nothing is taken from any other source. Edit the script
  and run it again; never the picture.
- **Licence.** This project's own work.

### `hermit-hut.png` - HERMIT BRACKEN's hut coming to bits, and him in his bath

- **What it is.** Seventeen cells of 48x56 for the raids out for MAUD's LIBRARY BOOK
  (`world/hermitHut.ts`): the hut stood up on a stone and a book, dropped off it, its
  front coming away and off, the lamp behind its door, the bath behind its front with
  him in it and a curtain, and the front on its way over and flat on the grass.
- **Who made it.** Written by `scripts/draw-hermit-hut.mjs`. The hut itself is the one the
  maps already have, read off `Overworld.png` (ArMM1998, CC0, above) and moved a few
  pixels; the bath, him, the curtain, the stone, the book and the inside of the front
  are drawn in that script. Edit the script and run it again; never the picture.
- **Licence.** CC0 for the hut's pixels, and this project's own work for the rest.

### `planet-hat.png` - the SUN HAT with TEAM PLANET's MEOWTH under it, and a picnic

- **What it is.** Nine cells of 32x32 for the raids out for the little girl's SUN HAT
  (`world/planetHat.ts`): the hat four times bigger than the head it is on, from each of
  the four ways a MEOWTH walks, the hat lying there with a tail out of the back of it and
  the tail flicked, a picnic with its lunch on it and without its sandwich, and the sandwich.
- **Who made it.** Drawn for this game, every pixel, by `scripts/draw-planet-hat.mjs`.
  MEOWTH itself is not in it: it is drawn under the hat with the walking art it has
  always had. Edit the script and run it again; never the picture.
- **Licence.** This project's own work.

### `planet-tug.png` - the feed sack TEAM PLANET have an end each of

- **What it is.** Three cells of 32x32 of the DAY-CARE MAN's feed sack: as it is and
  heaved at, for the raids out for it (`world/planetTug.ts`), and stood open with the
  feed heaped in it, for his pen once it is home (`base/dayCarePen.ts`).
- **Who made it.** Drawn for this game, every pixel, by `scripts/draw-planet-tug.mjs`.
  Nothing is taken from any other source. Edit the script and run it again; never the picture.
- **Licence.** This project's own work. The poster MEOWTH holds up is painted at run
  time from the player's own figure (`world/wantedPostersView.ts`) and is no file.

### `planet-net.png`, `trainers/planet-pair-net.png` - TEAM PLANET's net, and the two of them in it

- **What they are.** Ten cells of 48x48 for the raids out for the S.S. ANNE's bell
  (`world/planetNet.ts`): the net slung over their heads, spread out in the air, down
  on them twice, pegged out flat, with somebody landing on it, its two poles, and it
  round the bell (drawn as `scripts/draw-errand-icons.mjs` draws it) at three sizes; and
  the pair of them in it as they stand in a fight, 64x64
  (`src/game/pokemon/battle/trainerFrontPics.ts`).
- **Who made them.** Drawn for this game, every pixel, by `scripts/draw-planet-net.mjs`
  and `scripts/draw-planet-pair.mjs`, over the rope `scripts/planet-ink.mjs` knots.
  Nothing is taken from any other source. Edit the scripts and run them again; never
  the pictures.
- **Licence.** This project's own work.

### `planet-scarecrows.png` - TEAM PLANET being scarecrows

- **What it is.** The two of them on a pole each by GARDENER IVY's beans
  (`world/planetScarecrows.ts`): leaning on it, scratching, and then arms out with
  their eyes left, at you and right, and found out. Under them, a pole left standing
  in its hat, and the same pole as GARDENER IVY's scarecrow in the harbour, with a
  flour sack and a face on it (`base/ivysScarecrow.ts`). Eighteen cells of 32x48, the
  last four empty.
- **Who made it.** Drawn for this game, every pixel, by
  `scripts/draw-planet-scarecrows.mjs` with the colours, hats and shading
  `scripts/planet-ink.mjs` holds for all of TEAM PLANET's pictures. Nothing is taken
  from any other source. Edit the script and run it again; never the picture.
- **Licence.** This project's own work. The birds sat on them are the vale's own
  (`feel/flocks.ts`) and the straw is painted at run time: neither is a file.

### `planet-hole.png` - the hole TEAM PLANET dug for the player, and the two of them in it

- **What it is.** The hole on the raids out for BILL's amber (`world/planetHole.ts`):
  its cover of sticks and leaves fallen in, the heap of earth and the spade, the
  bait, their radio, their hands, and VENUS and PLUTO from the hats down to where
  the edge hides them, four ways each. 128x112.
- **Who made it.** Drawn for this game, every pixel, by `scripts/draw-planet-hole.mjs`
  with the colours, hats and shading `scripts/planet-ink.mjs` holds for all of
  TEAM PLANET's pictures. Nothing is taken from any other source. Edit the script
  and run it again; never the picture.
- **Licence.** This project's own work. The two stars in the dark, the dust and the
  string are painted at run time and are no file.

### `trainers/planet-pair.png`, `trainers/planet-pair-beaten.png`, `planet-launch.png` - VENUS and PLUTO in a fight, and after it

- **What they are.** TEAM PLANET's two as they challenge the player and as they
  are once beaten, 64x64 each, stood on the foe's side of the field as FireRed
  stands a trainer (`src/game/pokemon/battle/trainerFrontPics.ts`); and the two
  of them flung through the air at five sizes, from nearly in the player's face
  to a speck, for when they are beaten on the map (`src/game/world/planetLaunch.ts`).
- **Who made them.** Drawn for this game by `scripts/draw-planet-pair.mjs` on
  22 Dec 2026: shapes shaded by that file and pixels set by hand in it. Nothing
  is taken from any other source. They are the two of `characters/planet-grunt.png`
  and `characters/planet-grunt-woman.png` below, in the same hats.
- **Licence.** This project's own work.

### `characters/planet-grunt.png`, `characters/planet-grunt-woman.png`, `planet-ship.png`, `team-planet.png` - TEAM PLANET

- **What they are.** The story's villains, who robbed the town
  (`src/game/base/planetHeist.ts`): their two grunts, on the grid every figure in
  `characters/` is on; their ship near to and far off, each as the far half of its
  ring, its hull and the near half; and the sack they carry the town off in, the
  flag they plant on it in four pictures of a wind, and six of the town's things
  and the little girl's PIKACHU as small as they are on the ship's ring far down
  the pit.
- **Who made them.** Drawn for this game by `scripts/draw-team-planet.mjs` on
  22 Dec 2026: the figures, the sack, the flag and the small things a letter to a
  pixel in that file, the ship shaded by it. Nothing is taken from any other
  source, and no other game's sprite was opened to make them. TEAM PLANET is the
  owner's own idea, a send-up of the sort of gang these games have; the black
  dome of a hat with a tipped gold ring, the P and the ringed ship are this
  game's own. Team Rocket's figure (`characters/rocket-grunt.png`) is another
  gang and another entry.
- **Licence.** This project's own work.

### `standing-stones.png` - the vale's strange stones, and its small stumps

- **What it is.** Two tiles by two: a tall standing stone with a cup-and-ring
  mark cut into its face and a shorter stone leaning on it, lichen on both. Every
  `strange-stone` a map file plants (The Cairn, The Little Stones, The Waystones,
  Bridge End, The Shrine Glade). Beside them, one tile each, the two small stumps
  every map file plants (`stump`, `dead-stump`): a cut face with growth rings (the
  dead one grey and split) over a bark collar and roots, filling its tile. Added
  13 Dec 2026 by the same script, in the same conventions, in place of the CC0
  sheet's stubs (`Overworld.png`, still shipped for its other pieces), which were
  a few pixels high, solid, and read as something in the grass (a usability
  test, 12 Dec 2026).
- **Who made it.** Drawn for this game by `scripts/draw-standing-stones.mts` on
  2 Dec 2026, a pixel at a time, in FireRed's conventions (one grey ramp, ordered
  dither, a hard one-pixel outline, light from the top left). Nothing is taken
  from any other source. It replaces Birth Island's triangle (`ancientStone` in
  `frlg-towns.png`), which map files planted under this name and which read as a
  flat black hole in the picture.
- **Licence.** This project's own work.

### `raid-arena.png` - THE RAID ARENA's colosseum, its statues, fire bowls and runner

**Drawn here, for this game, on 2026-11-30, except the statues' poses.** The
owner called the Arena it replaced - Saffron's Gym with RAID on its plate -
"pretty shit" (29 Nov 2026) and picked the first-hour plan's colosseum at the
top of an avenue of statues (30 Nov 2026).

- **How it was made.** `scripts/draw-raid-arena.mjs` and `scripts/raid-arena/`
  are the whole method, adapted from the scripts the first-hour plan drew its
  board with. The colosseum is ray-marched through a heightfield of a round
  building of stepped stands round a pit, seen the way FireRed sees a town, and
  painted pixel by pixel in FireRed's conventions: one warm stone ramp, an
  ordered dither in sixteenths, a one-pixel outline, light from the top left,
  every colour on the GBA's 15-bit grid. The fire bowls and the red runner are
  drawn from nothing in the same way.
- **The statues.** OMASTAR, KABUTOPS and AERODACTYL are carved from their own
  FireRed fronts in this repository (`public/assets/pokemon/front/139.png`,
  `141.png`, `142.png`, above, on the owner's ruling for those sprites: ripped
  FireRed/LeafGreen art, rights holders Nintendo / Creatures / Game Freak,
  accepted knowingly): each pose is enlarged with Scale2x, every colour turned
  to a level of one stone ramp, relit from the top left and weathered with moss
  and cracks, so no pixel of the sprite's own colour survives, but the
  silhouettes are FireRed's. The plinths, with each fossil's sign cut in, are
  drawn here.
- **Terms.** The statues' silhouettes sit on the owner's ruling for the
  Pokémon fronts; the rest is the owner's own.

### `raid-arena-crowd.png` - THE RAID ARENA's crowd, in three layers

**Drawn here, for this game, on 2026-11-30**, by the same script, from the same
geometry as the colosseum: the people in its far stands as three layers, a
scattering, a crowd and a full house, each a frame the colosseum's size, which
the harbour lays over the building as a save comes home from more raids.
Nothing in it is taken from anywhere. **Terms:** the owner's own.

### `promenade.png` - THE PROMENADE's things and THE GAME CORNER's front

**Derived from one file already in this repository, the rest drawn here.**
THE GAME CORNER is `frlg-towns.png`'s Celadon Game Corner (above, on that
file's ruling: ripped FireRed/LeafGreen art, rights holders Nintendo /
Creatures / Game Freak, accepted knowingly); every pixel added to it, and every
other piece on the sheet, was drawn here, for this game, on 2026-11-05, because
the owner asked for the new buildings to say what they are, as THE RAID ARENA
does, and for the promenade to be varied rather than samey.

- **How it was made.** `scripts/draw-promenade.mjs` is the whole method and
  reads the Game Corner out of the committed `frlg-towns.png`, so a re-cut moves
  it with it. On the building: the outline the town cut lifted as Celadon's
  ground is made solid again in its own colours; a marquee board reading GAME
  CORNER in lit letters inside a ring of bulbs is drawn over its upper windows;
  a gold ticket reading PRIZES over the prize window; both doors' glass lit warm.
  Drawn from nothing: a seaside lamp post, a lifebuoy, pennants, parasols,
  deckchairs, beach huts, a promenade railing, flower troughs, an ice-cream cart
  and the POKéMON JUMP cabinet. Every colour is a 15-bit value or one FireRed's
  own palette already uses. Drawn here on 2026-11-07, the same way: the
  outdoor games' three boards - DERBY on a chequered start board, DIG on a
  driftwood sign with a spade in a heap of sand, FISH on a blue tally board
  with a leaping fish. Drawn here on 2026-11-25, the same way, when THE
  PROMENADE was laid out round its bay: THE GARDENS' bandstand, the PIER arch
  over the pleasure pier's gate, a coin telescope, and the DERBY's chequered
  start line painted across the walk. The coin telescope was redrawn here on
  2026-11-27 as a two-eyed seaside viewer on a coin box and a stout post.
- **Terms.** As its source: the building sits on the owner's ruling for
  `frlg-towns.png`, and the rest is the owner's own.
- **THE BATTLE ARENA, added 2026-11-07.** `frlg-towns.png`'s Saffron Fighting
  Dojo (`TOWN_PIECES.dojo`), on the same ruling, with a pale wooden name board
  reading BATTLE ARENA in red, pegged at its corners, drawn here over its brick
  front, and the tops of Saffron's flower beds that the cut carried above the
  roof taken off. Same script, same rules.
- **The quay's things, added 2026-11-14.** Drawn from nothing, by the same
  script (its "The quay" section) in the same hand, because the owner asked
  for the harbour to be less sparse and a working quay has things no FireRed
  town does: lobster pots with a buoy, a crate of fish on ice, an anchor, a
  coil of rope, a sandcastle with a bucket, a rowing boat in three colours, a
  net on a drying rack, a fish stall under a blue-and-white awning, and a
  slatted bench. They sit in the sheet's free cells beside the dojo; no pixel
  of any earlier piece changed. Nothing was copied or traced from anywhere.
- **Four of Brock's builds, added 2026-11-26.** Drawn from nothing, by the same
  script (its "Brock's builds" section) in the same hand, because the owner
  asked why the radio mast was "just a big tower" (it was the CC0
  `Overworld.png` stone tower) and for Brock's builds to have art of their own:
  THE MAST as a red and white lattice aerial with a dish and a light (2x3),
  THE HARBOUR LIGHT as a striped lighthouse with its gallery and lamp room
  (2x4), THE SECOND MACHINE as a white treatment tent with a red cross, and
  THE WARD as a white cabin under a teal roof (2x3 each; both had been the CC0
  hut). They sit in the sheet's free cells; no pixel of any earlier piece
  changed. Nothing was copied or traced from anywhere.

### `frlg-dojo.png` - THE BATTLE ARENA's room: Saffron's Fighting Dojo

Pokemon FireRed/LeafGreen art, rights holders Nintendo / Creatures / Game Freak,
no licence from them, as `frlg-areas.png` below.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `c75f352304d529f6ba92d4f74b9cf8b5c3810788`, read 2026-11-07 from a sparse
  checkout: the layout `SaffronCity_Dojo`, drawn with `gTileset_Building` and
  `gTileset_PewterGym`.
- **Terms.** As for `frlg-areas.png`: nothing of the checkout is committed;
  what ships is a cut - 3 named pieces (the hall inside its border, a plank and
  the door mat) on a new 20x14 grid.
- **How it was cut.** `scripts/cut-frlg-areas.mjs` is the whole method (its
  `sheet: 'dojo'` pieces, packed apart so neither the area sheet nor the Game
  Corner's moves), and writes `src/game/base/generated/dojoPieces.ts`.

### `frlg-game-corner.png` - THE GAME CORNER's two rooms: Celadon's Game Corner and its prize room

Pokemon FireRed/LeafGreen art, rights holders Nintendo / Creatures / Game Freak,
no licence from them, as `frlg-areas.png` below.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `037335f4c725d7c9aecdac87066f2002b4bd7e14` (whose `data/tilesets` and
  `data/layouts` are `c75f352`'s, which the cutter is pinned to), read
  2026-11-05: the layouts `CeladonCity_GameCorner` and
  `CeladonCity_GameCorner_PrizeRoom`, drawn with `gTileset_Building` and
  `gTileset_GameCorner`.
- **Terms.** As for `frlg-areas.png`: nothing of the checkout is committed;
  what ships is a cut - 12 named pieces on a new 20x9 grid.
- **How it was cut.** `scripts/cut-frlg-areas.mjs` is the whole method (its
  `sheet: 'corner'` pieces, packed apart so the area sheet never moves), and
  writes `src/game/base/generated/gameCornerPieces.ts`.

### `pokemon-icons.png` - every Pokemon's party icon, for the map maker

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly**, on the same
ruling and from the same source as `frlg-towns.png` above: pret/pokefirered at
commit `037335f`, read 2026-10-10. Each of the 151 species' `icon.png` under
`graphics/pokemon/<species>/` - the two-frame 32x32 figure FireRed draws for a
Pokemon in the party menu - coloured from the three shared icon palettes in
`graphics/pokemon/icon_palettes/`, which `gMonIconPaletteIndices` in
`src/pokemon_icon.c` assigns per species. Nothing from pret is committed: what
ships is the frames, recoloured and packed in national-dex order onto a new
16x19 grid. `scripts/cut-frlg-pokemon-icons.mjs` is the whole method and writes
`src/game/pokemon/generated/pokemonIcons.ts`, which records each species' frame
and the row its feet stand on. They are the owner's ask on the palette board:
"all of the Pokémon that are in the game should be in the mapmaker", and only
those. The same frames are drawn on the game's menus as FireRed draws them in
its party and PC (`src/game/ui/monIcon.ts`, from YOUR TEAM on, 12 Nov 2026):
nothing new was cut for that.

### `player-bike.png` - the player on FireRed's Bicycle

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly**, on the same
ruling and from the same source as `pokemon-icons.png` above: pret/pokefirered
at commit `037335f`, read 2026-10-12. One file,
`graphics/object_events/pics/people/red_bike.png` - nine 32x32 frames of the
protagonist riding, facing down, up and left, two pedal strokes each - laid on
the game's four-row walk grid (down, right, up, left; idle, stroke, idle,
stroke) with the right facing the left one mirrored, as FireRed draws it, and
every frame lifted four pixels so the wheels stand on row 27, the sole line
every walking figure stands on. Colours are pret's palette as written.
`scripts/cut-frlg-bicycle.mjs` is the whole method. Nothing from pret is
committed. It is the figure the player becomes while riding the Bicycle in a
raid (`src/game/world/bicycle.ts`), the captain's ask of 2026-10-12. The
Bicycle's bag icon is not a cut: it is `icons/bicycle.png`, drawn here (see the
pixel icons above).

### `trainers/*.png` - the six hunters' battle pictures

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly**, on the same
ruling and from the same source as `player-bike.png` above: pret/pokefirered at
commit `037335f`, read 2026-12-03. Six of FireRed's trainer front pictures under
`graphics/trainers/front_pics/`, each coloured from its own palette in
`graphics/trainers/palettes/` - the one the game loads for it
(`gTrainerFrontPicPaletteTable`) - with index 0 left clear, and nothing else
changed: every file is pret's 64x64 frame, unscaled and unmoved, as RGBA.
`scripts/cut-frlg-trainer-pics.mjs` is the whole method. Nothing from pret is
committed. They stand on the field while a hunter challenges, as FireRed's do
(`src/game/pokemon/battle/trainerFrontPics.ts`).

| File | pret picture |
| --- | --- |
| `trainers/blue.png` | `rival_early` |
| `trainers/lorelei.png` | `elite_four_lorelei` |
| `trainers/bruno.png` | `elite_four_bruno` |
| `trainers/agatha.png` | `elite_four_agatha` |
| `trainers/lance.png` | `elite_four_lance` |
| `trainers/giovanni.png` | `leader_giovanni` |

### `trainers/blue-watching.png`, `trainers/blue-pokedex.png` - BLUE behind his Pokemon, and what he is reading

- **What they are.** Eight pictures of BLUE for the whole of his fight, 64x64
  each in a row: reading, reading by the light of it, looking up, gloating,
  two of fumbling, hands in his hair, and pretending he was only warming up; and
  his POKeDEX out of his hand, 16x16 each, a quarter turn at a time and then on
  its back on the ground (`src/game/feel/blueWatches.ts`).
- **Who made them.** The first is `trainers/blue.png` above, **ripped from a
  commercial Pokemon game and accepted knowingly** on the same ruling, with his
  face, his arms and what he holds drawn over for this game on 22 Dec 2026 by
  `scripts/draw-blue-watching.mjs`, in that picture's own colours; the gloating
  one is that picture unchanged. The POKeDEX is drawn by the same script, every
  pixel, from no other picture. Edit the script and run it again; never the files.

### `trainers/agatha-shadow.png` - AGATHA's shadow through her fight

- **What it is.** Twelve pictures of the shadow AGATHA has, 96x64 each in a row: hers
  on the grass, the same with its eyes open, on its way over the field, with its
  mouth open, grinning, ducking, worried, on its feet with its hands up, on the
  ends of its toes twice, looking back, and peeping round her (`src/game/feel/agathaStands.ts`).
- **Who made it.** Drawn for this game on 22 Dec 2026 by
  `scripts/draw-agatha-shadow.mjs`, from no other picture but for the first two, which
  are the outline of `trainers/agatha.png` above laid over the ground, filled in: of
  that **ripped** picture there is its shape and none of its pixels. Edit the
  script and run it again; never the file.

### `trainers/bruno-unmoved.png` - BRUNO sitting down for his fight

- **What it is.** Six pictures of BRUNO for the whole of his fight, 64x64 each in
  a row: arms folded and eyes shut, with one eye open, grinning, with his fists up,
  with them down on the ground, and bowing (`src/game/feel/brunoSits.ts`).
- **Who made it.** They are `trainers/bruno.png` above, **ripped from a commercial
  Pokemon game and accepted knowingly** on the same ruling, with his face and his
  arms drawn over, and the leg his hand was in front of drawn from the other one,
  for this game on 22 Dec 2026 by `scripts/draw-bruno-unmoved.mjs`, in that
  picture's own colours. Edit the script and run it again; never the file.

### `trainers/rufus.png`, `trainers/rufus-refuses.png` - SORE LOSER RUFUS and the CHAMPION BELT

- **What it is.** RUFUS as he challenges, 64x64, and six more in a row for the whole
  of his fight: chin up with his hands on his hips, pointing at you with his mouth
  open, biting his nails, both hands in his hair, with no belt, and the belt on its
  own (`src/game/feel/rufusRefuses.ts`).
- **Who made it.** Drawn from nothing for this game on 23 Dec 2026 by
  `scripts/draw-rufus.mjs`, with the shading of `scripts/planet-ink.mjs`: no picture
  of anybody else's was opened to make it. His red hair, blue blazer and yellow cravat
  are the ones his figure on the map has. Edit the script and run it again; never the file.

### `trainers/lance-turned.png`, `trainers/lance-dragon.png` - LANCE with his back to his fight, and what is over it

- **What it is.** Seven pictures of LANCE for the whole of his fight, 80x64 each in a
  row: from behind with his cape at rest and moving, three of it in more and more
  wind, and facing you (`src/game/feel/lanceWaits.ts`).
- **Who made it.** The last is `trainers/lance.png` above, **ripped from a commercial
  Pokemon game and accepted knowingly** on the same ruling. The back of him, and his
  cape in the wind, were drawn for this game on 22 Dec 2026 by
  `scripts/draw-lance-turned.mjs`, in that picture's own colours and with its own hair
  and boots. The shadow of his dragon, four of it from its wings out to its wings in at
  200x112, was drawn for this game by the same script, from nothing. Edit the script
  and run it again; never the file.

### `trainers/lorelei-freezing.png` - LORELEI on her own ice

- **What it is.** Twelve pictures of LORELEI for the whole of her fight, 64x64 each
  in a row: as she is, with the light in her glasses, surprised, holding herself
  against the cold and twice with her breath on the air, about to sneeze,
  sneezing her glasses off, and them gone, feeling for them, with them
  on crooked, and with a finger to them
  (`src/game/feel/loreleiFreezes.ts`).
- **Who made it.** The first is `trainers/lorelei.png` above, **ripped from a
  commercial Pokemon game and accepted knowingly** on the same ruling, unchanged;
  the others are it with her face and her arms drawn over for this game on 22 Dec
  2026 by `scripts/draw-lorelei-freezing.mjs`, in that picture's own colours. Edit
  the script and run it again; never the file. The ice is painted by the game
  (`src/game/feel/iceField.ts`), from no picture.

### `wearables.png` - every piece THE HARBOUR BOUTIQUE sells

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly**, on the same
ruling and from the same source as `player-bike.png` above: pret/pokefirered at
commit `037335f`, read 2026-10-29. Sixty-nine of its people
(`graphics/object_events/pics/people/*.png`, every one listed by name in
`scripts/wearable-donors.json`) are cut apart into the boutique's pieces: a
head (hat or hair) from each, and from those drawn on FireRed's shared body a
top and a pair of trousers, or from those with a walk of their own a whole
outfit. A piece is cut by position against FireRed's own `boy`, whose colours
say which pixel is skin, hair, shirt and trousers; the gym leaders and Elite
Four, who are drawn standing, lend only their heads, worn a pixel lower on a
step exactly as FireRed lowers a head. The right-hand facing is the left one
mirrored, as the game draws it; every frame is lowered onto row 27, the sole
line every walking figure stands on; colours are pret's palettes as written,
except that the player's palette's warmer skin (`ffc594`) is drawn in the
townspeople's (`f6bd94`), so a head from one figure meets the arms of another
without a join. 130 pieces are laid on a new 16-column grid, a 64x128 block
each, that matches nothing in the source. A piece that could not be made to
look right in every frame - a stride that reaches under the soles, a camera
held over the face - was left out. `scripts/cut-frlg-wearables.mjs` is the
whole method; colour variants are not cut at all but dyed at run time from
FireRed's own colour ramps (`src/game/look/composeLook.ts`). Nothing from pret
is committed. It is what the player wears (`src/game/look/`), the captain's ask
of 2026-10-28.

Twenty-six more heads were cut the same way on 2026-10-29 from
**pret/pokeemerald** at commit `731ad5b` (the source `home-furniture.png` is
cut from), `graphics/object_events/pics/people/*.png`, the `emerald:` donors in
`scripts/wearable-donors.json`: Emerald's people are drawn on the same body,
eyes and chin on the same rows and a pixel's bob on a step, so their heads sit
on FireRed's as FireRed's own do. Their walks are their own and reach under the
soles, so no Emerald outfit was cut. Same ruling, same rights holders; nothing
from pret is committed.

Re-cut on 2026-11-25, from the same commits, because the long-hair rule had
holed nine outfits: grown from the chin's outline it took a Rocket's red front
and a Channeler's grey robe for hair, and long hair taken off a gown left the
ground showing where it hung. The hair now grows only from the head's own hair
and the head above the chin, the Channeler's greys count as her robe, and a
pixel the hair leaves inside the shared body is filled by the cut script with
the nearest cloth below it in the same figure - so a few dozen pixels on the
backs and shoulders of the long-haired donors' dresses are pret's own colours placed by
`mendUnderHair` rather than by FireRed. `src/game/look/wearables.test.ts`
counts every see-through pixel inside a worn figure; `docs/screens/outfit-gaps/`
is the before and after.

The raid finds' bag icons (`icons/mewtwo-robe.png` and the other eleven of
`RAID_WEARABLES`) are not drawn: `scripts/draw-wearable-icons.mts` composes
each from these pieces, worn on the starter look, so they carry the same
ruling.

### `frlg-ember.png` - a volcano's cave and its slopes' steps: FireRed's Mt. Ember

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-areas.png` below: Pokemon FireRed/LeafGreen art, rights holders
Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `037335f4c725d7c9aecdac87066f2002b4bd7e14`, read 2026-10-14: the tileset
  pair FireRed loads for Mt. Ember's Ruby Path (`data/tilesets/primary/general`
  and `secondary/mt_ember` - 4bpp tile sheets, JASC palettes, metatile tables),
  named by metatile as the path's own layouts use them
  (`data/layouts/MtEmber_RubyPath_1F` and `_B3F`): its ash floor, the red rock
  round it with its faces, rim and joints, the boulders, rocks and spring that
  stand on the floor, its hole, ladder and the daylight of its way out; and the
  stone steps Mt. Ember's slopes cut through a band of rock
  (`data/layouts/MtEmber_Exterior`), which are the General tileset's own.
- **Terms.** As for `frlg-areas.png`: nothing of the checkout is committed;
  what ships is a cut - 21 named pieces on a new 8x5 grid.
- **How it was cut.** `scripts/cut-frlg-ember.mjs` is the whole method, and
  writes `src/game/world/generated/emberPieces.ts`. Colours are read back to the
  GBA's five bits a channel and written `x << 3`, and a piece is drawn from a
  metatile's bottom layer, its top layer or both, as the script names.

### `frlg-ice.png` - a cave of ice: FireRed's Icefall Cave

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-areas.png` below: Pokemon FireRed/LeafGreen art, rights holders
Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `037335f4c725d7c9aecdac87066f2002b4bd7e14`, read 2026-10-13: the tileset
  pair FireRed loads for Four Island's Icefall Cave (`data/tilesets/primary/general`
  and `secondary/seafoam_islands` - 4bpp tile sheets, JASC palettes, metatile
  tables), named by metatile as the cave's own layouts use them
  (`data/layouts/FourIsland_IcefallCave_1F` and `_B1F`): its stone floor, the
  sheet of ice (the metatile whose behaviour is `MB_ICE`), the rock and snow
  round them, the snowy boulders, rock and ice crystals that stand on the
  ice, its hole and ladder, and the daylight of its way out.
- **Terms.** As for `frlg-areas.png`: nothing of the checkout is committed;
  what ships is a cut - 22 named pieces on a new 8x5 grid.
- **How it was cut.** `scripts/cut-frlg-ice.mjs` is the whole method, and
  writes `src/game/world/generated/icePieces.ts`. Colours are read back to the
  GBA's five bits a channel and written `x << 3`, and a piece is drawn from a
  metatile's bottom layer, its top layer or both, as the script names.

### `punt.png` - the Mere Punt

Drawn here for this game by `scripts/draw-punt.mjs`, in the colours of FireRed's
plank decking (`frlg-boards.png`). Nothing is copied from anywhere: FireRed has no
small boat.

### `frlg-boards.png` - a boardwalk: FireRed's plank decking

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-areas.png` below: Pokemon FireRed/LeafGreen art, rights holders
Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `037335f4c725d7c9aecdac87066f2002b4bd7e14`, read 2026-10-31: metatiles 445-447,
  453-455 and 461-463 of the general tileset (`data/tilesets/primary/general`),
  the deck FireRed lays on the Sevii Islands' jetties and in its Safari Zone.
- **Terms.** As for `frlg-areas.png`: nothing of the checkout is committed;
  what ships is a cut - nine cells on a new 3x3 grid.
- **How it was cut.** `scripts/cut-frlg-boards.mjs` is the whole method, and
  writes `src/game/world/generated/boardPieces.ts`. Colours are read back to the
  GBA's five bits a channel and written `x << 3`. The south edge is two metatiles
  made one: FireRed draws a deck's shadow into the water tile below it, and here
  its five rows are drawn on the deck's own last rows, so it stands on anything.

### `frlg-tile-anims.png` - FireRed's moving sea, surf and flowers

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-areas.png` below: Pokemon FireRed/LeafGreen art, rights holders
Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit `037335f`, read
  2026-10-25: the general tileset (`data/tilesets/primary/general` - its 4bpp
  tile sheet, JASC palettes 0-6 and `metatiles.bin`) and its three tile
  animations (`anim/water_current_landwatersedge`, `anim/sandwatersedge`,
  `anim/flower`), timed as `src/tileset_anims.c`'s `TilesetAnim_General`
  times them. Fetched file by file from `raw.githubusercontent.com`.
- **Terms.** Nothing of the checkout is committed; what ships is a cut - one
  row a cell of `frlg-tiles.png` or `frlg-kanto.png` that FireRed animates,
  its frames left to right, frame 0 being the cell as already drawn.
- **How it was cut.** `scripts/cut-frlg-tile-anims.mjs` is the whole method,
  and writes `src/game/world/generated/tileAnimations.ts`: it renders every
  general metatile that uses an animated tile, a frame per change of its
  cycle, and matches each cell of the two ground sheets against those frames
  pixel for pixel (within a ripped colour's rounding), so which cell is which
  animated metatile is read off the pictures rather than chosen. A cell cut
  with clear ground (Kanto's flowers) keeps its own outline in every frame.

### `frlg-hideout.png` - the Rocket Hideout and the Power Plant

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-areas.png` below: Pokemon FireRed/LeafGreen art, rights holders
Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `037335f4c725d7c9aecdac87066f2002b4bd7e14`, read 2026-10-14: two tileset
  pairs. The Rocket Hideout's - `data/tilesets/primary/building` with
  `secondary/silph_co`'s metatiles drawn on `secondary/condominiums`' tiles and
  palettes, which is what `gTileset_SilphCo` loads (`src/data/tilesets/headers.h`)
  - named by metatile as `data/layouts/RocketHideout_B1F` to `_B4F` and
  `FiveIsland_RocketWarehouse` use them, and by pret's own labels
  (`include/constants/metatile_labels.h`) for the spinner arrows, the
  elevator door and the hideout's shutter: its floor, walls and the white
  rule round its rooms, the partitions of its maze, the four arrows and the
  stop plate, its stairs, lift and shutter, and the generator, desks, plants,
  table of plans, cabinet, sofa, consoles and crates standing in it. And the
  Power Plant's - `primary/building` with `secondary/power_plant` - named as
  `data/layouts/PowerPlant` uses them: its floor, its wall of machinery and the
  plates along a wall's crown, the girders, the generators, barrels, rubble,
  consoles, computer, grating and mat.
- **Terms.** As for `frlg-areas.png`: nothing of the checkout is committed;
  what ships is a cut - 80 named pieces on a new 16x17 grid.
- **How it was cut.** `scripts/cut-frlg-hideout.mjs` is the whole method, and
  writes `src/game/world/generated/hideoutPieces.ts`. Colours are read back to
  the GBA's five bits a channel and written `x << 3`; every piece is drawn from
  both of a metatile's layers, with FireRed's black lifted out of a border
  piece so it stands against whatever dark the game draws round a room.

### `frlg-ship.png` - The Wreck, and the S.S. Anne below decks

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-areas.png` below: Pokemon FireRed/LeafGreen art, rights holders
Nintendo / Creatures / Game Freak, no licence from them. Part of it is that art
painted over here.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `037335f4c725d7c9aecdac87066f2002b4bd7e14`, read 2026-12-02: the S.S. Anne's
  pair, `data/tilesets/primary/general` with `secondary/ss_anne`, named by
  metatile as `data/layouts/SSAnne_B1F_Corridor` and `SSAnne_Kitchen` use them:
  her planked deck and its shade under the wall, her white wall's two courses,
  the lower with its brass rail, plain and with a porthole, the galley's steel
  drum (stood on the corridor's planks) and the corridor's bin.
- **The wreck.** The liner on `frlg-towns.png` (`ssAnne`, cut from Vermilion
  City by `scripts/cut-frlg-towns.mjs`), painted over pixel by pixel in her own
  colours: her back broken behind the bridge with the sea in the gap, the bow
  lifted and the stern settled into the water, her aft funnel snapped off at
  the deck and lying in the sea off her stern, rust run down from her
  portholes, and a hole torn in her side. FireRed has no wreck to cut.
- **Terms.** As for `frlg-areas.png`: nothing of the checkout is committed;
  what ships is a cut - the wreck and 7 named pieces on a new 16x5 grid.
- **How it was cut.** `scripts/cut-frlg-ship.mjs` is the whole method, and
  writes `src/game/world/generated/shipPieces.ts`. Colours are read back to
  the GBA's five bits a channel and written `x << 3`.

### `frlg-gyms.png` - Cerulean Gym's pool and Fuchsia Gym's maze

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-areas.png` below: Pokemon FireRed/LeafGreen art, rights holders
Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `037335f4c725d7c9aecdac87066f2002b4bd7e14`, read 2026-11-14: three tileset
  pairs. Cerulean Gym's - `data/tilesets/primary/building` with
  `secondary/cerulean_gym` - named by metatile as `data/layouts/CeruleanCity_Gym`
  uses them: the tiled floor round the pool, the cream back wall with its
  portholes and water badge, the side walls, the pool's water and rim, the
  shadows and posts under its walkways, the walkways, the leader's dais and
  plaque, the statues, the ladders and the mat. Fuchsia Gym's -
  `primary/building` with `secondary/fuchsia_gym` - named as
  `data/layouts/FuchsiaCity_Gym` uses them: the pink floor and its shade, the
  back wall of gold beams with its green pillars, windows and badge, Koga's
  dais, the statues and the mat. And the Rocket Hideout's maze partitions, from
  the same pair `frlg-hideout.png` above is cut from (`secondary/silph_co`'s
  metatiles on `secondary/condominiums`' tiles), as `RocketHideout_B2F` uses
  them.
- **One recolour.** FireRed's Fuchsia Gym is a maze of invisible walls. Here
  they are drawn, as the hideout's own partitions with four colours of their
  palette (12) swapped for four of Fuchsia Gym's own palette 7 - the teal top
  for the pillars' green, the pale rims for the beams' gold, the grey shade for
  the pillars' dark green. Every other pixel is as FireRed draws it.
- **Terms.** As for `frlg-areas.png`: nothing of the checkout is committed;
  what ships is a cut - 81 named pieces on a new 16x8 grid.
- **How it was cut.** `scripts/cut-frlg-gyms.mjs` is the whole method, and
  writes `src/game/world/generated/gymPieces.ts`, with each gym's own layout as
  ground letters and pieces, which `gymStyles.test.ts` holds the two room
  styles' drawing rules to. Colours are read back to the GBA's five bits a
  channel and written `x << 3`; every piece is drawn from both of a metatile's
  layers, but the mats, which are cut from the top layer and fitted to one row
  as `frlg-areas.png`'s are.

### `frlg-areas.png` - the insides of a player's buildings, and its caves

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-tiles.png` and `characters/*.png` above: Pokemon FireRed/LeafGreen art,
rights holders Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** pret's FireRed disassembly, **pret/pokefirered**
  (<https://github.com/pret/pokefirered>), at commit
  `c75f352304d529f6ba92d4f74b9cf8b5c3810788` - the same commit the game already
  reads FireRed's species, moves and battle rules from - read 2026-10-10. The
  pieces come from ten of the game's own places, drawn from their tilesets
  (`data/tilesets/primary/building`, `secondary/generic_building_1`,
  `secondary/generic_building_2`, `secondary/mart`,
  `secondary/underground_path`, `secondary/pokemon_tower`, and for the cave `primary/general` and
  `secondary/cave`: the 4bpp tile sheets, the JASC palettes and the metatile
  tables) and their layouts (`data/layouts/PalletTown_PlayersHouse_1F`,
  `PalletTown_PlayersHouse_2F`, `Mart`, `MtMoon_1F`, `MtMoon_B1F`,
  `Route2_Entrance`, `SaffronCity_NorthSouthEntrance`,
  `SaffronCity_EastWestEntrance`, `UndergroundPath_Entrance`,
  `UndergroundPath_NorthSouthTunnel`, `PokemonTower_1F`, `PokemonTower_3F`,
  `PokemonTower_7F`): the house
  and the Mart; Mt. Moon's floor, rock, sand, boulders, crater, dripping water,
  ladders and the daylight of its way out; and three gatehouses' floor, walls,
  windows, palms, tables, chairs, counters, runners and rugs, the doorway in
  the back wall and the mats - at the foot of the room, and let into the side
  walls of the gatehouse walked through west to east; and the Underground
  Path's entrance - its guard posts and its stairwell - and its tunnel north
  to south: every floor and wall metatile of it, cut one to a piece, and its
  stairs up at either end; and Lavender Town's Pokemon Tower (added 2026-10-13
  for Greystone Vale's Moor Chapel): every floor and wall metatile of its round
  room, its stairs up and down, its mat, its grey and gold graves and the
  statues of its top floor. The tower's pieces were cut from a checkout at
  `037335f`, whose `data/tilesets` and `data/layouts` are byte for byte the
  pinned commit's - the script checks exactly that.
- **Terms.** pret publishes no licence for the graphics it extracts: they are
  the game's own, and this file treats them exactly as it treats the other
  ripped sheets. **Nothing of the checkout is committed**: what ships is a cut -
  160 named pieces drawn out of the game's metatiles and packed onto a new 20x28
  grid that matches none of the game's own sheets.
- **How it was cut.** `scripts/cut-frlg-areas.mjs` is the whole method: it
  refuses a checkout whose tilesets or layouts are not the pinned commit's, names the room, the metatile and the
  layer of every piece, and writes `src/game/world/generated/areaPieces.ts`,
  the only thing in the game that knows where a piece sits on the sheet. Two
  things are done to the game's art and nothing else. Every colour is read back
  to the five bits a channel the Game Boy Advance shows and written `x << 3`, as
  `frlg-tiles.png` writes it. And a piece is drawn from one of a metatile's two
  layers or both: FireRed draws a room's furniture on the top layer, clear of
  the floor on the bottom one, so a piece cut from the top layer alone is the
  furniture with nothing round it; a door mat, which hangs half a tile off the
  foot of its room, is cropped to its own pixels and centred on one row; and
  the mats let into a gatehouse's side walls, which FireRed draws hanging over
  the dark beyond the wall, are cut whole across it with FireRed's own black -
  the dark - lifted out. The tunnel's floor and walls are cut one metatile to
  a piece, and the script also writes which piece stands at each cell of the
  tunnel (`AREA_WEAVES` in the generated module), so the game lays its floor
  and walls exactly as FireRed's own layout does. The tower is laid the same
  way, from its ground floor with the counter, the stairs and the mat taken out
  and the floor FireRed lays where they are not put back (`TOWER_PATCH`); its
  floor is cut from the bottom layer alone, under what stands on it, and the
  script writes the room's ground letters too (`AREA_WEAVE_GROUND`).

### `berry-trees.png` - the berry trees a map maker plants

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly**, on the same
ruling as `frlg-towns.png` above (the palette board, 2026-10-10: the owner chose
berry trees knowing FireRed has none). The one map maker sheet that is not
FireRed's: Pokemon Emerald's, rights holders Nintendo / Creatures / Game Freak,
no licence from them.

- **Source.** <https://github.com/pret/pokeemerald>, commit `731ad5b` - the
  disassembly of Emerald, read 2026-10-10: seven of the berry tree graphics in
  `graphics/object_events/pics/berry_trees/` (Oran, Sitrus, Pecha, Cheri,
  Rawst, Chesto and Aspear - the berries this game has as items), the four NPC
  palettes in `graphics/object_events/palettes/`, and
  `src/data/object_events/berry_tree_graphics_tables.h`, whose
  `gBerryTreePaletteSlotTable_<Berry>` names the palette each tree is drawn in.
- **pret's terms.** As for `frlg-towns.png`: nothing in the repository makes
  the extracted graphics anyone's but the rights holders', so this sits on the
  owner's ruling alone, and **nothing from pret is committed**.
- **How it was cut.** `scripts/cut-emerald-berry-trees.mjs` is the whole method:
  each tree's six 16x32 frames (grown, flowering, ripe; two of each), coloured
  from the palette its own table names for the grown stages, one berry a row on
  a new 96x224 sheet. It writes `src/game/world/generated/berryTrees.ts`, the
  order the rows are in. They are the same generation and the same overworld
  palettes FireRed's figures are drawn in, which is why they stand on its grass
  without a seam.

### `home-furniture.png` and the furniture icons - what a player arranges in THE BOLTHOLE

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly**, on the task the
owner set on 2026-10-12 ("Use FireRed's own decoration and Secret Base-style
art where it exists (dolls, cushions, plants, mats)"). FireRed has no furniture
a player moves - its houses are drawn into their maps - so all but three pieces
are Ruby/Sapphire/Emerald's Secret Base decorations: Pokemon Emerald's, rights
holders Nintendo / Creatures / Game Freak, no licence from them.

- **Source.** <https://github.com/pret/pokeemerald>, commit `731ad5b` - the
  same pinned commit `berry-trees.png` is cut from, read 2026-10-12: the Secret
  Base tilesets (`data/tilesets/primary/secret_base/` and
  `data/tilesets/secondary/secret_base/`, tiles, metatiles and palettes), the
  decoration tables that name each decoration's metatiles and shape
  (`src/data/decoration/tiles.h`, `header.h`, with the labels in
  `include/constants/metatile_labels.h`), and the doll and cushion pictures in
  `graphics/object_events/pics/dolls/` and `pics/cushions/`, each drawn in the
  NPC palette `src/data/object_events/object_event_graphics_info.h` names for it.
  Two of the dolls - Squirtle and Magnemite - are pictures Emerald carries and
  never sold.
- **The three FireRed pieces** - the house's two pot plants and its table on its
  rug - are copied off `frlg-home.png` (above), with the floor they were drawn
  standing on taken out pixel by pixel, so they can be put down on any floor.
- **The dolls of the other 138 kinds** are not on this sheet: they are drawn
  from `pokemon-icons.png` (above), FireRed's own party icons.
- **pret's terms.** As for `frlg-towns.png`: nothing in the repository makes
  the extracted graphics anyone's but the rights holders', so this sits on the
  owner's ruling alone, and **nothing from pret is committed**.
- **How it was cut.** `scripts/cut-home-furniture.mjs` (with the GBA reader it
  shares, `scripts/gba.mjs`) is the whole method: each decoration drawn from
  its own metatiles with the cave floor under it left out by tile index, each
  doll and cushion from its picture, shelf-packed onto a new 256x176 sheet. It
  writes `src/game/home/generated/furniturePieces.ts`, which is the only thing
  that knows where a piece sits on the sheet.
- **The SAND ORNAMENT** (added 2026-11-26, Emerald's `DECOR_SAND_ORNAMENT`,
  cut by the same script from the same pinned commit) is THE DIG's top find
  on THE BEACH (`src/game/minigames/dig.ts`), which paid it out by id before
  the piece existed (the harbour critic tour, 26 Nov 2026).
- **The furniture icons** - `icons/pika-cushion.png` and the twenty-one others
  named after a piece a raid or THE DIG can find - are the same pieces at 16x16, written
  by the same script: a one-tile piece is its own icon, and a bigger one is
  shrunk by a whole factor, every pixel the colour most of its block is. They
  are the one exception to "Pixel icons, authored for this repository".

### `pokemon/{front,back}/<dexId>.png` - the species sprites

- **Source.** <https://github.com/PokeAPI/sprites>, path
  `sprites/pokemon/versions/generation-iii/firered-leafgreen/` and its `back/`
  sibling. Dex IDs 1, 4, 7, 12, 16, 25 and 39, front and back, all 64x64.
  Downloaded 2026-09-19.
- **The evolved forms, from the same two directories on the same day.** Dex IDs
  2, 3, 5, 6, 8, 9, 17, 18, 26 and 40 - Ivysaur, Venusaur, Charmeleon,
  Charizard, Wartortle, Blastoise, Pidgeotto, Pidgeot, Raichu and Wigglytuff -
  front and back, all 64x64, so the whole set is one rip of one generation's art
  rather than two. Everything below applies to them identically.
- **The rest of Kanto's original 151, from the same two directories on the same
  day**, when the roster was imported: dex IDs 1 to 151, front and back, 302
  files, none larger than 64x64. `scripts/fetch-pokemon-sprites.mjs` is the
  download - it checks the PNG signature and the size of every file as it lands,
  which is the bound `spriteAssets.test.ts` holds the shipped set to - so the
  whole set can be refetched without anybody choosing a file by hand. It is
  still one rip of one generation's art, and everything below applies to all of
  it identically.
- **What was changed.** Five pixels of Eevee's front, in both palettes
  (`front/133.png`, `shiny/front/133.png`): a 3x3 plus on its muzzle in an
  index nothing else on the picture uses, pure red in the normal palette, is
  set to the fur's own index beside it (2 Dec 2026).
  `scripts/repaint-pokemon-sprites.mjs` is the whole method, and
  `fetch-pokemon-sprites.mjs` runs it after every fetch; every other file is
  byte for byte as downloaded.
- **Licence - the first two lines of that repository's own `LICENCE.txt`,
  verbatim:**

  > "All image contents within are Copyright The Pokémon Company."

  > "This repository is distributed under CC0 1.0 Universal"

- **Read that as written.** The CC0 covers the repository; the repository itself
  states the images are not the maintainers' to relicense. **These are not CC0
  sprites, and this file must not describe them as such.**

### `pokemon/shiny/{front,back}/<dexId>.png` - the species sprites in their shiny colours

- **Source.** The same repository, rip and terms as the species sprites above:
  <https://github.com/PokeAPI/sprites>, paths
  `sprites/pokemon/versions/generation-iii/firered-leafgreen/shiny/` and
  `.../back/shiny/`, dex IDs 1 to 151, 302 files, none larger than 64x64,
  downloaded 2026-10-11 by `scripts/fetch-pokemon-sprites.mjs` (which fetches
  both sets and checks each file the same way). They are FireRed/LeafGreen's
  own pictures in each species' shiny palette, for the one-in-five-hundred
  wild roll in `src/game/pokemon/shiny.ts`. Everything said above about the
  licence applies to them identically: **not CC0**, copyright The Pokémon
  Company. `spriteAssets.test.ts` holds both sets to one front and one back per
  species.

### `battle/shiny-sparkle.png` and `battle/shiny-star.png` - FireRed's shiny marks

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly**, on the same
ruling and from the same source as `pokemon-icons.png` above.

- **Source.** pret/pokefirered at commit `037335f`, fetched 2026-10-11 from
  `https://raw.githubusercontent.com/pret/pokefirered/037335f/graphics/`:
  `battle_anims/sprites/gold_stars.png` (`ANIM_TAG_GOLD_STARS`, the stars
  `AnimTask_ShinySparkles` in `src/battle_anim_special.c` puts round a shiny as
  it lands) and `summary_screen/shiny_star.png` (the star
  `src/pokemon_summary_screen.c` stands beside a shiny's picture).
- **What was changed.** Indexed colour turned into RGBA from each sheet's own
  palette, index 0 left transparent; the sparkle sheet is otherwise whole
  (16x24, the star and two twinkles where the game's tile numbers find them)
  and the star is the summary sheet's second 8x8 tile, the one its animation
  shows. `scripts/cut-frlg-shiny.mjs` is the whole method. Nothing from pret is
  committed.
- **Terms.** As for `pokemon-icons.png`: pret publishes no licence for the
  graphics it extracts, and these ship on the owner's ruling alone.
- **To remove them**, delete both files: the sparkle is skipped when its
  texture is missing, and a shiny's star would want a drawn replacement in
  `style.css`.

### `followers/<species>.png` and `followers/shiny/<species>.png` - the walking art of every Kanto Pokemon, from HeartGold/SoulSilver

FireRed/LeafGreen draws no Pokemon walking behind the player, so the one place
the walking art - the harbour's partner, and on a raid whoever leads the party - could come from without anybody drawing it is the game that
does: **Pokemon HeartGold/SoulSilver's own following-Pokemon sprites**, ripped
from that commercial DS game. Rights holder: Nintendo / Creatures / Game Freak.
It ships under the same ruling as everything else in this section - the owner
accepted ripped commercial Pokemon art knowingly for this personal,
non-commercial fan game on 2026-09-19 - and is recorded here in those words.

- **Source.** The pret disassembly of the game,
  <https://github.com/pret/pokeheartgold>, pinned at commit
  `9d8b7591f09b65804da2fb2dfd56f320633e0d36` (2026-09-21) - the same project
  family this repository already reads `pret/pokefirered` from for stats,
  moves and character casting. Each sprite is one Nitro texture,
  `files/data/mmodel/mmodel/mmodel_<n>.NSBTX`, and which `<n>` is which Pokemon
  is that repository's own `include/constants/mmodel.h`, which the script reads:
  `MMODEL_FOLLOWER_MON_<ID>` for each of Kanto's 151 (`BULBASAUR` 297 to
  `MEW` 449; the generated `src/game/base/generated/followerArt.ts` records
  each one's number). The starters' lines were fetched 2026-10-10, the other
  142 on 2026-11-14.
- **Licence.** The repository states none (GitHub reports no licence), and it is
  a reconstruction of a commercial game whose art belongs to the rights holder.
  Nothing here should be read as a licence for these images.
- **How they were cut.** `scripts/cut-hgss-followers.mjs` is the whole method:
  it reads each texture's own header and dictionaries, decodes the eight 32x32
  four-bit frames with colour 0 clear, widens each 15-bit colour by `<< 3` as
  every other GBA/DS rip here is, and lays them out as one 64x128 sheet a
  species - two poses a facing, rows down, up, left, right. Each texture holds
  two palettes, `tsure_poke0` and `tsure_poke1`, the ordinary and the shiny
  colours, and the sheet under `shiny/` is the same frames in the second.
  **Not a pixel is scaled, filtered, recoloured or moved**, so a frame here is
  the frame the game draws. HeartGold also has a female Venusaur (300, a seed on the flower); a
  save records no gender, so the male is the one cut, as the battle sprite is.
  The source textures are not committed; the script fetches them from the
  pinned commit.

### `harbour-pokemon/<species>.png` - the harbour's own Pokemon, from HeartGold/SoulSilver

The same art, the same source, the same ruling and the same script as
`followers/` above, cut for the Pokemon that live about THE HARBOUR
(`src/game/base/harbourLife.ts`) rather than follow anybody. By
`include/constants/mmodel.h` at the same pinned commit:
`MMODEL_FOLLOWER_MON_PIDGEY` 313, `MEOWTH` 350, `PSYDUCK` 352, `GROWLITHE` 356,
`MACHOP` 364, `TENTACOOL` 370, `SLOWPOKE` 377, `KRABBY` 396, `MAGIKARP` 427,
`LAPRAS` 429. Fetched 2026-10-25. Not a pixel scaled, filtered, recoloured or
moved; the game draws the swimmers sunk to the waterline by cropping, never by
editing the sheet.

### `rides/pidgeot.png` - Pidgeot, the ride out from high ground, from HeartGold/SoulSilver

The same art, the same source, the same ruling and the same script as
`followers/` above, cut for the Pokemon a raid's way out can be
(`src/game/world/exitVehicles.ts`: Pidgeot hovers over an exit near a cliff
and flies the player out). By `include/constants/mmodel.h` at the same pinned
commit: `MMODEL_FOLLOWER_MON_PIDGEOT` 315. Fetched 2026-11-05. Not a pixel
scaled, filtered, recoloured or moved.

### `exit-vehicles.png` - the boat, the bicycle and the minecart a raid leaves by

One strip of five 32x32 cells - Briney's boat facing down, up and left, the
bicycle, the minecart - standing on a raid's ways out
(`src/game/world/exitVehicles.ts` picks which). Two of the three are
**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly**, on the ruling
every rip here sits on (the owner, 2026-09-19: a personal, non-commercial fan
game); rights holders Nintendo / Creatures / Game Freak, no licence from them.

- **The boat** is Mr. Briney's, from Pokemon Emerald: pret/pokeemerald
  (<https://github.com/pret/pokeemerald>) at commit `731ad5b`, the same commit
  `berry-trees.png` is cut from, read 2026-11-05 -
  `graphics/object_events/pics/misc/mr_brineys_boat.png` (three 32x32 frames,
  `sPicTable_MrBrineysBoat`) in `graphics/object_events/palettes/npc_3.pal`,
  the palette `gObjectEventGraphicsInfo_MrBrineysBoat` names
  (`OBJ_EVENT_PAL_TAG_NPC_3`). FireRed has no small boat, only ships.
- **The bicycle** is FireRed's own, from the Cerulean Bike Shop's floor:
  pret/pokefirered at commit `037335f`, read 2026-11-05 - metatiles 643 and 644
  of `data/tilesets/secondary/bike_shop` (the red bicycle), the top layer only,
  over the `building` primary tileset's tiles and the two tilesets' palettes as
  FireRed loads them.
- **The minecart** is drawn here for this game, on a grid in the script below,
  in GBA colours: no generation III game has one. Nothing is copied from
  anywhere.
- **pret's terms.** As for `frlg-towns.png`: nothing in either repository makes
  the extracted graphics anyone's but the rights holders', so this sits on the
  owner's ruling alone, and **nothing from pret is committed**.
- **How it was cut.** `scripts/cut-exit-vehicles.mjs` is the whole method, and
  writes `src/game/world/generated/exitVehicleArt.ts` (where each cell's art
  is). Colour 0 is clear and every colour is the palette's as written; nothing
  is scaled, filtered or moved. The right-hand facings are the left ones
  mirrored at run time, as the games draw them.

### `harbour-bird.png` - the bird over the harbour: FireRed's Fly bird and its shadow

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `frlg-areas.png`: Pokemon FireRed/LeafGreen art, rights holders Nintendo /
Creatures / Game Freak, no licence from them.

- **Source.** pret/pokefirered at commit `037335f`, read 2026-10-26:
  `graphics/field_effects/pics/bird.png` (the first of its five 64x64 frames,
  the bird with nobody riding it - `sAnim_Bird_WithoutPlayer`),
  `graphics/field_effects/pics/shadow_medium.png`, and the palette FireRed
  draws the bird in, object palette 0 (`CreateFlyBirdSprite` in
  `src/field_effect.c`), `graphics/object_events/palettes/player.pal`.
  Fetched file by file from `raw.githubusercontent.com`.
- **How it was cut.** `scripts/cut-frlg-fly-bird.mjs` is the whole method:
  colour 0 clear, every other colour the palette's on the GBA's `<< 3`
  footing, nothing scaled or moved. The game draws the shadow translucent.

### `letter-pidgey.png` - the PIDGEY that takes a letter to the lab: FireRed's own

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly** on the same ruling
as `pokemon/front/` and `pokemon/back/`, which it is made of.

- **What it is.** Five pictures in a row, 40x60 each: PIDGEY stood on the desk
  FEEDBACK is written at, the same breathing in, and its wings up, folded and
  down (`src/game/feedback/letterDesk.ts`).
- **How it was made.** `scripts/draw-letter-pidgey.mjs` is the whole method:
  `pokemon/front/16.png` as it is, with the raised wing of `pokemon/back/16.png`
  put at its shoulder and turned over for the way down, and its far wing the same
  in shade. Nothing is scaled, and no pixel is drawn that is not one of theirs.

### FireRed's Pokédex entries - words, not a file under `assets/`

**TAKEN FROM A COMMERCIAL POKEMON GAME.** The Pokédex screen
(`docs/screens/pokedex/`) prints each kind's page in FireRed's own words. They
are recorded here although they ship as source rather than as an asset,
because they are the same kind of thing as the cries below: Nintendo's,
verbatim. The brief the screen was built to, on 2026-11-12, asked for
"FireRed's own dex text"; they stand on the footing of the FireRed art
accepted on 2026-09-19 and the cries on 2026-10-11 - a personal,
non-commercial fan game, the repository public - and **that footing has not
been ruled on for text by the owner in so many words**, so this entry is the
place to settle it. Rights holders Nintendo / Creatures / Game Freak; no
licence from them.

- **Source.** pret/pokefirered (<https://github.com/pret/pokefirered>), pinned
  at commit `c75f352304d529f6ba92d4f74b9cf8b5c3810788`, the commit the species
  table is read at (`tools/species/verifyExperience.mjs`). Two files, fetched
  2026-11-12: `src/data/pokemon/pokedex_entries.h` (the category, the height in
  decimetres, the weight in hectograms) and `src/data/pokemon/pokedex_text_fr.h`
  (the entries FireRed prints; LeafGreen's differ and are not taken).
- **What was changed.** Nothing in the words. `tools/pokedex/harvest.mjs` is the
  whole method and writes `tools/pokedex/frlg-pokedex.json`, 151 rows with the
  cartridge's own line breaks; `tools/pokedex/generate.mjs` writes
  `src/game/pokemon/generated/pokedexEntries.ts` from it, and
  `pokedexEntries.test.ts` holds the two together. The screen runs an entry's
  lines together for its own window to wrap, and prints sizes in metres and
  kilograms from the same numbers.
- **To remove them**, empty the `text` of each row and regenerate: the page
  still stands on the game's own data - the sprite, the types, the line and
  where a kind is found.

### `cries/<dexId>.wav` - every Pokemon's own cry, from FireRed/LeafGreen

**RIPPED FROM A COMMERCIAL POKEMON GAME, accepted knowingly.** Playtest 28 put
the cries to the owner as a call - synthesised, FireRed's own, or none - and on
2026-10-11 the owner chose FireRed's own, on the same standing as the FireRed
art accepted on 2026-09-19: a personal, non-commercial fan game, the repository
public. Rights holders Nintendo / Creatures / Game Freak; no licence from them.

- **Source.** pret/pokefirered, the community decompilation of FireRed
  (<https://github.com/pret/pokefirered>), pinned at commit `037335f` - the same
  commit the battle rules, the house and the town buildings are read from. The
  files read are `sound/direct_sound_samples/cries/<name>.wav`, one a species,
  named as PokeAPI's slug with `-` for `_` (`mr_mime`, `nidoran_f`), fetched
  2026-10-11 from
  `https://raw.githubusercontent.com/pret/pokefirered/037335f/sound/direct_sound_samples/cries/`.
  They are the game's own samples - mono, 8-bit, 10512 Hz - so the sound is
  Nintendo's; nothing in the repository licenses it.
- **What was changed.** Nothing in the sound. `scripts/fetch-frlg-cries.mjs` is
  the whole method: it keeps each file's `fmt ` and `data` chunks byte for byte
  and drops the three chunks the GBA build reads (`smpl`, `agbp`, `agbl` - loop
  and pitch data nothing here uses), and checks every file as it lands.
  `cries.test.ts` holds the shipped set to one file per dex number 1-151 and to
  that format. How the game plays one - as recorded for an ordinary cry, three
  and a half semitones lower for a faint, FireRed's own `PlayCryInternal`
  pitches - is `src/game/audio/cries.ts`, not an edit to any file.
- **Terms.** pret publishes no licence for the assets it extracts; as for
  `frlg-towns.png`, nothing in the repository makes these the maintainers' to
  license, and they ship on the owner's ruling alone. Only the 151 files the
  game plays are committed.
- **To remove them**, delete the directory: every cry has a tone stand-in
  (`standIn` in `soundEffects.ts`), so a missing file is heard as the ball's pop
  or the old falling run and nothing else changes - though `cries.test.ts`
  would need to go with it.

### If these are ever to be removed

Both entries are self-contained. `frlg-tiles.png` is loaded by `BootScene` as
`frlgTiles` and nothing draws from it yet, so deleting the file, `frlgSheet.ts`,
its test and that one loader line removes it completely. The species sprites
would need replacement art at 64x64 or smaller rather than deletion, because
`spriteAssets.test.ts` requires a front and a back for every shipped species.
