import { getBaseMapFor } from '../base/baseMap';
import { BASE_TILESET } from '../base/baseTileset';
import { CLOUD_ISLAND } from '../base/harbourCloud';
import { THINGS_TAKEN } from '../base/planetHeist';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { DUSK_CLOUD, GOLD_CLOUD, pour } from './cloud';
import { exclaim, standFollower, standPerson, stepping, type Facing } from './figures';
import { shotInSteps, type FilmPainter, type FilmSetting, type FilmSheet, type Shot } from './film';
import { letterbox, sayInBox } from './letters';
import { ringLoad, STREET_THINGS } from './loot';
import { bar, blank, chance, clamp, easeIn, easeOut, flash, glow, ink, lay, layTurned, lerp, share, smooth, wash, type Picture } from './pixels';
import { drawBeam, drawShip, type Riding } from './planetShip';
import { drawTiles, furtherOff, TILE } from './tiles';
import { shadowOf } from './titleShot';

/**
 * THE HARBOUR is robbed: the real one, off its own tiles, with everything in it
 * that the raids are for going up in the ship's light - and then the cloud is
 * let go over every street of it, and the ship goes down the pit of THE RAID
 * ARENA, where the player is about to be stood looking down.
 *
 * One camera, from the fountain to the bowl. Everything below is where it is in
 * the harbour, in pixels from its top left, and the camera puts it on the screen.
 */

/** The moments of it. */
const PIKACHU_LIT = 620;
const GIRL_SAYS = 860;
const RISES = [2150, 2650] as const;
const POURS = [2620, 4250] as const;
const DIVES = [4150, 5080] as const;
const SWALLOWS = [5080, 5520] as const;

export const HARBOUR_SHOT_MS = 5600;
export const HARBOUR_WORDS = ['GIRL: "PIKACHU!"'] as const;

/** The piece of the harbour the camera ever sees: from the workshop to the shops, and from the trees over the bowl to the bay. */
const PIECE = { left: 2, top: 0, width: 56, height: 58 } as const;

/** Who is out in the square as it happens, and which way each legs it. */
const TOWNSFOLK = [
  { design: 'old-man', x: 384, y: 634, runs: -1, at: 420 },
  { design: 'lass', x: 522, y: 716, runs: 1, at: 560 },
  { design: 'sailor', x: 474, y: 704, runs: -1, at: 700 },
  { design: 'gentleman', x: 346, y: 688, runs: -1, at: 300 },
  { design: 'youngster', x: 604, y: 672, runs: 1, at: 480 },
] as const;
const PIKACHU = { x: 546, y: 650 } as const;
/** Where on the ring he is put: across it from the pinched L, so he comes round the front. */
const PIKACHU_RIDES = 7 / 12;
const GIRL = { x: 572, y: 652 } as const;
/** Joy at her own door, watching her bag go. */
const JOY = { x: 330, y: 588 } as const;

export const HARBOUR_SHEETS: readonly FilmSheet[] = [
  ...BASE_TILESET.sources.map(({ textureKey }) => ({ kind: 'tiles', textureKey }) as const),
  ...TOWNSFOLK.map(({ design }) => ({ kind: 'person', design }) as const),
  { kind: 'person', design: 'little-girl' },
  { kind: 'person', design: 'nurse-joy' },
  { kind: 'follower', species: 'pikachu' },
];

/** Where each of the six goes up from: outside the door of whoever it belongs to. */
const TAKEN_FROM: Readonly<Record<string, { readonly x: number; readonly y: number; readonly at: number; readonly lit?: true }>> = {
  'medicine-bag': { x: 312, y: 588, at: 140, lit: true },
  'bolthole-key': { x: 604, y: 580, at: 420, lit: true },
  'oaks-parcel': { x: 372, y: 652, at: 760 },
  'brocks-crate': { x: 392, y: 676, at: 460, lit: true },
  'poke-ball': { x: 500, y: 690, at: 900 },
  'ships-bell': { x: 424, y: 716, at: 1050 },
};

/** Everything lit in the harbour of an evening, for as long as it is: its lamps, its braziers and its windows. */
const LIGHTS: readonly (readonly [number, number])[] = [
  [424, 646], [488, 646], [408, 550], [504, 550], [408, 338], [504, 338], [408, 446], [504, 446],
  [288, 552], [336, 552], [628, 548], [650, 548], [628, 658], [648, 658], [262, 660], [240, 660], [88, 560], [176, 560],
  [104, 626], [152, 626], [812, 648], [768, 648], [700, 650], [742, 650], [860, 636],
];

const EVENING = '#a98bb4';
const LAMP = ink('#ffb83c');
const NIGHT = ink('#1c1430');
const FLASH = ink('#fff4c4');

const GROUND_ZERO = { x: 456, y: 560 } as const;
/** The mouth of the pit, seen into over the stands. */
const PIT = { x: 460, y: 178 } as const;

interface Eye {
  /** What of the harbour is in the middle of the screen. */
  readonly x: number;
  readonly y: number;
  /** Pixels of the screen to a pixel of the harbour. */
  readonly scale: number;
}

/** How many rows of the harbour's tiles are drawn to a frame of the film before it. */
const ROWS_AT_ONCE = 2;

export const openHarbourShot = (setting: FilmSetting, extra: readonly Riding[]): Shot => shotInSteps(harbourInSteps(setting, extra));

function* harbourInSteps({ width, height, sheet }: FilmSetting, extra: readonly Riding[]): Generator<void, FilmPainter> {
  const { layers } = getBaseMapFor(DEFAULT_RAID_PROGRESS);
  const streets = [layers.ground, layers.overlay, layers.detail, layers.canopy, layers.brim];
  // The evening is on it from the start: painted over the whole screen, it was
  // half of what a frame cost.
  const whole: Picture = { ...blank(PIECE.width * TILE, PIECE.height * TILE, NIGHT), solid: true };
  const half: Picture = { ...blank(whole.width / 2, whole.height / 2, NIGHT), solid: true };
  for (let row = 0; row < PIECE.height; row += ROWS_AT_ONCE) {
    yield;
    const band = drawTiles(sheet, BASE_TILESET.sources, streets, { left: PIECE.left, top: PIECE.top + row, width: PIECE.width, height: ROWS_AT_ONCE });
    wash(band, EVENING);
    lay(whole, band, 0, row * TILE);
    lay(half, furtherOff(band, 2), 0, (row / 2) * TILE);
  }
  yield;
  const evening = (wanted: FilmSheet): Picture => {
    const lit = sheet(wanted);
    const picture = { ...lit, data: lit.data.slice() };
    wash(picture, EVENING);
    return picture;
  };
  const pikachu = evening({ kind: 'follower', species: 'pikachu' });
  // He is on the ring with the rest of it by the time the ship is seen, looking out.
  const held = blank(32, 32);
  standFollower(held, sheet({ kind: 'follower', species: 'pikachu' }), 16, 30, { shadow: false });
  const load = [...ringLoad(sheet, 0.8, 18), ...extra, { picture: held, place: PIKACHU_RIDES, scale: 1 }];
  const girl = evening({ kind: 'person', design: 'little-girl' });
  const joy = evening({ kind: 'person', design: 'nurse-joy' });
  const folk = TOWNSFOLK.map((each) => ({ ...each, sheet: evening({ kind: 'person', design: each.design }) }));
  const upright = height > width;
  const big = Math.round(Math.min(width * 0.2, height * 0.27));
  const bounds = { left: PIECE.left * TILE, top: PIECE.top * TILE, right: PIECE.left * TILE + whole.width, bottom: PIECE.top * TILE + whole.height };

  /** The street things that go up round the six. */
  const small = Array.from({ length: 22 }, (_thing, index) => ({
    picture: STREET_THINGS[index % STREET_THINGS.length],
    x: 456 + (chance(index, 91) - 0.5) * width * 1.05,
    y: 600 + chance(index, 92) * 130,
    at: 200 + chance(index, 93) * 1500,
  }));

  const eyeAt = (ms: number): Eye => {
    // Up a little after PIKACHU, then back and up to take in the town, then down on the bowl.
    const follow = smooth(share(ms, PIKACHU_LIT + 400, RISES[0])) * 22;
    const back = smooth(share(ms, ...RISES));
    const down = smooth(share(ms, DIVES[0], DIVES[1]));
    const scale = lerp(lerp(1, 0.5, back), 1, down);
    const eye = { x: 456, y: lerp(lerp(626 - follow, upright ? 464 : 474, back), upright ? 210 : 172, down), scale };
    const reachX = width / 2 / scale;
    const reachY = height / 2 / scale;
    return { scale, x: clamp(eye.x, bounds.left + reachX, bounds.right - reachX), y: clamp(eye.y, bounds.top + reachY, bounds.bottom - reachY) };
  };

  return (screen, ms) => {
    const eye = eyeAt(ms);
    const { scale } = eye;
    const across = (x: number): number => Math.round((x - eye.x) * scale + width / 2);
    const downTo = (y: number): number => Math.round((y - eye.y) * scale + height / 2);
    layView(screen, whole, half, { left: eye.x - width / 2 / scale - bounds.left, top: eye.y - height / 2 / scale - bounds.top, scale });

    // --- the people in it
    const crowdGone = ms > POURS[0] + 500;
    if (!crowdGone) {
      const stood = { scale };
      const at = (figure: { readonly x: number; readonly y: number }): readonly [number, number] => [across(figure.x), downTo(figure.y)];
      standPerson(screen, joy, ...at(JOY), { ...stood, facing: 'left', step: ms > 500 ? stepping(ms, 90) : 0 });
      folk.forEach(({ sheet: person, x, y, runs, at: seesAt }) => {
        const ran = Math.max(0, ms - seesAt - 420) * 0.085 * runs;
        const looking: Facing = ms < seesAt ? (runs > 0 ? 'left' : 'right') : ran === 0 ? 'up' : runs > 0 ? 'right' : 'left';
        standPerson(screen, person, across(x + ran), downTo(y), { ...stood, facing: looking, step: ran === 0 ? 0 : stepping(ms, 80) });
        if (scale === 1 && ms >= seesAt && ms < seesAt + 520) {
          exclaim(screen, across(x + ran), downTo(y) - 27 - (ms < seesAt + 60 ? -3 : 0));
        }
      });
      // She goes after him, and jumps for him, and jumps for him again.
      const after = clamp((ms - PIKACHU_LIT - 180) / 420);
      const jumping = ms > 1240 && ms < 2300 ? Math.abs(Math.sin((ms - 1240) / 170)) * 11 : 0;
      standPerson(screen, girl, across(lerp(GIRL.x, PIKACHU.x + 3, after)), downTo(GIRL.y + 2), { ...stood, facing: after < 1 ? 'left' : 'up', step: after > 0 && after < 1 ? stepping(ms, 70) : 0, up: jumping });
    }

    shadowOf(screen, across(430 + ms * 0.012), downTo(lerp(700, 618, easeOut(share(ms, 0, 900)))), 128 * scale);

    // --- what is lit in it, until the cloud is over it
    const front = easeIn(share(ms, ...POURS)) * 640 + share(ms, ...POURS) * 160;
    for (const [x, y] of LIGHTS) {
      if (Math.hypot(x - GROUND_ZERO.x, y - GROUND_ZERO.y) > front - 70 || onIsland(x, y)) {
        const [lx, ly] = [across(x), downTo(y)];
        const flicker = 0.8 + chance(Math.floor(ms / 90), x) * 0.2;
        glow(screen, lx, ly, 26 * scale, LAMP, 0.75 * flicker);
        if (scale < 1) {
          bar(screen, lx - 1, ly - 1, 2, 2, FLASH);
        }
      }
    }

    // --- the light, and what goes up in it
    const gone = 1 - share(ms, RISES[0] + 150, RISES[1]);
    const above = { x: across(470), y: -150 * scale };
    THINGS_TAKEN.forEach(({ icon }) => {
      const from = TAKEN_FROM[icon];
      if (from.lit) {
        drawBeam(screen, above.x + (from.x - 470) * 0.45 * scale, above.y, across(from.x), downTo(from.y), 21 * scale, ms, smooth(share(ms, from.at, from.at + 160)) * gone);
      }
    });
    drawBeam(screen, across(PIKACHU.x) + 10, above.y, across(PIKACHU.x), downTo(PIKACHU.y), 30 * scale, ms, smooth(share(ms, PIKACHU_LIT, PIKACHU_LIT + 120)) * gone * 1.35);
    const upTo = (from: number): number => {
      const since = Math.max(0, ms - from);
      return since * 0.03 + (since * since) / 9500;
    };
    small.forEach(({ picture, x, y, at }, index) => {
      if (ms > at) {
        const up = upTo(at);
        layTurned(screen, picture, across(x + Math.sin(ms / 260 + index) * 5), downTo(y - up), scale, Math.round(ms / 110 + index) * 0.4);
      }
    });
    THINGS_TAKEN.forEach(({ icon }, index) => {
      const from = TAKEN_FROM[icon];
      if (ms > from.at + 60) {
        layTurned(screen, sheet({ kind: 'icon', name: icon }), across(from.x + Math.sin(ms / 300 + index) * 3), downTo(from.y - 8 - upTo(from.at + 60)), scale * 1.25, Math.round(Math.sin(ms / 170 + index) * 2) * 0.16);
      }
    });
    if (ms < RISES[1]) {
      const up = upTo(PIKACHU_LIT + 160) * 0.82;
      const kicking = up > 0;
      standFollower(screen, pikachu, across(PIKACHU.x + (kicking ? Math.sin(ms / 130) * 2 : 0)), downTo(PIKACHU.y - up), {
        facing: kicking ? 'down' : ms > 380 ? 'up' : 'right',
        step: kicking ? stepping(ms, 60) : Math.floor(ms / 240) % 2,
        shadow: !kicking,
        scale,
      });
    }

    // --- the ship over the town, letting its cloud go, and down the pit
    const coming = easeOut(share(ms, RISES[0] - 50, RISES[1] + 150));
    const dive = share(ms, ...DIVES);
    const falling = dive * dive * (3 - 2 * dive);
    const over = { x: width / 2, y: Math.round(height * (upright ? 0.27 : 0.34)) };
    const ship = {
      x: lerp(over.x, across(PIT.x), smooth(clamp(dive * 1.5))),
      y: lerp(lerp(-big * 2, over.y, coming), downTo(PIT.y), falling) + (dive === 0 ? Math.sin(ms / 300) * 2 : 0),
      radius: lerp(big, 5, easeIn(dive) * 0.55 + falling * 0.45),
    };
    const lifting = clamp((ms - SWALLOWS[0]) / (SWALLOWS[1] - SWALLOWS[0]));
    const from = { x: ship.x, y: ship.y };
    const seen = { x: (eye.x - width / 2 / scale) * scale, y: (eye.y - height / 2 / scale) * scale };
    if (ms > POURS[0]) {
      const warm = (x: number, y: number): number => clamp(1.1 - Math.hypot(x - from.x, (y - from.y - ship.radius * 0.4) * 1.25) / (ship.radius * 2.3 + 8)) * (1 - lifting);
      pour(screen, {
        ms,
        eye: seen,
        fine: 1 / scale,
        cover: (x, y) => {
          const wx = (x - width / 2) / scale + eye.x;
          const wy = (y - height / 2) / scale + eye.y;
          const out = Math.hypot(wx - GROUND_ZERO.x, (wy - GROUND_ZERO.y) * 1.15);
          return clamp((front - out) / 110) * 0.98 * offIsland(wx, wy);
        },
        colours: DUSK_CLOUD,
        lit: { colours: GOLD_CLOUD, amount: warm },
      });
    }
    if (dive < 1) {
      // It pulls a skirt of the cloud down out of itself while it is pouring.
      if (ms > POURS[0] && dive < 0.4) {
        const k = share(ms, POURS[0], POURS[0] + 300) * (1 - dive * 2.5);
        pour(screen, {
          ms: ms * 3,
          fine: 1.6,
          cover: (x, y) => (y < ship.y ? 0 : clamp(1.25 - Math.abs(x - ship.x) / (ship.radius * 0.8 + (y - ship.y) * 0.55)) * clamp(1.5 - (y - ship.y) / (ship.radius * 1.9)) * k),
          colours: DUSK_CLOUD,
          lit: { colours: GOLD_CLOUD, amount: () => 0.8 },
        });
      }
      if (dive > 0.5) {
        glow(screen, across(PIT.x), downTo(PIT.y), 90 * scale, LAMP, share(dive, 0.5, 1) * 1.2);
      }
      drawShip(screen, ship.x, ship.y, ship.radius, { ms: ms + 9000, lit: 1 + (Math.sin(ms / 120) + 1) * 0.1, riding: ship.radius > 20 ? load : [], evening: 0.5 });
    }
    // The cloud it leaves behind it comes up out of the bowl, and over everything.
    if (ms > SWALLOWS[0] - 40) {
      const reach = easeIn(share(ms, SWALLOWS[0] - 40, SWALLOWS[1])) * Math.hypot(width, height) * 1.25;
      const mouth = { x: across(PIT.x), y: downTo(PIT.y) };
      pour(screen, {
        ms: ms * 2.4,
        cover: (x, y) => clamp((reach - Math.hypot(x - mouth.x, (y - mouth.y) * 1.5)) / 60) * 1.05,
        colours: DUSK_CLOUD,
        lit: { colours: GOLD_CLOUD, amount: (x, y) => clamp(1.1 - Math.hypot(x - mouth.x, (y - mouth.y) * 1.5) / 120) * (1 - share(ms, SWALLOWS[0] + 80, SWALLOWS[1])) },
      });
    }
    if (ms > GIRL_SAYS && ms < RISES[0] - 80) {
      sayInBox(screen, HARBOUR_WORDS[0], ms - GIRL_SAYS);
    }
    letterbox(screen, 1);
    flash(screen, FLASH, Math.max(ms < 200 ? 1 - ms / 200 : 0, ms >= DIVES[1] && ms < DIVES[1] + 200 ? 0.8 * (1 - (ms - DIVES[1]) / 200) : 0));
  };
}

/**
 * Off the piece of town that never clouds over, softly at its edges: 0 on it
 * and 1 well clear. The bowl and its statues as a round, and the avenue down
 * from it.
 */
function offIsland(x: number, y: number): number {
  const [bowl, avenue] = CLOUD_ISLAND.map((rect) => ({ x: (rect.x + rect.width / 2) * TILE, y: (rect.y + rect.height / 2) * TILE, across: (rect.width / 2) * TILE, down: (rect.height / 2) * TILE }));
  const round = (Math.hypot((x - bowl.x) / bowl.across, (y - bowl.y) / bowl.down) - 0.94) * 2.6;
  const outX = Math.max(0, Math.abs(x - avenue.x) - avenue.across * 0.8);
  const outY = Math.max(0, y - avenue.y - avenue.down * 0.6, bowl.y - y);
  return clamp(Math.min(round, Math.hypot(outX, outY) / 60));
}
const onIsland = (x: number, y: number): boolean => offIsland(x, y) === 0;

/** The harbour from where the camera is: at its own size, at half of it, or on the way between the two. */
function layView(screen: Picture, whole: Picture, half: Picture, { left, top, scale }: { readonly left: number; readonly top: number; readonly scale: number }): void {
  if (scale === 1 || scale === 0.5) {
    const from = scale === 1 ? whole : half;
    lay(screen, from, 0, 0, { cut: { x: Math.round(left * scale), y: Math.round(top * scale), width: Math.min(screen.width, from.width), height: Math.min(screen.height, from.height) } });
    return;
  }
  const from = scale > 0.7 ? whole : half;
  const step = (from === whole ? 1 : 0.5) / scale;
  const startX = left * (from === whole ? 1 : 0.5);
  const startY = top * (from === whole ? 1 : 0.5);
  for (let y = 0, at = 0; y < screen.height; y += 1) {
    const row = Math.min(from.height - 1, (startY + y * step) | 0) * from.width;
    for (let x = 0, u = startX; x < screen.width; x += 1, at += 1, u += step) {
      screen.data[at] = from.data[row + (u | 0)];
    }
  }
}
