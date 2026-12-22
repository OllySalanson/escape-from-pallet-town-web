// Draws TEAM PLANET's two, VENUS and PLUTO, for the fights they pick and what
// becomes of them after: every pixel is this file's, and no picture of anybody
// else's was opened to make it.
//
//   node scripts/draw-planet-pair.mjs
//
// Writes `public/assets/trainers/planet-pair.png`, the picture stood on the
// foe's side of the field as they challenge (`trainerFrontPics.ts`: 64x64, the
// size and manner of FireRed's own), `planet-pair-beaten.png`, the same two
// after it, `planet-pair-net.png`, the two of them in their own net, and
// `public/assets/planet-launch.png`, the two of them flung through
// the air: nearly in your face, close, near, further and far
// (`src/game/world/planetLaunch.ts`).
//
// She is all elbows and he is all apology: one arm out at whoever is in front
// of her, and he behind with his hands together. Black and gold, never red
// (`scripts/draw-team-planet.mjs`, which draws them as they walk).
import { INK, LETTER, asset, dots, hat, mesh, oval, part, picture, write } from './planet-ink.mjs';


/** Him, behind: tall, thin and sorry about all this. */
function pluto(into, { beaten }) {
  const x = 45;
  const cloth = beaten ? 'soot' : 'cloth';
  // Legs, together.
  part(into, [[x - 5, 40], [x + 6, 40], [x + 6, 57], [x + 1, 57], [x + 0.6, 45], [x, 57], [x - 5, 57]], cloth);
  part(into, [[x - 5.5, 55], [x, 55], [x, 61.5], [x - 9, 61.5], [x - 9, 59.6], [x - 6, 58]], 'white', { lit: 1, shade: 1 });
  part(into, [[x + 1, 55], [x + 6.5, 55], [x + 7, 58], [x + 10, 59.6], [x + 10, 61.5], [x + 1, 61.5]], 'white', { lit: 1, shade: 1 });
  // The tunic.
  part(into, [[x - 6, 24], [x + 7, 24], [x + 9, 28], [x + 7, 44], [x - 6, 44], [x - 8, 28]], cloth, { lit: 2, shade: 3 });
  dots(into, x - 2, 34, LETTER);
  // Hair at the back of his neck, his face, and hair in his eyes.
  part(into, oval(x + 0.5, 15.5, 8.4, 7.6), 'teal');
  part(into, oval(x, 17.5, 6.6, 6.6), 'skin');
  if (beaten) {
    dots(into, x - 5, 16, ['k.k..k.k', '.k....k.', 'k.k..k.k', '........', '..kkkk..', '.kwwwwk.', '..kkkk..']);
    dots(into, x - 6, 19, ['oo.......oo', '.o......oo.']);
    dots(into, x - 9, 12, ['.tt...............t.', 't.................tt', '.t.................t']);
  } else {
    dots(into, x - 5, 16, ['.kk..kk.', '.wk..wk.', '.wk..wk.', '........', '...kkk..', '..k...k.']);
    dots(into, x - 7, 13, ['.tttt..tttttt.', 'tttt.....tttt.', 'ttt........ttt', 'tt..........tt', 'tT..........Tt'.replaceAll('T', 't')]);
    // A bead of sweat.
    dots(into, x + 8, 17, ['..b..', '..b..', '.bwb.', 'bwwbb', 'bwbbb', '.bbb.']);
  }
  hat(into, x + (beaten ? 1 : 0), beaten ? 7 : 8, 7.4);
  if (beaten) {
    // Arms hung at his sides.
    part(into, [[x - 8, 26], [x - 5, 26], [x - 7, 41], [x - 11, 40]], cloth);
    part(into, oval(x - 9, 42, 2.6, 2.6), 'white', { lit: 1, shade: 1 });
    part(into, [[x + 6, 26], [x + 9, 26], [x + 12, 40], [x + 8, 41]], cloth);
    part(into, oval(x + 10, 42, 2.6, 2.6), 'white', { lit: 1, shade: 1 });
  } else {
    // Hands together under his chin: please.
    part(into, [[x - 8, 26], [x - 4, 26], [x - 2, 33], [x - 1, 30], [x + 1, 33], [x - 2, 37], [x - 7, 35]], cloth);
    part(into, [[x + 9, 26], [x + 5, 26], [x + 3, 33], [x + 2, 30], [x, 33], [x + 3, 37], [x + 8, 35]], cloth);
    part(into, oval(x + 0.5, 29.5, 3, 3.4), 'white', { lit: 1, shade: 1 });
    dots(into, x, 26, ['k', 'k', 'k', 'k', 'k']);
  }
}

/** Her, in front: one arm out at whoever is in the way. */
function venus(into, { beaten }) {
  const x = 25;
  const cloth = beaten ? 'soot' : 'cloth';
  // Hair behind her: a long sweep of it off to the right, or on end.
  if (beaten) {
    part(into, [[x - 11, 22], [x - 16, 17], [x - 11, 19], [x - 14, 11], [x - 8, 16], [x - 7, 9], [x, 14], [x + 8, 9], [x + 8, 16], [x + 14, 12], [x + 11, 19], [x + 16, 19], [x + 10, 25], [x + 11, 33], [x + 5, 29], [x - 6, 29], [x - 11, 33]], 'pink');
  } else {
    part(into, [[x - 6, 15], [x + 6, 14], [x + 11, 20], [x + 15, 25], [x + 14, 32], [x + 17, 38], [x + 11, 37], [x + 6, 33], [x - 8, 30], [x - 9, 20]], 'pink', { lit: 2, shade: 3 });
  }
  // Legs, planted wide.
  part(into, [[x - 5, 42], [x + 6, 42], [x + 10, 57], [x + 5, 57], [x + 0.5, 47], [x - 6, 57], [x - 11, 57]], cloth);
  part(into, [[x - 11.5, 54], [x - 5, 54], [x - 6, 62], [x - 17, 62], [x - 17, 60], [x - 12.5, 58]], 'white', { lit: 1, shade: 1 });
  part(into, [[x + 4, 54], [x + 10, 54], [x + 11.5, 58], [x + 16, 60], [x + 16, 62], [x + 5, 62]], 'white', { lit: 1, shade: 1 });
  // The tunic, nipped at a gold belt.
  part(into, [[x - 6, 28], [x + 6, 28], [x + 8, 31], [x + 5, 39], [x + 8, 47], [x - 7, 47], [x - 5, 39], [x - 8, 31]], cloth, { lit: 2, shade: 3 });
  part(into, [[x - 6, 39], [x + 6, 39], [x + 6.6, 42], [x - 6.6, 42]], 'gold', { lit: 1, shade: 1 });
  dots(into, x - 3, 31, LETTER);
  // Her face.
  part(into, oval(x - 1, 21, 7, 7), 'skin');
  if (beaten) {
    dots(into, x - 6, 18, ['k.......k.', '.kk...kk..', '...k.k....', '.kk...kk..', 'k.......k.', '..kkkkk...', '..kwwwk...', '..kkkkk...']);
    dots(into, x - 7, 23, ['.oo.......o', 'oo.......oo', '.o.........']);
  } else {
    dots(into, x - 6, 18, ['kk....kkk.', '.kk..kk...', '.wk..wkk..', '.wk..wk...', '..........', '..kkkkk...', '..kwwwr...', '...krr....']);
    // Hair either side of it.
    part(into, [[x - 9, 16], [x - 5, 15], [x - 6.5, 20], [x - 6, 28], [x - 9, 31], [x - 10, 22]], 'pink', { lit: 1, shade: 1 });
    part(into, [[x + 5, 15], [x + 8, 16], [x + 9, 24], [x + 8, 31], [x + 5, 27], [x + 6, 20]], 'pink', { lit: 1, shade: 1 });
  }
  hat(into, x - 1, beaten ? 10 : 11.5, 8);
  if (beaten) {
    // Both arms flung up, and nothing in them.
    part(into, [[x - 6, 29], [x - 7, 33], [x - 15, 27], [x - 17, 21], [x - 13, 21], [x - 12, 25]], cloth);
    part(into, oval(x - 15, 19, 3, 3), 'white', { lit: 1, shade: 1 });
    part(into, [[x + 6, 29], [x + 7, 33], [x + 13, 38], [x + 16, 36], [x + 13, 33]], cloth);
    part(into, oval(x + 16, 38, 2.8, 2.8), 'white', { lit: 1, shade: 1 });
  } else {
    // One arm straight out, a finger on the end of it; the other on her hip.
    part(into, [[x - 6, 28.5], [x - 6, 33.5], [x - 17, 33], [x - 17, 29]], cloth, { lit: 1, shade: 1 });
    part(into, [[x - 16, 28], [x - 16, 34], [x - 20, 34], [x - 21, 31.6], [x - 25, 31.4], [x - 25, 29], [x - 20, 28.4]], 'white', { lit: 1, shade: 1 });
    part(into, [[x + 6, 29], [x + 13, 35], [x + 8, 41], [x + 5, 39], [x + 8, 35.4], [x + 5, 33]], cloth, { lit: 1, shade: 1 });
    part(into, oval(x + 6.5, 40.5, 2.6, 2.4), 'white', { lit: 1, shade: 1 });
  }
}

/** Smoke coming off the pair of them. */
const PUFFS = ['...ooo...', '.oogggo..', 'oggwwggo.', 'ogwwwwggo', 'oggwwgggo', '.ogggggo.', '..ooooo..'];

function pair(beaten) {
  const out = picture(64, 64);
  pluto(out, { beaten });
  venus(out, { beaten });
  if (beaten) {
    dots(out, 30, 0, PUFFS);
    dots(out, 55, 9, PUFFS);
    dots(out, 1, 7, PUFFS);
  }
  return out;
}

// -- flung ------------------------------------------------------------------

/** Off the ground with everything out: `a` is the hair, whoever's. Turned a quarter at a time by whoever draws it, so every pixel stays one. */
const FLUNG = {
  near: [
    '........................',
    '.........kkkkk..........',
    '........kuhhudk.........',
    '.......kuhuuudk.kk......',
    '.......kuuuuudkkyyk.....',
    '......kkkuuddkyyyk......',
    '..kk.kyyykkkyyyYkaa.kk..',
    '.kwwkkYyyyyyyYkkaaakwwk.',
    '.kwwukaYYYYYkkaaaakuwwk.',
    '..kkuukasskssaaaakuukk..',
    '....kuuskwskwsaakuuk....',
    '.....kuusskkssakuuk.....',
    '......kuuskkskuuk.......',
    '.......kuyyyyuuk........',
    '.......kuyuuyuuk........',
    '.......kuyyyyuk.........',
    '......kuuyuuuudk........',
    '.....kuudkuudkddk.......',
    '....kuddk.kk.kddk.......',
    '...kwwdk......kddk......',
    '..kwwwk........kwwk.....',
    '...kkk.........kwwwk....',
    '................kkk.....',
    '........................',
  ],
  far: ['............', '....kkkk....', '...kuhudky..', '..kyyuuyyk..', 'kwkkyyykaakw', '.kukasskakuk', '..kusskauk..', '...kuyyuk...', '...kuyuuk...', '..kudkkudk..', '.kwk...kwk..', '............'],
  dot: ['..kk..', '.kuuky', 'kyyyyk', '.kaak.', '.kuuk.', '..kk..'],
};
const LAUNCH_INK = { ...INK, h: '#6e6484' };

/** How they take it, at the two sizes there is a face to see: she with her eyes shut, he with his open. */
const AIRBORNE = [
  { hair: 'pink', closest: ['kk....kk', '.kk..kk.', 'kk....kk', '........', '..kkkk..', '.kwwwwk.', '.krrrrk.', '..kkkk..'], close: ['k...k', '.k.k.', '.....', '.kkk.', '.krk.', '.kkk.'] },
  { hair: 'teal', closest: ['.ww..ww.', '.wk..kw.', '.ww..ww.', '........', '..kkkk..', '.krrrrk.', '..kkkk..'], close: ['ww.ww', 'wk.kw', '.....', '.kkk.', '.krk.', '.kkk.'] },
];
/** One of them come up off the ground at whoever is looking down: arms, legs and hair out, about a middle, at a size. */
function airborne(into, who, cx, cy, size) {
  const { hair } = AIRBORNE[who];
  const at = (points) => points.map(([x, y]) => [cx + x * size, cy + y * size]);
  const round = (x, y, rx, ry) => oval(cx + x * size, cy + y * size, rx * size, ry * size);
  const small = { lit: 1, shade: 1 };
  if (who === 0) {
    part(into, at([[-5, -12], [-11, -18], [-10, -10], [-21, -3], [-12, 0], [-19, 7], [-9, 6], [-10, 13], [-3, 6], [3, 6], [10, 13], [9, 6], [19, 7], [12, 0], [21, -3], [10, -10], [11, -18], [5, -12]]), hair, small);
  } else {
    part(into, at([[-6, -13], [-13, -15], [-11, -9], [-16, -4], [-11, -2], [-12, 5], [-5, 3], [5, 3], [12, 5], [11, -2], [16, -4], [11, -9], [13, -15], [6, -13]]), hair, small);
  }
  // Legs, and the boots on the end of them.
  part(into, at([[-5, 7], [1, 8], [-6, 17], [-11, 14]]), 'cloth', small);
  part(into, at([[5, 7], [-1, 8], [6, 17], [11, 14]]), 'cloth', small);
  part(into, at([[-12, 13], [-6, 17], [-9, 21], [-15, 20], [-15, 17]]), 'white', small);
  part(into, at([[12, 13], [6, 17], [9, 21], [15, 20], [15, 17]]), 'white', small);
  // Arms, up and out, with nothing to hold on to.
  part(into, at([[-5, -1], [-5, 4], [-16, -4], [-17, -9], [-13, -9]]), 'cloth', small);
  part(into, at([[5, -1], [5, 4], [16, -4], [17, -9], [13, -9]]), 'cloth', small);
  part(into, round(-16, -10.5, 3.2, 3.2), 'white', small);
  part(into, round(16, -10.5, 3.2, 3.2), 'white', small);
  part(into, at([[-6, -2], [6, -2], [7, 9], [-7, 9]]), 'cloth', small);
  if (size === 1) {
    dots(into, cx - 3, cy + 2, LETTER);
  } else {
    dots(into, Math.round(cx - 2), Math.round(cy + 1), ['yyy.', 'y.yY', 'yyY.', 'yY..']);
  }
  part(into, round(0, -5.5, 7, 6.6), 'skin', small);
  const face = AIRBORNE[who][size === 1 ? 'closest' : 'close'];
  dots(into, Math.round(cx - face[0].length / 2), Math.round(cy - (size === 1 ? 9 : 8) * size), face);
  hat(into, cx, cy - 15.5 * size, 6.6 * size, 0.55);
}

write(asset('trainers/planet-pair.png'), pair(false));
write(asset('trainers/planet-pair-beaten.png'), pair(true));
// And in their own net (`src/game/world/planetNet.ts`): hers to throw, and his to hold the other end of.
const netted = pair(false);
mesh(netted, { left: 0, top: 0, width: 64, height: 64 }, (x, y) => y > 1 && y < 63 && Math.abs(x - 32) < 14 + 17 * Math.sqrt(Math.min(1, (y - 1) / 34)), { gap: 11, across: 3 });
write(asset('trainers/planet-pair-net.png'), netted);

// A row each, her then him; a cell each for closest, close, near, further and far.
const CELL = 48;
const launch = picture(CELL * 5, CELL * 2);
['#e868a8', '#40c8a8'].forEach((hair, row) => {
  const inks = { ...LAUNCH_INK, a: hair };
  const middle = row * CELL + CELL / 2;
  for (const [cell, size] of [[0, 1], [1, 0.74]]) {
    const one = picture(CELL, CELL);
    airborne(one, row, CELL / 2, CELL / 2, size);
    for (let y = 0; y < CELL; y += 1) one.data.copy(launch.data, ((row * CELL + y) * launch.width + cell * CELL) * 4, y * CELL * 4, (y + 1) * CELL * 4);
  }
  dots(launch, CELL * 2 + 12, middle - 12, FLUNG.near, inks);
  dots(launch, CELL * 3 + 18, middle - 6, FLUNG.far, inks);
  dots(launch, CELL * 4 + 21, middle - 3, FLUNG.dot, inks);
});
write(asset('planet-launch.png'), launch);
