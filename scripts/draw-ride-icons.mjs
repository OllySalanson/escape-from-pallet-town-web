// Draws a raid's four rides home into public/assets/icons, for the compass and
// Oak's wireless: the bike, the boat, the minecart and PIDGEOT, each in the
// colours of the ride standing on the map (`exit-vehicles.png`,
// `rides/pidgeot.png`), so the picture that is followed is the thing arrived at.
//
//   node scripts/draw-ride-icons.mjs
//
// Same rules as the rest of the set (see ASSET_PROVENANCE.md): 16x16 RGBA, one
// shared outline (#241f2e) and a shade/base/light triple per hue. Written as
// character art so a shape can be nudged a pixel without redrawing it, and so
// the output is byte-stable.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const SIZE = 16;
const OUT = new URL('../public/assets/icons/', import.meta.url);

const hex = (value) => [
  parseInt(value.slice(0, 2), 16),
  parseInt(value.slice(2, 4), 16),
  parseInt(value.slice(4, 6), 16),
  255,
];
const C = {
  o: hex('241f2e'),
  // steel: the bike's rims and screen, the boat's cabin, the cart's rail
  n: hex('7c7c94'), N: hex('b4b8d0'), l: hex('f4f4fc'),
  // the bike's red
  r: hex('a82820'), R: hex('e04830'), h: hex('f8a890'),
  // the boat's red-brown boards
  b: hex('8c3428'), B: hex('b85840'),
  // the cart's ore, and PIDGEOT's back
  e: hex('6c4828'), E: hex('b8703c'), y: hex('d8a868'),
  // PIDGEOT's breast, crest and beak
  c: hex('f8e0a0'), p: hex('d85038'), P: hex('f8b830'), k: hex('a83898'), K: hex('f078c8'),
};

const ICONS = {
  // Side on and facing left, as it stands on the map: the screen, the red tank, the seat.
  'ride-bike': [
    '................',
    '................',
    '...ooo..........',
    '..ollo..........',
    '..olNooo........',
    '.olNNonno.......',
    '.olNNoooohooo...',
    '.oooorrohRRRooo.',
    '..ooorRRRRRnnnno',
    '.onnnorRRRrooooo',
    'onNlNnorrronNlNn',
    'onlollnooonlloln',
    'onNlNnooooonNlNn',
    '.onnno.....onnno',
    '..ooo.......ooo.',
    '................',
  ],
  // Its side to the player, bow to the left: the white cabin on red-brown boards.
  'ride-boat': [
    '................',
    '.........o......',
    '.........oo.....',
    '....ooooooo.....',
    '....ollllNo.....',
    '....olnnlNo.....',
    '....olnnlNo.....',
    'oo..ollllNooooo.',
    'oloooooooooBBbo.',
    'ollllllllllllNo.',
    'oBBllllllllllNo.',
    'obBBBBBBBBBBBbo.',
    '.obbBBBBBBBBbo..',
    '..oooooooooo....',
    '................',
    '................',
  ],
  // Heaped with ore, on its rail.
  'ride-minecart': [
    '................',
    '................',
    '.....ooo.oo.....',
    '...ooEyoEyEoo...',
    '..oEyEEeEEyEeo..',
    'oooooooooooooooo',
    'olNNNNNNNNNNNNno',
    'oooooooooooooooo',
    '.olNNNNNNNNNNno.',
    '.olNnNNNNNNnNno.',
    '..olNNNNNNNNno..',
    '..oonnnnnnnnoo..',
    '...onNo..onNo...',
    'nnnonnonnonnonnn',
    '....oo....oo....',
    '................',
  ],
  // PIDGEOT's head, side on: the long crest thrown back, the pale face.
  'ride-bird': [
    '................',
    '....oooooooo....',
    '..ooPPPPPPPPoo..',
    '.oePPPPPPPPPPPo.',
    '.oeEPPPppPPPPPPo',
    'oeEEEPpppppooPPo',
    'oElooEEppppppooo',
    'kKoocEEEEpoppppo',
    'KKkccEEEEEooooo.',
    'okcccccEEEEo....',
    '.occcccEEEEo....',
    '..occccEEEEeo...',
    '..ocyccEEEEeo...',
    '..occyccEEEEeo..',
    '...ooooooooooo..',
    '................',
  ],
};

function crc32(bytes) {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}
function encodePng(width, height, rgba) {
  const chunk = (type, body) => {
    const out = Buffer.alloc(body.length + 12);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, 'ascii');
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, rows] of Object.entries(ICONS)) {
  if (rows.length !== SIZE) throw new Error(`${name}: expected ${SIZE} rows, got ${rows.length}`);
  const rgba = Buffer.alloc(SIZE * SIZE * 4);
  rows.forEach((row, y) => {
    if (row.length !== SIZE) throw new Error(`${name}: row ${y} is ${row.length} wide: "${row}"`);
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      if (!C[ch]) throw new Error(`${name}: no colour "${ch}"`);
      Buffer.from(C[ch]).copy(rgba, (y * SIZE + x) * 4);
    });
  });
  writeFileSync(new URL(`${name}.png`, OUT), encodePng(SIZE, SIZE, rgba));
  console.log(`drew ${name}`);
}
