/**
 * The little pictures an attack is made of (`feel/moveMotion.ts` flies them):
 * a flame, a bubble, a leaf, a vine, a claw's three marks. Drawn here a pixel
 * at a time, a letter a colour, on the Pokemon's own pixel grid - one dark
 * edge, one body, one light, lit from the top left as FireRed's are.
 */
export const MOVE_INK: Readonly<Record<string, string>> = {
  // Fire, its edge to its heart.
  r: '#c03018', o: '#f07828', y: '#f8d048', w: '#fffce8',
  // Water.
  b: '#3870c0', l: '#a8dcf8', d: '#70b0e8',
  // Leaves and vines.
  G: '#285828', g: '#58b048', L: '#b0e880',
  // Lightning's edge.
  k: '#b87010',
  // Poison.
  p: '#b070d8', P: '#603090',
  // Wind, thread and a voice.
  s: '#a0b8d0', S: '#506080',
  // Sand and seeds.
  t: '#e0c080', u: '#a07838', U: '#604820',
};

export type MoveArtName =
  | 'flame' | 'blaze' | 'ember' | 'bubble' | 'bubbleSmall' | 'bubbleBig' | 'pop' | 'drop' | 'leaf' | 'leafFlat' | 'vine'
  | 'claws' | 'star' | 'chip' | 'needle' | 'venom' | 'gust' | 'grain' | 'thread' | 'bolt' | 'fork' | 'voice' | 'seed' | 'sprout' | 'glow'
  | 'boulder' | 'chunk' | 'foot' | 'venomSmall' | 'venomBig' | 'spark' | 'zedSmall' | 'zed' | 'zedBig' | 'frostSmall' | 'frost' | 'bird' | 'mendSmall' | 'mend' | 'mendBig';

/** Each picture's frames, rows of letters; a dot is nothing. */
export const MOVE_ART: Readonly<Record<MoveArtName, readonly (readonly string[])[]>> = {
  flame: [
    ['....r....', '...rr....', '...ror...', '..roor.r.', '.rroorrr.', '.rooyoor.', 'rooyyyoor', 'rooywyoor', 'royywwyor', '.royyyor.', '..rrrrr..'],
    ['.....r...', '....rr...', '...ror...', '.r.roor..', '.rrroorr.', '.rooyoor.', 'rooyyyoor', 'rooywyoor', 'roywwyyor', '.royyyor.', '..rrrrr..'],
  ],
  blaze: [
    ['......r......', '.....rr......', '.....ror.....', '....roor..r..', '..r.rooor.rr.', '..rrrooorrror', '.rorrooooroor', '.roorooyooor.', 'rooooyyyooor.', 'rooyoyyyyooor', 'rooyyywyyyoor', 'rooyywwwyyoor', 'royyywwwwyyor', '.royywwwwyor.', '..royyyyyor..', '...rrrrrrr...'],
    ['.......r.....', '......rr.....', '.....rorr....', '..r..rooor...', '.rr.rooor..r.', 'rorrroorr.rr.', 'rooroooorrror', '.rooooyoorror', '.roooyyyooor.', 'roooyyyyoooor', 'rooyyywyyyoor', 'rooyywwwyyoor', 'royywwwwyyyor', '.royywwwyyor.', '..royyyyyor..', '...rrrrrrr...'],
  ],
  ember: [['..r..', '.ror.', '.royr', 'royor', 'rooor', '.rrr.']],
  bubbleSmall: [['.bbb.', 'bwllb', 'blllb', 'blldb', '.bbb.']],
  bubble: [['..bbbb..', '.bllllb.', 'blwwlllb', 'blwllllb', 'bllllldb', 'bllllddb', '.bllddb.', '..bbbb..']],
  bubbleBig: [
    ['...bbbbb...', '.bblllllbb.', '.bllwwlllb.', 'bllwwlllllb', 'bllwllllllb', 'blllllllldb', 'blllllllddb', 'blllllldddb', '.blllldddb.', '.bbdddddbb.', '...bbbbb...'],
  ],
  pop: [['.....b.....', '.l.......l.', '..b.....b..', '...........', '...........', 'b.........b', '...........', '...........', '..b.....b..', '.l.......l.', '.....b.....']],
  drop: [['..b..', '..b..', '.blb.', '.blb.', 'bwllb', 'blldb', '.bbb.']],
  leaf: [['......GGG.', '...GGgggG.', '..GgLgggG.', '.GgLgggG..', 'GgLgggG...', 'GggggG....', 'GGGGG.....', 'G.........']],
  leafFlat: [['..GGGGGG..', '.GgLLgggG.', 'GgLgggggGG', '.GgggggG..', '..GGGGG...']],
  vine: [['.GGG.', 'GLggG', 'GgggG', 'GgggG', '.GGG.']],
  claws: [claws(0.35), claws(0.7), claws(1), claws(1, 0.45)],
  star: [star(7, 3), star(12, 5.5), star(13, 7, true)],
  chip: [['.y.', 'ywy', '.y.']],
  // Rock, whole and in bits.
  boulder: [rock(24, 20)],
  chunk: [rock(9, 8)],
  // A bare foot, toes first, side on: Low Kick's.
  foot: [['....UUUU.......', '...UtttuU......', '...UtttuU......', '...UtttuU......', '...UtttuUUU....', '..UttttttuuUUU.', '.UtttttttttwtwU', '.UttttttttttUtU', '.UuttuuutttuUuU', '..UUUUUUUUUUUU.']],
  needle: [['........ww.', '.....wwwpP.', '..wwwpppP..', 'wwpppPP....', '.PPPP......']],
  venom: [['..P..', '.PpP.', 'PpwpP', 'PpppP', '.PPP.']],
  gust: [['....wwwwww....', '..wwsssssww...', '.wss......ww..', 'ws..........w.', 's............s'], ['.....wwww.....', '...wwsssww....', '..ws.....sw...', '..s........w..', '............s.']],
  grain: [['.t.', 'ttu', '.u.'], ['tu', 'uu']],
  thread: [['.ww.', 'wwws', 'wwss', '.ss.']],
  bolt: [
    ['.....kkk.', '....kywk.', '...kywk..', '..kywk...', '.kywwkkk.', '.kwwwwyk.', '.kkkwyk..', '...kyk...', '..kwyk...', '..kyk....', '.kyk.....', '.kk......'],
    ['.kkk.....', '.kwyk....', '..kwyk...', '...kwyk..', '.kkkwwyk.', '.kywwwwk.', '..kywkkk.', '...kyk...', '...kywk..', '....kyk..', '.....kyk.', '......kk.'],
  ],
  fork: [['..k....k.', '.kyk..kyk', '..kwk.kyk', '...kwkwk.', '....kwk..', '.....k...']],
  voice: [['wwS.....', '..wwS...', '....wS..', '.....wS.', '.....wS.', '......wS', '......wS', '......wS', '......wS', '.....wS.', '.....wS.', '....wS..', '..wwS...', 'wwS.....']],
  seed: [['.UUU..', 'UttuU.', 'UtttuU', 'UttuuU', '.UuuU.', '..UU..']],
  sprout: [['.GG...GG.', 'GgLG.GLgG', 'GggG.GggG', '.GgG.GgG.', '..GgGgG..', '...GgG...', '....G....', '....G....']],
  glow: [['.ggg.', 'gLLLg', 'gLwLg', 'gLLLg', '.ggg.'], ['.g.', 'gLg', '.g.']],
  // What is wrong with a Pokemon (`feel/ailments.ts`).
  venomSmall: [['.PP.', 'PwpP', 'PppP', '.PP.']],
  venomBig: [['..PPP..', '.PpppP.', 'PpwwppP', 'PpwpppP', 'PpppppP', '.PpppP.', '..PPP..']],
  spark: [
    ['....kk', '...kyk', '..kwk.', '.kwyk.', 'kywwyk', '.kwyk.', '.kyk..', 'kyk...', 'kk....'],
    ['kk....', 'kyk...', '.kwk..', '.kywk.', 'kywwyk', '.kywk.', '..kyk.', '...kyk', '....kk'],
  ],
  zedSmall: [zed(4, 1)],
  zed: [zed(6, 1)],
  zedBig: [zed(8, 2)],
  frostSmall: [['.d.', 'dwd', '.d.']],
  frost: [['....b....', '.b..l..b.', '..blwlb..', '..lwdwl..', 'blwdwdwlb', '..lwdwl..', '..blwlb..', '.b..l..b.', '....b....']],
  // Health coming back (`feel/healGlow.ts`).
  mendSmall: [['.G.', 'GwG', '.G.']],
  mend: [['...G...', '..GLG..', '.GLwLG.', 'GLwwwLG', '.GLwLG.', '..GLG..', '...G...']],
  mendBig: [['.....G.....', '.....G.....', '....GLG....', '....GLG....', '..GGLwLGG..', 'GGLLwwwLLGG', '..GGLwLGG..', '....GLG....', '....GLG....', '.....G.....', '.....G.....']],
  bird: [['...kkk...', '..kyyyk..', '.kySyyyk.', 'ooyyyyyk.', '.kyyyywyk', '..kyyyyk.', '...kkkk..']],
};

/** Three marks raked down and to the left, drawn as far as `drawn` of the way, or eaten from the top by `gone`. */
function claws(drawn: number, gone = 0): string[] {
  const SIZE = 27;
  const rows = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => '.'));
  const LONG = 19;
  for (let mark = 0; mark < 3; mark += 1) {
    const [left, top] = [mark * 7 + 7, mark === 1 ? 1 : 4];
    for (let at = Math.round(LONG * gone); at < Math.round(LONG * drawn); at += 1) {
      // Thin where it goes in and comes out, three wide between.
      const wide = at < 3 || at > LONG - 4 ? 1 : at < 6 || at > LONG - 7 ? 2 : 3;
      const x = left + 4 - Math.round(at * 0.42);
      for (let across = 0; across <= wide; across += 1) {
        rows[top + at][x + across] = across === wide ? 'o' : 'w';
      }
    }
  }
  return rows.map((row) => row.join(''));
}

/** A lump of rock, lit from the top left, with a crack or two in it when there is room. */
function rock(wide: number, high: number): string[] {
  return Array.from({ length: high }, (_row, y) =>
    Array.from({ length: wide }, (_cell, x) => {
      const [across, down] = [((x + 0.5) / wide) * 2 - 1, ((y + 0.5) / high) * 2 - 1];
      const turn = Math.atan2(down, across);
      // Flat underneath, and not quite round anywhere else.
      const out = (Math.abs(across) ** 2.4 + Math.abs(down) ** (down > 0 ? 3.4 : 2.2)) * (1 + 0.09 * Math.sin(turn * 5 + 1) + 0.05 * Math.sin(turn * 9));
      if (out > 1) return '.';
      if (out > 1 - 5 / wide) return 'U';
      const lit = -(across * 0.55 + down * 0.85) + ((x + y) % 2 ? 0.1 : -0.1);
      const isCrack = wide > 12 && ((x === 15 + Math.floor(y / 4) - (y % 3 === 0 ? 1 : 0) && y > 5 && y < 13) || (y === 13 && x > 8 && x < 13));
      return isCrack ? 'U' : lit > 0.3 ? 't' : lit > -0.42 ? 'u' : 'U';
    }).join(''),
  );
}

/** A Z of this size, white with a dark edge all the way round so it reads over anything. */
function zed(size: number, thick: number): string[] {
  const inked = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < size && y < size && (y < thick || y >= size - thick || Math.abs(x + y - (size - 1)) < thick);
  return Array.from({ length: size + 2 }, (_row, y) =>
    Array.from({ length: size + 2 }, (_cell, x) => {
      const near = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => inked(x - 1 + dx, y - 1 + dy)));
      return inked(x - 1, y - 1) ? 'w' : near ? 'S' : '.';
    }).join(''),
  );
}

/** A blow's own star: eight points, white at its heart. Hollow is the same star going. */
function star(outer: number, inner: number, hollow = false): string[] {
  const size = outer * 2 + 1;
  return Array.from({ length: size }, (_row, y) =>
    Array.from({ length: size }, (_cell, x) => {
      const [dx, dy] = [x - outer, y - outer];
      const out = Math.hypot(dx, dy);
      const turn = (Math.atan2(dy, dx) / (Math.PI / 4) + 8) % 1;
      // Out along each point and in between them, the diagonal ones a little shorter.
      const point = Math.abs(((Math.atan2(dy, dx) / (Math.PI / 4) + 8.5) | 0) % 2) === 0 ? outer : outer * 0.8;
      const edge = inner + (point - inner) * Math.abs(turn - 0.5) * 2;
      if (out > edge + 0.35) return '.';
      if (hollow) return out > edge - 2.2 ? 'y' : '.';
      return out < edge * 0.55 ? 'w' : out < edge * 0.82 ? 'y' : 'o';
    }).join(''),
  );
}

export interface MoveArtCell {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Where each frame sits on the one sheet they are all painted on: a row a picture. */
export function moveArtSheet(): { readonly width: number; readonly height: number; readonly cells: ReadonlyMap<string, MoveArtCell> } {
  const cells = new Map<string, MoveArtCell>();
  let y = 0;
  let width = 0;
  for (const [name, frames] of Object.entries(MOVE_ART)) {
    let x = 0;
    let tall = 0;
    frames.forEach((rows, frame) => {
      cells.set(`${name}-${frame}`, { x, y, width: rows[0].length, height: rows.length });
      x += rows[0].length + 1;
      tall = Math.max(tall, rows.length);
    });
    width = Math.max(width, x);
    y += tall + 1;
  }
  return { width, height: y, cells };
}

export function paintMoveArt(paint: (x: number, y: number, ink: string) => void): void {
  const { cells } = moveArtSheet();
  for (const [name, frames] of Object.entries(MOVE_ART)) {
    frames.forEach((rows, frame) => {
      const cell = cells.get(`${name}-${frame}`)!;
      rows.forEach((row, dy) => [...row].forEach((letter, dx) => letter !== '.' && paint(cell.x + dx, cell.y + dy, MOVE_INK[letter])));
    });
  }
}
