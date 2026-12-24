import type { Put, Rgb } from '../base/roomGround';
import { mixed } from '../base/roomGround';
import { box, disc, filled, INK, lettered, RED, WHITE } from '../base/thingArt';

/**
 * What is on the desk a letter to the lab is written at (`feedback/feedbackPanel.ts`),
 * a game pixel to the pixel: the game's own cartridge with your save in it, the
 * recorder's reels, the till receipt of everything else that goes, the clip the
 * picture is held by, and the envelope a PIDGEY takes. Phaser-free.
 */

export interface LetterPicture {
  readonly wide: number;
  readonly tall: number;
  readonly paint: (put: Put) => void;
}

const PAPER: Rgb = [250, 246, 228];
const LINE: Rgb = [164, 156, 148];
const SHELL: Rgb = [150, 152, 164];
const DARK: Rgb = [58, 54, 66];
const TAPE: Rgb = [92, 64, 48];
const STEEL: Rgb = [176, 184, 200];

const SAVE = ['### ### # # ###', '#   # # # # #  ', '### ### # # ## ', '  # # # # # #  ', '### # #  #  ###'];

/** The cartridge of the game you are playing, with a ball on its label. */
function cartridge(put: Put): void {
  box(put, 0, 3, 30, 31, SHELL);
  box(put, 3, 0, 24, 5, SHELL);
  filled(put, 4, 3, 22, 2, SHELL);
  for (const x of [6, 10, 14, 18, 22]) {
    filled(put, x, 1, 2, 2, mixed(SHELL, INK, 0.35));
  }
  box(put, 4, 8, 22, 20, [214, 74, 62]);
  filled(put, 6, 10, 18, 7, PAPER);
  lettered(put, 8, 11, SAVE, INK);
  disc(put, 15, 22, 4.2, (_dx, dy, out) => (out > 3.2 ? INK : dy === 0 ? INK : dy < 0 ? RED : WHITE));
  put(15, 22, WHITE);
  // The arrow that says which way it goes in.
  filled(put, 12, 30, 6, 1, mixed(SHELL, INK, 0.4));
  filled(put, 13, 31, 4, 1, mixed(SHELL, INK, 0.4));
}

/** The recorder's window: a tape in it, its reels a third of a turn on in each picture. */
function reels(turn: number): (put: Put) => void {
  return (put) => {
    box(put, 0, 0, 52, 22, DARK);
    filled(put, 2, 2, 48, 18, [30, 28, 38]);
    box(put, 4, 3, 44, 16, PAPER);
    filled(put, 6, 16, 40, 1, RED);
    for (const x of [11, 40]) {
      disc(put, x, 11, 5.4, (dx, dy, out) => {
        if (out > 4.4) {
          return INK;
        }
        const spoke = Math.floor(((Math.atan2(dy, dx) / Math.PI + 1) * 3 + turn / 3 + 6) % 2) === 0;
        return out < 1.2 ? INK : out > 2.8 ? TAPE : spoke ? WHITE : INK;
      });
    }
  };
}

/** What a till would print of it, torn off along the foot. */
function receipt(put: Put): void {
  for (let y = 0; y < 34; y += 1) {
    for (let x = 0; x < 28; x += 1) {
      const torn = 31 + (x % 4 < 2 ? x % 4 : 3 - (x % 4));
      if (y > torn) {
        continue;
      }
      put(x, y, x === 0 || x === 27 || y === 0 || y === torn ? INK : y === 1 ? WHITE : x > 24 ? mixed(PAPER, INK, 0.1) : PAPER);
    }
  }
  filled(put, 8, 4, 12, 2, INK);
  [[13, 6], [9, 7], [15, 4], [11, 6], [14, 5]].forEach(([wide, end], row) => {
    filled(put, 4, 9 + row * 4, wide, 1, LINE);
    filled(put, 24 - end, 9 + row * 4, end, 1, INK);
  });
}

/** A paperclip, over the top edge of whatever it holds. */
const CLIP = ['  ####  ', ' #    # ', '#  ##  #', '# #  # #', '# #  # #', '# #  # #', '# #  # #', '# #  # #', '# #  # #', '# #  # #', '#    # #', '#    # #', ' #  #  #', '  ##   #', '       #', '      # '];
function clip(put: Put): void {
  lettered(put, 1, 1, CLIP, mixed(INK, STEEL, 0.25));
  lettered(put, 0, 0, CLIP, STEEL);
}

/** Folded, in its envelope, shut with a ball. */
function envelope(put: Put): void {
  box(put, 0, 0, 24, 16, PAPER);
  for (let x = 1; x < 23; x += 1) {
    const down = Math.round((x < 12 ? x : 23 - x) * 0.72);
    put(x, down + 1, mixed(PAPER, INK, 0.55));
    put(x, Math.max(9, 15 - Math.round((x < 12 ? x : 23 - x) * 0.6)), mixed(PAPER, INK, 0.2));
  }
  disc(put, 11.5, 9, 3, (_dx, dy, out) => (out > 2.2 ? INK : dy < 0 ? RED : WHITE));
}

/** The desk: planks along it, a tile that meets itself every way. */
function desk(put: Put): void {
  for (let y = 0; y < 32; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const [plank, up] = [Math.floor(y / 16), y % 16];
      const seam = up === 15 || (up < 15 && x === (plank ? 44 : 12));
      // The grain wanders a pixel, and comes round again at the edge of the tile.
      const grain = (up + Math.round(Math.sin(((x + plank * 23) / 64) * Math.PI * 2) * 1.4) + 16) % 5 === 2 && (x * 7 + plank * 31) % 64 > 18;
      put(x, y, seam ? [58, 38, 30] : up === 0 ? [132, 90, 58] : grain ? [100, 66, 44] : [112, 76, 50]);
    }
  }
}

/** A round go, for what you say and what is stopped, played and thrown away. */
const DOTS: Readonly<Record<'talk' | 'stop' | 'play' | 'bin', readonly string[]>> = {
  talk: ['  ###  ', ' ##### ', '#######', '#######', '#######', ' ##### ', '  ###  '],
  stop: ['       ', ' ##### ', ' ##### ', ' ##### ', ' ##### ', ' ##### ', '       '],
  play: [' ##    ', ' ####  ', ' ##### ', ' ######', ' ##### ', ' ####  ', ' ##    '],
  bin: ['  ###  ', '#######', '       ', ' ##### ', ' # # # ', ' # # # ', ' ##### '],
};
const dot = (rows: readonly string[], ink: Rgb): LetterPicture => ({ wide: 7, tall: 7, paint: (put) => lettered(put, 0, 0, rows, ink) });

/** How many pictures the reels go round in, side by side in one. */
export const REEL_TURNS = 3;
const REELS_WIDE = 52;

export type LetterThing = 'cartridge' | 'receipt' | 'clip' | 'envelope' | 'reels' | 'desk' | keyof typeof DOTS;

export const LETTER_THINGS: Readonly<Record<LetterThing, LetterPicture>> = {
  cartridge: { wide: 30, tall: 34, paint: cartridge },
  receipt: { wide: 28, tall: 35, paint: receipt },
  clip: { wide: 9, tall: 17, paint: clip },
  envelope: { wide: 24, tall: 16, paint: envelope },
  reels: {
    wide: REELS_WIDE * REEL_TURNS,
    tall: 22,
    paint: (put) => Array.from({ length: REEL_TURNS }, (_turn, turn) => reels(turn)((x, y, ink) => put(x + turn * REELS_WIDE, y, ink))),
  },
  desk: { wide: 64, tall: 32, paint: desk },
  talk: dot(DOTS.talk, [232, 70, 60]),
  stop: dot(DOTS.stop, WHITE),
  play: dot(DOTS.play, WHITE),
  bin: dot(DOTS.bin, WHITE),
};
