import { BANK_MISSIONS } from '../base/bankMissions';
import { getBaseMapFor } from '../base/baseMap';
import { BASE_TILESET } from '../base/baseTileset';
import { findWindows, isPane, windowPanes } from '../base/litWindows';
import { errandKeeperSaid } from '../hub/errands';
import { itemIconName } from '../ui/icons';
import type { RaidProgress } from '../save/SaveManager';
import { standFollower, standPerson, stepping, type Facing } from './figures';
import { shotInSteps, type FilmPainter, type FilmSetting, type FilmSheet, type FilmSound, type Shot } from './film';
import { LETTERBOX, letterbox, setLine, stampedWords, stampRound, TITLE_LETTERING } from './letters';
import { PIKACHU_SHEET } from './loot';
import { bar, blank, chance, clamp, easeIn, easeOut, flash, glow, ink, lay, layTurned, lerp, share, smooth, wash, type Picture } from './pixels';
import { drawTiles, TILE } from './tiles';

/**
 * The curtain call, which is the credits: the whole harbour out under a clear
 * sky with every window lit. One walk along KEEPERS' ROW from the player's own
 * house to THE GAME CORNER, past everybody a mission was for, each with the
 * thing that was carried home for them - and once they have had their bow they
 * run along after it, so whoever is stood at the end of the street has the
 * whole town come up behind them.
 */

/** The camera's walk, in tiles, and how long it is. */
const FROM = 35;
const TO = 85.5;
const WALKS = [120, 6120] as const;
/** The town catches up, and gets into its places. */
const GATHERS = [5850, 6650] as const;
const THANKS = 6750;
export const CALL_MS = 8700;
export const CALL_WORDS = ['THANK YOU!'] as const;

/** Where their feet are. */
const STREET = 37 * TILE + 6;
/** The rows of the harbour's tiles in the middle of the picture. */
const MIDDLE_ROW = 34.6;
/** How far either side of the middle somebody has their bow. */
const BOWS = { from: 50, to: -46 } as const;
/** Everybody after their bow goes along at this much of the camera's own pace, so the crowd stretches out behind it. */
const KEEPS_UP = 0.82;

const EVENING = '#a593bd';
const LAMP = ink('#ffb83c');
const PANE = ink('#ffe07a');
const PANE_HOT = ink('#fffbe0');
const NIGHT = ink('#141026');
const WHITE = ink('#fffaf0');
const EDGE = ink('#120c1e');
const BURSTS = [['#58a8f8', '#b8d8f8', '#ffffff'], ['#f878b8', '#f8c8e0', '#ffffff'], ['#78d850', '#c8f0a0', '#ffffff'], ['#f8d030', '#fff2a8', '#ffffff']].map((colours) => colours.map(ink));

/** Everybody a mission was for, in the order their things came home. */
const CAST = BANK_MISSIONS.map(({ errand }) => ({
  sheet: { kind: 'person', design: errand.speaker } as const,
  thing: { kind: 'icon', name: itemIconName(errand.itemId) } as const,
  name: errandKeeperSaid(errand).replace(/^the /i, ''),
}));
const GIRL = { kind: 'person', design: 'little-girl' } as const;

export const CALL_SHEETS: readonly FilmSheet[] = [
  ...BASE_TILESET.sources.map(({ textureKey }) => ({ kind: 'tiles', textureKey }) as const),
  ...CAST.flatMap(({ sheet, thing }) => [sheet, thing]),
  GIRL,
  PIKACHU_SHEET,
];

const BURST_AT = [
  { at: 500, x: 0.2, y: 0.2 },
  { at: 1750, x: 0.8, y: 0.16 },
  { at: 3000, x: 0.3, y: 0.14 },
  { at: 4300, x: 0.72, y: 0.22 },
  { at: 5500, x: 0.16, y: 0.18 },
  { at: 6450, x: 0.85, y: 0.2 },
  { at: 6800, x: 0.13, y: 0.24 },
  { at: 7100, x: 0.5, y: 0.13 },
  { at: 7450, x: 0.9, y: 0.32 },
  { at: 7700, x: 0.08, y: 0.42 },
] as const;

/** PIKACHU's own bow, last of all of them: it was the first thing heard as they took the town (`robbery.ts`), and here it is home. */
const PIKACHU_BOWS = 5160;

export const CALL_SOUNDS: readonly FilmSound[] = [
  { atMs: 60, effect: 'crowdCheer' } as const,
  // The town claps everybody in it, all the way along, and again once the words are up.
  ...[420, 1980, 3540, 5100, THANKS + 970].map((atMs) => ({ atMs, effect: 'applause' }) as const),
  ...BURST_AT.map(({ at }) => ({ atMs: at, effect: 'firework' }) as const),
  { atMs: PIKACHU_BOWS, effect: 'cry', species: 25 } as const,
  { atMs: THANKS, effect: 'everyGymBeaten' } as const,
].sort((a, b) => a.atMs - b.atMs);

export interface CallTold {
  readonly progress: RaidProgress;
  /** The texture the player is drawn from. */
  readonly player: string;
  readonly name: string | null;
  /** The picture of whoever is with them. */
  readonly partner: FilmSheet | null;
}

/** The lamps along THE PROMENADE. */
const LAMPS: ReadonlySet<number> = new Set(BASE_TILESET.props.promenadeLamp.brim?.tiles ?? []);

/** Evenly along, but for getting going and coming to a stop. */
function walked(k: number): number {
  const ramp = 0.07;
  const speed = 1 / (1 - ramp);
  if (k < ramp) {
    return (k * k * speed) / (2 * ramp);
  }
  return k > 1 - ramp ? 1 - ((1 - k) ** 2 * speed) / (2 * ramp) : speed * (k - ramp / 2);
}

export const openCurtainCall = (setting: FilmSetting, told: CallTold): Shot => shotInSteps(callInSteps(setting, told));

function* callInSteps({ width, height, sheet }: FilmSetting, told: CallTold): Generator<void, FilmPainter> {
  const { layers } = getBaseMapFor(told.progress);
  const left = Math.round(FROM * TILE - width / 2);
  const top = Math.round(MIDDLE_ROW * TILE - height / 2);
  const across = Math.round((TO - FROM) * TILE) + width;
  const street: Picture = { ...blank(across, height, NIGHT), solid: true };
  const buildings = blank(across, height);
  const lamps: { readonly x: number; readonly y: number }[] = [];
  const first = Math.floor(left / TILE);
  const rows = { top: Math.floor(top / TILE), height: Math.ceil(height / TILE) + 1 };
  // A few of the street's columns to a frame of the film before it.
  const COLUMNS = 5;
  for (let column = 0; column * TILE < across + TILE; column += COLUMNS) {
    yield;
    const box = { left: first + column, top: rows.top, width: COLUMNS, height: rows.height };
    const [x, y] = [box.left * TILE - left, box.top * TILE - top];
    lay(street, drawTiles(sheet, BASE_TILESET.sources, [layers.ground, layers.overlay, layers.detail, layers.canopy, layers.brim], box), x, y);
    lay(buildings, drawTiles(sheet, BASE_TILESET.sources, [layers.overlay, layers.detail], box), x, y);
    for (let row = 0; row < box.height; row += 1) {
      for (let along = 0; along < COLUMNS; along += 1) {
        if (LAMPS.has(layers.brim.tiles[box.top + row]?.[box.left + along] ?? -1)) {
          lamps.push({ x: x + along * TILE + 8, y: y + row * TILE + 9 });
        }
      }
    }
  }
  yield;
  wash(street, EVENING);
  yield;
  const windows = findWindows(new Uint8Array(buildings.data.buffer), across, height);
  yield;
  for (const window of windows) {
    glow(street, window.x + window.width / 2, window.y + window.height / 2, 26, LAMP, 0.62);
    for (const pane of windowPanes(window)) {
      for (let y = pane.y; y < pane.y + pane.height; y += 1) {
        for (let x = pane.x; x < pane.x + pane.width; x += 1) {
          const glass = buildings.data[y * across + x];
          if (glass !== 0 && isPane(glass & 0xff, (glass >> 8) & 0xff, (glass >> 16) & 0xff)) {
            street.data[y * across + x] = y < pane.y + 2 ? PANE_HOT : PANE;
          }
        }
      }
    }
  }
  yield;
  // A lamp is this side of anybody on the street, so it is laid again over them.
  const posts = lamps.map(({ x, y }) => {
    glow(street, x, y, 30, LAMP, 0.85);
    glow(street, x, y, 7, PANE_HOT, 1);
    const post = { x: x - 8, y: y - 9, picture: blank(TILE, TILE * 2) };
    lay(post.picture, street, 0, 0, { cut: { x: post.x, y: post.y, width: TILE, height: TILE * 2 } });
    for (let row = 0; row < TILE * 2; row += 1) {
      for (let column = 0; column < TILE; column += 1) {
        const [sx, sy] = [post.x + column, post.y + row];
        // Only the lamp of it: not the paving seen either side of the post.
        if (buildings.data[sy * across + sx] === 0 && Math.abs(column - 7.5) > (row < 13 ? 5 : 2)) {
          post.picture.data[row * TILE + column] = 0;
        }
      }
    }
    return post;
  });
  yield;

  const people = CAST.map(({ sheet: who, thing, name }) => ({ sheet: sheet(who), thing: sheet(thing), tag: tagOf(name) }));
  const girl = sheet(GIRL);
  const pikachu = sheet(PIKACHU_SHEET);
  const player = sheet({ kind: 'player', textureKey: told.player });
  const partner = told.partner && sheet(told.partner);
  const yours = tagOf(told.name ?? 'YOU');
  const thanks = stampedWords(CALL_WORDS[0], width < 360 ? 40 : 50, TITLE_LETTERING);

  const walk = (TO - FROM) * TILE;
  const eyeAt = (ms: number): number => walked(share(ms, ...WALKS)) * walk;
  // Everybody has the same while of it to themselves, the girl and her PIKACHU after the last of them.
  const APART = (walk - 78) / (people.length + 0.6);
  const stands = (index: number): number => 40 + index * APART;
  const feet = STREET - top;
  /** Two rows of them round the player, in no order anybody would have picked. */
  const places = Array.from({ length: people.length + 2 }, (_place, index) => {
    const seat = (index * 5) % (people.length + 2);
    return seat < 8 ? { x: (seat - 3.5) * 25, y: -21 } : { x: (seat % 2 === 0 ? 1 : -1) * (42 + Math.floor((seat - 8) / 2) * 24), y: -5 };
  });

  return (screen, ms) => {
    const eye = eyeAt(ms);
    lay(screen, street, 0, 0, { cut: { x: Math.round(eye), y: 0, width, height } });
    // The town's lights go down as the words come up, and leave everybody in it stood in their own.
    flash(screen, NIGHT, 0.5 * smooth(share(ms, THANKS - 120, THANKS + 240)));

    const middle = width / 2;
    const gathered = smooth(share(ms, ...GATHERS));
    const drawn: { readonly y: number; readonly draw: () => void }[] = [];
    const tags: (() => void)[] = [];
    const inTheCrowd = (index: number, laid: (x: number, y: number, seen: { readonly facing: Facing; readonly step: number; readonly up: number; readonly bow: number }) => void): void => {
      const from = stands(Math.min(index, people.length));
      const away = from - eye;
      const bowed = away <= BOWS.to;
      const running = bowed ? BOWS.to + (away - BOWS.to) * (1 - KEEPS_UP) - (index > people.length ? 20 : 0) : away;
      const lane = bowed ? clamp((BOWS.to - away) / 30) * (((index * 7) % 3) * 9 - 11) : 0;
      const place = places[index];
      const x = Math.round(middle + lerp(running, place.x, gathered));
      const y = Math.round(feet + lerp(lane, place.y, gathered));
      if (x < -20 || x > width + 20) {
        return;
      }
      const bow = away <= BOWS.from && !bowed ? share(BOWS.from - away, 0, BOWS.from - BOWS.to) : bowed ? 1 : 0;
      const moving = (bowed && ms < WALKS[1]) || (gathered > 0 && gathered < 1);
      const cheer = ms > THANKS - 60 ? Math.abs(Math.sin((ms - index * 71) / 118)) * 6 : 0;
      const hop = bow > 0 && bow < 1 ? Math.abs(Math.sin(bow * Math.PI * 2)) * 7 : cheer;
      drawn.push({ y, draw: () => laid(x, y, { facing: moving ? (place.x < running && gathered > 0 ? 'left' : 'right') : 'down', step: moving ? stepping(ms + index * 90, 62) : 0, up: hop, bow }) });
    };
    people.forEach(({ sheet: who, thing, tag }, index) =>
      inTheCrowd(index, (x, y, { bow, ...stood }) => {
        standPerson(screen, who, x, y, stood);
        if (bow < 1) {
          const pops = easeOut(clamp(bow * 5));
          lay(screen, thing, x - 8, Math.round(y - 41 - pops * 5 - (stood.up ?? 0) + Math.sin(ms / 200 + index)));
        }
        if (bow > 0 && bow < 1) {
          // Two of them are having one at a time, so every other name is a line lower.
          tags.push(() => lay(screen, tag, Math.round(x - tag.width / 2), y + 3 + (index % 2) * 11));
        }
      }),
    );
    inTheCrowd(people.length, (x, y, { bow, ...stood }) => {
      standPerson(screen, girl, x, y, stood);
      if (bow > 0 && bow < 1) {
        const tag = tagOf('PIKACHU');
        tags.push(() => lay(screen, tag, Math.round(x + 10 - tag.width / 2), y + 3 + (people.length % 2) * 11));
      }
    });
    inTheCrowd(people.length + 1, (x, y, { facing, step, up }) => standFollower(screen, pikachu, x + 20 * (1 - gathered), y, { facing, step, up: up * 0.8 }));

    // And whoever it was all for is stood waiting at the end of it, with their own.
    const you = Math.round(middle + walk - eye);
    if (you < width + 40) {
      const turned = ms > GATHERS[1] - 200;
      const hop = ms > THANKS + 200 ? Math.abs(Math.sin((ms - THANKS) / 118)) * 7 : 0;
      drawn.push({ y: feet + 4, draw: () => standPerson(screen, player, you, feet + 4, { facing: turned ? 'down' : 'left', up: hop }) });
      if (partner) {
        drawn.push({ y: feet + 5, draw: () => standFollower(screen, partner, you + 21, feet + 5, { facing: turned ? 'down' : 'left', step: stepping(ms, 170), up: ms > THANKS ? Math.abs(Math.sin((ms - THANKS + 160) / 118)) * 5 : 0 }) });
      }
      if (ms > GATHERS[0] - 260) {
        tags.push(() => lay(screen, yours, Math.round(you - yours.width / 2), feet + 7));
      }
    }
    drawn.sort((a, b) => a.y - b.y).forEach(({ draw }) => draw());
    for (const { x, y, picture } of posts) {
      if (x - eye > -TILE && x - eye < width && ms < GATHERS[1]) {
        lay(screen, picture, x - Math.round(eye), y);
      }
    }
    tags.forEach((tag) => tag());

    BURST_AT.forEach(({ at, x, y }, index) => burst(screen, x * width, LETTERBOX + y * height, ms - at, index));
    if (ms > THANKS) {
      const lands = share(ms, THANKS, THANKS + 110);
      const [x, y] = [Math.round((width - thanks.width) / 2), LETTERBOX + Math.round((height - LETTERBOX * 2) * 0.13)];
      if (lands < 1) {
        layTurned(screen, thanks, width / 2, y + thanks.height / 2, 2, 0);
      } else {
        lay(screen, thanks, x, y);
      }
    }
    letterbox(screen, 1);
    flash(screen, WHITE, Math.max(1 - share(ms, 0, 260), easeIn(share(ms, CALL_MS - 260, CALL_MS))));
  };
}

const tags = new Map<string, Picture>();
/** A name, as the game's captions are drawn over a street. */
function tagOf(name: string): Picture {
  const known = tags.get(name);
  if (known) {
    return known;
  }
  const line = setLine(name.toUpperCase(), 12);
  const picture = blank(line.width + 4, line.height + 6);
  line.glyphs.forEach((glyph) => stampRound(picture, glyph.ink, 2 + glyph.x, 2 + glyph.y, EDGE, 1, 1));
  line.glyphs.forEach((glyph) => lay(picture, glyph.ink, 2 + glyph.x, 2 + glyph.y, { colour: WHITE }));
  tags.set(name, picture);
  return picture;
}

/** One firework, from the moment it opens; a streak going up to it before that. */
function burst(to: Picture, x: number, y: number, ms: number, salt: number): void {
  const colours = BURSTS[salt % BURSTS.length];
  if (ms < 0 && ms > -320) {
    const k = 1 + ms / 320;
    const up = y + (1 - easeOut(k)) * 120;
    bar(to, x, up, 2, 7, colours[1]);
    bar(to, x, up + 7, 1, 7, colours[0]);
    return;
  }
  if (ms < 0 || ms > 1150) {
    return;
  }
  const k = ms / 1150;
  glow(to, x, y, 74, colours[0], 0.75 * (1 - k) ** 2);
  for (const [ring, reach] of [[0, 46], [1, 30]] as const) {
    const sparks = ring === 0 ? 26 : 16;
    for (let index = 0; index < sparks; index += 1) {
      const turn = (index / sparks) * Math.PI * 2 + ring * 0.2 + salt;
      const out = easeOut(Math.min(1, k * 1.25)) * reach * (0.88 + chance(index, 201 + salt) * 0.24);
      const px = x + Math.cos(turn) * out;
      const py = y + Math.sin(turn) * out + k * k * 26;
      // They go out one by one, and twinkle as they do.
      if (k > 0.55 && chance(index + Math.floor(ms / 70), 203 + salt) < (k - 0.5) * 1.9) {
        continue;
      }
      bar(to, px, py, k < 0.45 ? 2 : 1, k < 0.45 ? 2 : 1, colours[k < 0.18 ? 2 : k < 0.6 ? 1 : 0]);
      if (k < 0.5) {
        bar(to, x + Math.cos(turn) * out * 0.82, y + Math.sin(turn) * out * 0.82 + k * k * 26, 1, 1, colours[0]);
      }
    }
  }
}
