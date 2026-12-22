import type { FilmSetting } from './film';
import { setLine, stampedWords, write, type StampStyle } from './letters';
import { bar, blank, chance, disc, ink, lay, layTurned, shape, stroke, type Picture, type Point } from './pixels';

/**
 * TEAM PLANET's WANTED poster of whoever is picking THE BOSS's ring apart: the
 * player, off their own sheet, in what they have on. It is in his second film
 * (`turn.ts`) as big as the screen, and on the town's walls afterwards as big
 * as a door (`base/wantedPosters.ts`), so the face on the wall is the face in
 * the film.
 */

/** What is on it, and nothing else is. The reward is the one thing they have not got. */
export const WANTED_WORDS = { over: 'WANTED', nobody: 'THAT KID', reward: 'REWARD:', worth: 'ONE PLANET' } as const;

const PAPER = ink('#f4e6bd');
const PAPER_WORN = ink('#e6d29c');
const PAPER_EDGE = ink('#b8925a');
const PRINT = ink('#3a2418');
const RAYS = [ink('#f8d030'), ink('#e8b428')];
const FRAME = ink('#5a3a1c');
/** Printed in brown on their own paper: gold is for the seal, and red is TEAM ROCKET's. */
const PRINTED: StampStyle = { fill: ['#6a4020', '#4c2c14', '#3a2010', '#2c180c'], rim: '#2a160a', depth: '#c8a868', edge: '#f4e6bd', depthPx: 1 };

/** A person's standing picture, facing us: the top of it, from their hat to their collar. */
const HEAD = { x: 0, y: 6, width: 16, height: 16 } as const;

export interface WantedFace {
  /** The player's own sheet. */
  readonly sheet: Picture;
  /** The name they go by, if they have given one. */
  readonly name?: string | null;
  /** TEAM PLANET are gone, and somebody has finished the sentence for them. */
  readonly here?: boolean;
}

/** The big one, as it is held up in the film. */
export const WANTED = { width: 144, height: 194 } as const;
/** Where WANTED goes and where the seal does, from its top left: each is stamped on after the rest. */
export const WANTED_AT = { x: WANTED.width / 2, y: 26 } as const;
export const SEAL_AT = { x: 122, y: 118 } as const;
/** The middle of the face on it. */
export const FACE_AT = { x: WANTED.width / 2, y: 91 } as const;

const middled = (to: Picture, said: string, y: number, size: number, colour: number): void =>
  write(to, said, Math.round((to.width - setLine(said, size).width) / 2), y, size, colour);

/** Paper: worn round its edges, a nick out of it here and there, and no two sheets nicked alike. */
function sheetOfPaper(width: number, height: number, nicks: number, salt: number): Picture {
  const paper = blank(width, height, PAPER);
  bar(paper, 0, 0, width, 1, PAPER_EDGE);
  bar(paper, 0, height - 1, width, 1, PAPER_EDGE);
  bar(paper, 0, 0, 1, height, PAPER_EDGE);
  bar(paper, width - 1, 0, 1, height, PAPER_EDGE);
  for (let index = 0; index < nicks; index += 1) {
    const foot = index % 2 === 0;
    const x = Math.floor(chance(index, salt) * (width - 8));
    const deep = 2 + Math.floor(chance(index, salt + 1) * 3);
    for (let row = 0; row < deep; row += 1) {
      const y = foot ? height - 1 - row : row;
      bar(paper, x + row, y, (deep - row) * 2, 1, 0);
      bar(paper, x + row - 1, y, 1, 1, PAPER_EDGE);
      bar(paper, x + row + (deep - row) * 2, y, 1, 1, PAPER_EDGE);
    }
  }
  return paper;
}

/** The player's head and shoulders, `times` over, with TEAM PLANET's own sun coming up behind it. */
function portrait(face: Picture, times: number, width: number, height: number): Picture {
  const picture = blank(width, height, RAYS[1]);
  const middle: Point = [width / 2, height * 0.62];
  const reach = width + height;
  for (let ray = 0; ray < 12; ray += 1) {
    const [from, to] = [ray, ray + 0.5].map((at) => (at / 12) * Math.PI * 2 + 0.13);
    shape(picture, [middle, [middle[0] + Math.cos(from) * reach, middle[1] + Math.sin(from) * reach], [middle[0] + Math.cos(to) * reach, middle[1] + Math.sin(to) * reach]], RAYS[0]);
  }
  const head = { ...HEAD, y: headTop(face), height: Math.min(HEAD.height, Math.ceil(height / times)) };
  const x = Math.round(width / 2);
  const wide = head.width * times;
  // A line of their own ink round them, so a pale cap is not lost in the gold.
  const big = blank(wide, head.height * times);
  for (let row = 0; row < big.height; row += 1) {
    for (let column = 0; column < wide; column += 1) {
      big.data[row * wide + column] = face.data[(head.y + Math.floor(row / times)) * face.width + head.x + Math.floor(column / times)] ?? 0;
    }
  }
  const top = height - big.height;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]] as const) {
    lay(picture, big, x - wide / 2 + dx * Math.max(1, times / 3), top + dy * Math.max(1, times / 3), { colour: PRINT });
  }
  lay(picture, big, x - wide / 2, top);
  return picture;
}

/** The first row of the standing picture with anything on it: a cap is taller than a crop. */
function headTop(face: Picture): number {
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      if (face.data[y * face.width + x] !== 0) {
        return y;
      }
    }
  }
  return HEAD.y;
}

/** A moustache, as somebody with a pen gives one. */
const MOUSTACHE = ['#...........#', '##...##...##', '.###########', '...###.###..'] as const;

/** The player's sheet with a moustache drawn on the picture the posters use of it. */
export function moustached(face: Picture): Picture {
  const drawnOn = { ...face, data: face.data.slice() };
  const top = headTop(face) + 10;
  MOUSTACHE.forEach((row, down) =>
    [...row].forEach((cell, across) => {
      if (cell === '#') {
        drawnOn.data[(top + down) * face.width + 2 + across] = PRINT;
      }
    }),
  );
  return drawnOn;
}

/** The big poster as it comes off the press: everything but WANTED and the seal. */
export function wantedSheet({ sheet, name }: WantedFace): Picture {
  const poster = sheetOfPaper(WANTED.width, WANTED.height, 7, 83);
  // Creased across the middle, from being folded into a pocket.
  bar(poster, 2, 124, WANTED.width - 4, 1, PAPER_WORN);
  bar(poster, 71, 2, 1, WANTED.height - 4, PAPER_WORN);
  const framed = portrait(sheet, 5, 92, 78);
  const x = (WANTED.width - framed.width) / 2;
  bar(poster, x - 3, 49, framed.width + 6, framed.height + 6, FRAME);
  bar(poster, x - 1, 51, framed.width + 2, framed.height + 2, PAPER);
  lay(poster, framed, x, 52);
  middled(poster, name || WANTED_WORDS.nobody, 142, 20, PRINT);
  middled(poster, WANTED_WORDS.reward, 161, 12, PRINT);
  middled(poster, WANTED_WORDS.worth, 173, 20, PRINT);
  return poster;
}

/** WANTED, as it is stamped on. */
export const wantedStamp = (): Picture => stampedWords(WANTED_WORDS.over, 40, PRINTED);

/** TEAM PLANET's gold seal: a planet with its ring, and their P on it. */
export function planetSeal(): Picture {
  const seal = blank(40, 40);
  const [deep, dark, gold, bright, light] = ['#6c4808', '#a87414', '#d8a020', '#f8d030', '#fff4a8'].map(ink);
  for (let tooth = 0; tooth < 16; tooth += 1) {
    const turn = (tooth / 16) * Math.PI * 2;
    disc(seal, 20 + Math.cos(turn) * 15, 20 + Math.sin(turn) * 15, 4, 4, deep);
  }
  for (let tooth = 0; tooth < 16; tooth += 1) {
    const turn = (tooth / 16) * Math.PI * 2;
    disc(seal, 20 + Math.cos(turn) * 15, 20 + Math.sin(turn) * 15, 3, 3, gold);
  }
  disc(seal, 20, 20, 15, 15, bright);
  disc(seal, 20, 20, 12.5, 12.5, dark);
  disc(seal, 20, 20, 11.5, 11.5, gold);
  stroke(seal, [[13, 13], [17, 10], [21, 9]], 1, light);
  const letter = setLine('P', 20);
  for (const { ink: shapeOf, x, y } of letter.glyphs) {
    for (const [dx, colour] of [[2, deep], [1, deep], [1, light], [0, light]] as const) {
      lay(seal, shapeOf, 15 + x + dx, (colour === deep ? 15 : 14) + y, { colour });
    }
  }
  return seal;
}

/** The whole of the big one, sealed and all. */
export function wantedPoster(face: WantedFace): Picture {
  const poster = wantedSheet(face);
  const stamp = wantedStamp();
  lay(poster, stamp, WANTED_AT.x - stamp.width / 2, WANTED_AT.y - stamp.height / 2);
  layTurned(poster, planetSeal(), SEAL_AT.x, SEAL_AT.y, 1, -0.2);
  return poster;
}

const PEN = ink('#2850b0');
/** HERE!, as it comes off a pen that is being leant on. */
const HERE = [
  '..............................##.',
  '##...##.######..#####...######.##.',
  '##...##.######..######..######.##.',
  '##...##.##......##..##..##.....##.',
  '##...##.##......##..##..##.....##.',
  '#######.#####...#####...#####..##.',
  '#######.#####...####....#####..##.',
  '##...##.##......##.##...##.....#..',
  '##...##.##......##..##..##........',
  '##...##.######..##..##..######.##.',
  '##...##.######..##...##.######.##.',
] as const;

/** One of the hundreds: near to, with the word on it to be read. */
export function posterNear({ sheet, here = false }: WantedFace): Picture {
  const poster = sheetOfPaper(51, 58, 3, 91);
  middled(poster, WANTED_WORDS.over, 5, 12, PRINT);
  bar(poster, 7, 16, 37, 34, FRAME);
  lay(poster, portrait(sheet, 2, 35, 32), 8, 17);
  if (here) {
    // In the POLICEMAN's own blue pen, across the foot of it and none too straight.
    HERE.forEach((row, down) => [...row].forEach((cell, across) => cell === '#' && bar(poster, 9 + across, 43 + down, 1, 1, PEN)));
  } else {
    bar(poster, 14, 53, 23, 2, PRINT);
  }
  return poster;
}

/** How big the one on a wall is. */
export const FAR = { width: 16, height: 21 } as const;

/** The size it is on a wall: a face, and a word there is no reading from here. */
export function posterFar({ sheet, here = false }: WantedFace): Picture {
  const poster = blank(FAR.width, FAR.height, PAPER);
  bar(poster, 0, 0, FAR.width, 1, PAPER_EDGE);
  bar(poster, 0, FAR.height - 1, FAR.width, 1, PAPER_EDGE);
  bar(poster, 0, 0, 1, FAR.height, PAPER_EDGE);
  bar(poster, FAR.width - 1, 0, 1, FAR.height, PAPER_EDGE);
  for (const [x, width] of [[2, 3], [6, 1], [8, 2], [11, 3]] as const) {
    bar(poster, x, 2, width, 2, PRINT);
  }
  lay(poster, portrait(sheet, 1, 14, 13), 1, 5);
  if (here) {
    [2, 4, 5, 7, 9, 10, 12].forEach((x, index) => bar(poster, x, 17 + (index % 2), 1, 3 - (index % 2), PEN));
    bar(poster, 3, 18, 10, 1, PEN);
  } else {
    bar(poster, 4, 19, 8, 1, PRINT);
  }
  return poster;
}

/** The player's own sheet, as a film asks for it. */
export const playerSheet = (sheet: FilmSetting['sheet'], textureKey: string): Picture => sheet({ kind: 'player', textureKey });
