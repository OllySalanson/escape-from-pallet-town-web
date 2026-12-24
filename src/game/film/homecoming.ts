import { BASE_MAP_WIDTH, getBaseMapFor } from '../base/baseMap';
import { BASE_TILESET } from '../base/baseTileset';
import { BAY_SHADOW_BANK, bayWay, onTheBayWay, shadowRuns } from '../base/bayShadow';
import { CLOUD_BANKS, cloudBankIndex, cloudBankIndexAt, cloudBanksLifted } from '../base/harbourCloud';
import { IVYS_SCARECROW_BANK, IVYS_SCARECROW_CUT, IVYS_SCARECROW_FOOT } from '../base/ivysScarecrow';
import { BELT_BANK, BELT_HOOK, beltIsHome } from '../base/championBelt';
import { DAY_CARE_BANK, FEED_SACK_FOOT, FEED_SACK_FRAME, FEED_SACK_STANDS } from '../base/dayCarePen';
import { findWindows, isPane, windowPanes } from '../base/litWindows';
import { bossFilmOwed } from '../base/wantedPosters';
import { DEFAULT_RAID_PROGRESS, type RaidProgress } from '../save/SaveManager';
import { PLANET_TUG_CELL } from '../world/planetTug';
import { DUSK_CLOUD, GOLD_CLOUD, pour } from './cloud';
import { drawStars, duskSky } from './duskSky';
import { COMES_BACK_FROM, shotInSteps, type Film, type FilmPainter, type FilmSetting, type Shot, type Stretch } from './film';
import { standFollower, standPerson, stepping } from './figures';
import { BELT_GOES_IN, BELT_HOME_SHEETS, BELT_LOOKS_AT, BELT_SHEET, beltHome } from './beltHome';
import { goIn } from './goIn';
import { letterbox } from './letters';
import { PIKACHU_SHEET, pikachuRiding, RING_SHEETS, ringLoad } from './loot';
import { bar, blank, chance, clamp, DITHER, easeIn, easeOut, flash, glow, ink, lay, layTurned, lerp, share, shake, smooth, wash, type Picture } from './pixels';
import { chunkOf, drawShip, holdsWith, RING_CHUNKS, ringChunk, sparkle, type Riding } from './planetShip';
import { FEED_SACK_SHEET, SACK_GOES_IN, SACK_HOME_SHEETS, SACK_LOOKS_AT, sackHome } from './sackHome';
import { JACKPOT_GOES_IN, JACKPOT_LOOKS_AT, jackpot } from './jackpot';
import { drawTiles, TILE } from './tiles';
import { PINCHED_AT, pinchedLetter } from './titleShot';

/**
 * A piece of the town comes home, as often as one does. The cloud tears up off
 * it and past the camera, back to the ship that let it go, and hits the ring so
 * hard that a chunk snaps off; and what falls out of the chunk is the town's
 * own light, which comes down on the place and lights it, a window at a time.
 *
 * It is the whole of why anybody raids, in four seconds and no words: what you
 * carried home, the town has back, and TEAM PLANET has the less.
 *
 * Whole, it is seen the first time only (`cutOf`): the same shot of the ship
 * came round four times in a player's first five minutes, a wow the first time
 * and a wait by the fourth (the judge of the first ten minutes, 22 Dec 2026).
 */

/** The moments of it. */
const TEARS = 160;
const IN_THE_CLOUD = [520, 1020] as const;
const OVER_IT = [980, 1400] as const;
const SNAPS = 1860;
/** The picture stands still for the blow. */
const STRUCK_MS = 90;
const FALLS_AFTER = [2300, 2720] as const;
const LANDS_FROM = 2760;
const LANDS_FOR = 760;

export const HOMECOMING_MS = 4400;
/**
 * What is shown of the way to the blow the next time, and every time after it: a
 * blink of the cloud closing over, which the ship is got ready behind, and then
 * the same cloud on its way up at the ring.
 */
const AGAIN_FROM = 820;
const AGAIN_THE_BLOW = 1700;

export interface HomecomingTold {
  /** The place waking, by its order (`CLOUD_BANKS`). */
  readonly bank: number;
  /** The save, whose own town it is, with everything they have built in it. */
  readonly progress: RaidProgress;
  /** The texture the game is drawing the player from: they are in the CHAMPION BELT's. */
  readonly player: string;
}

/** PIKACHU, let go with the last of it: over which column of THE PROMENADE he comes into the picture, and when. */
const PIKACHU_FALLS = { x: 107, from: 3060 } as const;

/**
 * TEAM PLANET, still on the end of the ANGLER's line (`world/planetFishing.ts`): the
 * big one tows them in past the boats of THE COVE, round its rock and off, as the light
 * comes down on the water. It takes no time of its own.
 */
const TOWED = { from: 3040, already: 90, speed: 0.3, laps: 0 } as const;
/** From its nose: where the line comes out of it, MEOWTH on the rod, PLUTO on MEOWTH and VENUS on PLUTO. */
const ON_THE_LINE = { float: 20, cat: 58, him: 70, her: 82 } as const;
const MEOWTH_SHEET = { kind: 'follower', species: 'meowth' } as const;
const PLUTO_SHEET = { kind: 'person', design: 'planet-grunt' } as const;
const VENUS_SHEET = { kind: 'person', design: 'planet-grunt-woman' } as const;
const SCARECROWS_SHEET = { kind: 'scarecrows' } as const;
const DEEP_WATER = '#4a5890';
const FOAM = ink('#e8f0ff');
const FISHING_LINE = ink('#d8d0e0');

const SLATE = '#5a5a86';
const EVENING = '#c3a4bc';
const LAMP = ink('#ffb83c');
const PANE = ink('#ffe07a');
const PANE_HOT = ink('#fffbe0');
const WHITE = ink('#fffaf0');
/** What it ends in: the town's own lamplight, and never a white flash after the evening it has just shown. */
const LAMPLIGHT = ink(`#${COMES_BACK_FROM.evening.map((part) => part.toString(16).padStart(2, '0')).join('')}`);
const LAMPLIGHT_MS = 300;
const NIGHT = ink('#141026');
const DEEP = ink('#1d1838');
const GOLD = ['#7c5410', '#c89020', '#f8d030', '#fff4a8'].map(ink);
/** How far above the place the camera comes in from as the light falls. */
const COMES_DOWN = 44;
/** How fast colour runs out from where a light lands, in pixels a millisecond. */
const RUNS = 0.34;
/** How long the bright edge of it takes to go by a pixel, at its longest. */
const EDGE_MS = 60;

/** The heads of its street lamps, and FOSSIL AVENUE's bowls of fire. */
const LAMPS: ReadonlySet<number> = new Set([...(BASE_TILESET.props.promenadeLamp.brim?.tiles ?? []), ...(BASE_TILESET.props.fireBowl.brim?.tiles ?? [])]);

interface Landing {
  readonly x: number;
  readonly y: number;
  readonly at: number;
  /** Whether it is a window or a lamp, which stays lit. */
  readonly stays: boolean;
}

/**
 * How much of it this save is shown. All of it the first time anything comes
 * home; after that it cuts to the cloud hitting the ring, and what is new, the
 * place with its lights coming on, is whole. With the film of whoever sent them
 * next, the ship is left out altogether, or his window shows the broken ring to
 * somebody who has just been shown it.
 */
function cutOf({ progress }: HomecomingTold): readonly Stretch[] {
  if (bossFilmOwed(progress) !== null) {
    return [[0, IN_THE_CLOUD[1]], [FALLS_AFTER[1], HOMECOMING_MS]];
  }
  return cloudBanksLifted(progress) === 0 ? [[0, HOMECOMING_MS]] : [[AGAIN_FROM, IN_THE_CLOUD[1]], [AGAIN_THE_BLOW, HOMECOMING_MS]];
}

const NOBODYS_YET: HomecomingTold = { bank: 0, progress: DEFAULT_RAID_PROGRESS, player: 'player' };

export const HOMECOMING: Film<HomecomingTold> = {
  id: 'homecoming',
  lengthMs: HOMECOMING_MS,
  cut: (told) => cutOf(told ?? NOBODYS_YET),
  // The harbour's own tune, and one more in it as they come down (`audio/music/tunes/home.ts`).
  music: (told) => [{ atMs: LANDS_FROM, theme: 'home', state: { home: (told?.bank ?? 0) + 1 } }],
  needs: [...BASE_TILESET.sources.map(({ textureKey }) => ({ kind: 'tiles', textureKey }) as const), ...RING_SHEETS, PIKACHU_SHEET, MEOWTH_SHEET, PLUTO_SHEET, VENUS_SHEET, SCARECROWS_SHEET, ...SACK_HOME_SHEETS, ...BELT_HOME_SHEETS],
  sounds: [
    { atMs: TEARS, effect: 'cloudBreath' },
    { atMs: IN_THE_CLOUD[1] - 20, effect: 'diveWind' },
    { atMs: SNAPS, effect: 'ringSnap' },
    { atMs: FALLS_AFTER[0], effect: 'diveRush' },
    { atMs: LANDS_FROM + 40, effect: 'lightsHome' },
  ],
  words: [],
  endsIn: 'evening',
  still: { atMs: 4100, holdMs: 1500 },
  open: (setting, told) => openHomecoming(setting, told ?? NOBODYS_YET),
};

function openHomecoming(setting: FilmSetting, told: HomecomingTold): FilmPainter {
  // All the first frame wants is the place under its cloud. The rest is got
  // ready behind it, a little to a frame, while there is only cloud to see.
  const place = placeOf(setting, told);
  const ship = shotInSteps(shipInSteps(setting, told.bank));
  return (screen, ms) => {
    if (ms < IN_THE_CLOUD[1]) {
      ship.prepare();
      place.lights.prepare();
      place.asItWas(screen, ms);
    } else if (ms < FALLS_AFTER[1]) {
      place.lights.prepare();
      ship.paint(screen, ms);
    } else {
      place.lights.paint(screen, ms);
    }
    letterbox(screen, 1);
    flash(screen, LAMPLIGHT, easeIn(share(ms, HOMECOMING_MS - LAMPLIGHT_MS, HOMECOMING_MS)) * 0.95);
  };
}

/** The ship over the clouds, near enough to see its ring break. */
function* shipInSteps({ width, height, sheet }: FilmSetting, bank: number): Generator<void, FilmPainter> {
  const upright = height > width;
  const radius = Math.round(upright ? width * 0.42 : Math.min(height * 0.44, width * 0.3));
  const chunk = chunkOf(bank);
  const held = holdsWith(bank);
  const left = holdsWith(bank + 1);
  const load: readonly Riding[] = [...ringLoad(sheet, radius / 62, 26), { picture: pinchedLetter(), place: PINCHED_AT, scale: radius / 66 }, pikachuRiding(sheet, radius / 62)];
  // Whatever chunk it is, it is coming round the front of the ship as it is hit.
  const TURN_MS = 15_000;
  const offset = ((((0.2 - chunk / RING_CHUNKS) % 1) + 1) % 1) * TURN_MS + TURN_MS - SNAPS;
  yield;
  const piece = ringChunk(chunk, radius, SNAPS + offset, load);
  const middle = { x: Math.round(width * (upright ? 0.5 : 0.46)), y: Math.round(height * (upright ? 0.36 : 0.4)) };
  const hit = { x: middle.x + piece.x, y: middle.y + piece.y };
  yield;
  const sky = duskSky(width, height);

  const overTheClouds: FilmPainter = (screen, ms) => {
    // The blow holds everything but its own light for a moment, and then the ship reels.
    const struck = clamp(ms, 0, SNAPS) + Math.max(0, ms - SNAPS - STRUCK_MS);
    const reel = shake(ms, SNAPS + STRUCK_MS, SNAPS + STRUCK_MS + 460, 7);
    const since = Math.max(0, struck - SNAPS);
    const rises = Math.round(lerp(-height * 0.5, 0, easeOut(share(ms, ...OVER_IT))));
    const down = Math.round(easeIn(share(ms, FALLS_AFTER[0] - 120, FALLS_AFTER[1])) * height * 1.1);
    lay(screen, sky, 0, 0);
    drawStars(screen, ms, height * 0.5);
    const y = middle.y - rises * 0.4 - down + Math.round(Math.sin(struck / 500) * 2);
    const knocked = Math.round(Math.sin(clamp(since / 420) * Math.PI) * radius * 0.09);
    const lit = since === 0 ? 1 : since < 420 ? (chance(Math.floor(since / 55), 71) > 0.5 ? 0.9 : 0.12) : 0.85;
    // With the last of its ring gone it still hangs there: there is one thing more they mean to do about it (`ending.ts`).
    drawShip(screen, middle.x + reel.x + knocked * 0.6, y - knocked + reel.y, radius, { ms: struck + offset, lit, riding: load, evening: 0.9, holds: ms < SNAPS ? held : left });

    // --- the place's cloud, up from under the picture and into the ring
    const coming = easeIn(share(ms, OVER_IT[0], SNAPS));
    const spent = share(ms, SNAPS + STRUCK_MS, SNAPS + 520);
    const head = { x: lerp(width * 0.5, hit.x, smooth(coming)), y: lerp(height * 1.35, hit.y, coming) };
    if (spent < 1) {
      pour(screen, {
        ms: ms * 2.2,
        eye: { x: 0, y: coming * 420 + since * 0.5 },
        fine: 1.25,
        cover: (cx, cy) => {
          const along = (cy - head.y) / (height * 1.35 - head.y + 1);
          const middleOfIt = lerp(head.x, width * 0.5, clamp(along)) + Math.sin(cy / 34 + ms / 90) * 7;
          const wide = lerp(15, 58, clamp(along)) * (1 + since / 240);
          const burst = ms >= SNAPS ? clamp(1.2 - Math.hypot(cx - hit.x, cy - hit.y) / (18 + since * 0.24)) : 0;
          return Math.max(cy < head.y - 14 ? 0 : clamp(1.35 - Math.abs(cx - middleOfIt) / wide), burst) * (1 - spent) * 1.05;
        },
        colours: DUSK_CLOUD,
        lit: { colours: GOLD_CLOUD, amount: (cx, cy) => clamp(1.25 - Math.hypot(cx - hit.x, cy - hit.y) / 74) * (0.25 + coming * 0.6) },
      });
    }

    // --- the chunk, and the light that was in it
    if (ms >= SNAPS) {
      const drop = since * 0.03 + (since * since) / 5200;
      layTurned(screen, piece.picture, hit.x + reel.x + since * 0.022, hit.y + drop - down * 0.25 + reel.y, 1, Math.round((since / 900) * 14) * 0.07);
      for (let index = 0; index < 90; index += 1) {
        const turn = chance(index, 81) * Math.PI * 2;
        const speed = 0.05 + chance(index, 82) * 0.2;
        const px = hit.x + Math.cos(turn) * speed * since + since * 0.01;
        const py = hit.y + Math.sin(turn) * speed * since * 0.8 + (since * since) / 5600 - down * 0.2;
        const size = chance(index, 83) > 0.72 ? 3 : 2;
        bar(screen, Math.round(px), Math.round(py), size, size === 3 && index % 2 ? 2 : size, GOLD[1 + Math.floor(chance(index + Math.floor(since / 70), 84) * 3)]);
      }
      glow(screen, hit.x, hit.y + drop - down * 0.25, 60, LAMP, 1.4 * (1 - share(ms, SNAPS + 200, SNAPS + 760)));
      if (since < 300) {
        // Two cracks of light out from the blow, one across the other.
        const reach = 14 + since * 0.5;
        for (let arm = 0; arm < 8; arm += 1) {
          const turn = (arm / 8) * Math.PI * 2 + 0.3;
          const from = since * 0.34;
          for (let step = from; step < reach * (arm % 2 ? 1 : 1.7); step += 1) {
            bar(screen, Math.round(hit.x + Math.cos(turn) * step), Math.round(hit.y + Math.sin(turn) * step), 2, 2, WHITE);
          }
        }
      }
    }
    // The tops of the clouds the ship stands over, going by as the camera comes up and then drops.
    pour(screen, {
      ms: ms * 1.3,
      eye: { x: 0, y: down * 1.4 - rises },
      cover: (_cx, cy) => clamp((cy - (height * 0.84 - rises * 1.7 - down * 1.5)) / 46) * 1.02,
      colours: DUSK_CLOUD,
      lit: { colours: GOLD_CLOUD, amount: (cx, cy) => clamp(1 - Math.hypot(cx - hit.x, (cy - height * 0.86 + down) * 1.6) / 130) * (ms > SNAPS ? 0.9 : 0.35) },
    });
    flash(screen, WHITE, ms >= SNAPS && ms < SNAPS + STRUCK_MS ? 0.82 : 0.7 * (1 - share(ms, SNAPS + STRUCK_MS, SNAPS + STRUCK_MS + 180)) * (ms >= SNAPS ? 1 : 0));
  };

  yield;
  // Its first frame costs a phone several of the ones after it.
  overTheClouds(blank(width, height), IN_THE_CLOUD[1]);
  return overTheClouds;
}

/** The place itself, off the harbour's own tiles: under its cloud, and then with its lights on. */
function placeOf({ width, height, sheet }: FilmSetting, { bank, progress, player }: HomecomingTold): { readonly asItWas: FilmPainter; readonly lights: Shot } {
  const { layers } = getBaseMapFor(progress);
  const rows = layers.ground.tiles.length;
  const tall = height + COMES_DOWN;
  const heart = heartOf(bank, width, height);
  const left = Math.round(clamp(heart.x - width / 2, 0, BASE_MAP_WIDTH * TILE - width));
  const top = Math.round(clamp(heart.y - height / 2 - COMES_DOWN, 0, rows * TILE - tall));
  const from = { left: Math.floor(left / TILE), top: Math.floor(top / TILE), width: Math.ceil(width / TILE) + 1, height: Math.ceil(tall / TILE) + 1 };
  const cut = { x: left - from.left * TILE, y: top - from.top * TILE, width, height: tall };
  /** Whether the ground under a pixel of the picture is still shut with this many home. */
  const shut = (x: number, y: number, home: number): boolean => {
    const at = cloudBankIndexAt({ x: Math.floor((x + left) / TILE), y: Math.floor((y + top) / TILE) });
    return at !== null && at >= home;
  };
  const drawnOf = (names: readonly ('ground' | 'overlay' | 'detail' | 'canopy' | 'brim')[]): Picture => {
    const picture = blank(width, tall);
    lay(picture, drawTiles(sheet, BASE_TILESET.sources, names.map((name) => layers[name]), from), 0, 0, { cut });
    return picture;
  };
  const dark: Picture = { ...blank(width, tall, NIGHT), solid: true };
  lay(dark, drawnOf(['ground', 'overlay', 'detail', 'canopy', 'brim']), 0, 0);
  if (bank >= cloudBankIndex(IVYS_SCARECROW_BANK)) {
    // What her garden came home with, which was not there when it went.
    const { width: wide, height: high } = IVYS_SCARECROW_CUT;
    lay(dark, sheet(SCARECROWS_SHEET), IVYS_SCARECROW_FOOT.x - wide / 2 - left, IVYS_SCARECROW_FOOT.y - high - top, { cut: IVYS_SCARECROW_CUT });
  }
  if (bank > cloudBankIndex(DAY_CARE_BANK)) {
    // And the DAY-CARE's pen, which is seen filled in its own film.
    const cut = { x: FEED_SACK_FRAME * PLANET_TUG_CELL, y: 0, width: PLANET_TUG_CELL, height: PLANET_TUG_CELL };
    lay(dark, sheet(FEED_SACK_SHEET), FEED_SACK_FOOT.x - FEED_SACK_STANDS.x - left, FEED_SACK_FOOT.y - FEED_SACK_STANDS.y - top, { cut });
  }
  if (bank !== cloudBankIndex(BELT_BANK) && beltIsHome(progress)) {
    lay(dark, sheet(BELT_SHEET), BELT_HOOK.x - 8 - left, BELT_HOOK.y - 8 - top);
  }
  const lit: Picture = { ...dark, data: dark.data.slice() };
  wash(dark, SLATE);

  /** How shut a place on the picture is with this many home, softly from tile to tile. */
  const coverOf = (home: number): ((x: number, y: number) => number) => {
    const across = from.width + 5;
    const down = from.height + 5;
    const tiles = Array.from({ length: across * down }, (_cell, at) => (shut(((at % across) - 2) * TILE - cut.x + 8, (Math.floor(at / across) - 2) * TILE - cut.y + 8, home) ? 1 : 0));
    // Nothing about it says tiles: each is shared with the ones beside it, and the whole edge wanders.
    const cells = Float32Array.from(tiles, (cell, at) => cell * 0.4 + 0.15 * [at - 1, at + 1, at - across, at + across].reduce((sum, beside) => sum + (tiles[beside] ?? cell), 0));
    return (x, y) => {
      const [wx, wy] = [x + left, y + top];
      const u = clamp((x + cut.x - 8 + Math.sin(wy / 17) * 9 + Math.sin(wy / 7.3 + wx / 31) * 5) / TILE + 2, 0, across - 1.001);
      const v = clamp((y + cut.y - 8 + Math.sin(wx / 21 + 1) * 8 + Math.sin(wx / 8.1 + wy / 27) * 5) / TILE + 2, 0, down - 1.001);
      const at = Math.floor(v) * across + Math.floor(u);
      return lerp(lerp(cells[at], cells[at + 1], u % 1), lerp(cells[at + across], cells[at + across + 1], u % 1), v % 1);
    };
  };
  const before = coverOf(bank);
  const after = coverOf(bank + 1);
  const middle = { x: heart.x - left, y: heart.y - top - COMES_DOWN };

  const asItWas: FilmPainter = (screen, ms) => {
    const gust = shake(ms, TEARS, TEARS + 700, 3);
    const eyeY = COMES_DOWN - Math.round(easeIn(share(ms, TEARS + 120, IN_THE_CLOUD[1])) * COMES_DOWN);
    // Under itself, so the gust shows more of the place at its edges and not nothing.
    lay(screen, dark, 0, -eyeY);
    lay(screen, dark, gust.x, -eyeY + gust.y);
    // It tears from the middle, and what has torn is that much nearer.
    const torn = smooth(share(ms, TEARS, 840)) * Math.hypot(width, height) * 0.62;
    const lifting = easeIn(share(ms, TEARS, IN_THE_CLOUD[1]));
    pour(screen, {
      ms,
      eye: { x: left, y: top + eyeY },
      cover: (x, y) => {
        const out = Math.hypot(x - middle.x, (y - middle.y) * 1.2);
        const hole = clamp((torn - out) / 34);
        const rim = clamp(1 - Math.abs(out - torn) / 40) * (torn > 0 ? 0.35 : 0);
        return Math.max(after(x, y + eyeY), before(x, y + eyeY) * (1 - hole) + rim * before(x, y + eyeY));
      },
      colours: DUSK_CLOUD,
      lit: { colours: GOLD_CLOUD, amount: (x, y) => clamp(1 - Math.abs(Math.hypot(x - middle.x, (y - middle.y) * 1.2) - torn) / 30) * clamp(torn / 30) * 0.75 },
    });
    // Up past the camera it comes, bigger and faster, until there is nothing but cloud.
    const past = share(ms, ...IN_THE_CLOUD);
    if (past > 0) {
      const shuts = easeIn(past) * 1.5;
      pour(screen, {
        ms: ms * 2,
        eye: { x: left, y: -lifting * 1500 },
        fine: lerp(1, 0.42, lifting),
        cover: (x, y) => {
          const out = Math.hypot(x - width / 2, y - height / 2) / Math.hypot(width / 2, height / 2);
          return clamp(shuts - (1 - out) * 0.75 + (y / height) * 0.12) * 1.1;
        },
        colours: DUSK_CLOUD,
        lit: { colours: GOLD_CLOUD, amount: (_x, y) => share(past, 0.5, 1) * clamp(1 - y / height) * 0.8 },
      });
    }
  };

  function* lightsInSteps(): Generator<void, FilmPainter> {
  const buildings = drawnOf(['overlay', 'detail']);
  yield;
  const windows = findWindows(new Uint8Array(buildings.data.buffer), width, tall).filter(({ x, y }) => !shut(x, y, bank + 1));
  yield;
  wash(lit, EVENING);

  // --- where the light comes down: on the windows, and here and there about the place
  const lamps: { readonly x: number; readonly y: number }[] = [];
  for (let row = 0; row < from.height; row += 1) {
    for (let column = 0; column < from.width; column += 1) {
      const [x, y] = [column * TILE - cut.x + 8, row * TILE - cut.y + 9];
      if (LAMPS.has(layers.brim.tiles[from.top + row]?.[from.left + column] ?? -1) && !shut(x, y, bank + 1)) {
        lamps.push({ x, y });
      }
    }
  }
  const homes = [...windows.map(({ x, y, width: across, height: down }) => ({ x: x + across / 2, y: y + down / 2 })), ...lamps];
  const landings: Landing[] = homes.map((home, index) => ({ ...home, at: chance(index, 91), stays: true }));
  for (let index = 0; index < 60 && landings.length < homes.length + 9; index += 1) {
    const x = Math.round(width * (0.1 + chance(index, 92) * 0.8));
    const y = Math.round(COMES_DOWN + height * (0.16 + chance(index, 93) * 0.68));
    if (shut(x, y, bank) && !shut(x, y, bank + 1)) {
      landings.push({ x, y, at: chance(index, 94), stays: false });
    }
  }
  const lands = landings.sort((a, b) => a.at - b.at).map((landing, index) => ({ ...landing, at: (index / Math.max(1, landings.length - 1)) * LANDS_FOR }));

  yield;
  const towed = bank === cloudBankIndex(BAY_SHADOW_BANK) ? towedIn(sheet) : null;
  const won = bank === cloudBankIndex(BELT_BANK) ? beltHome(sheet, player, { dark: SLATE, evening: EVENING }) : null;
  const paid = bank === cloudBankIndex('game-corner') ? jackpot(sheet, { dark: SLATE, evening: EVENING }) : null;
  const fed = bank === cloudBankIndex(DAY_CARE_BANK) ? sackHome(sheet, { dark: SLATE, evening: EVENING }) : null;
  for (const { x, y } of lamps) {
    glow(lit, x, y, 26, LAMP, 0.8);
    glow(lit, x, y, 7, PANE_HOT, 1);
  }
  for (const window of windows) {
    glow(lit, window.x + window.width / 2, window.y + window.height / 2, 24, LAMP, 0.62);
    for (const pane of windowPanes(window)) {
      for (let y = pane.y; y < pane.y + pane.height; y += 1) {
        for (let x = pane.x; x < pane.x + pane.width; x += 1) {
          const glass = buildings.data[y * width + x];
          if (glass !== 0 && isPane(glass & 0xff, (glass >> 8) & 0xff, (glass >> 16) & 0xff)) {
            lit.data[y * width + x] = y < pane.y + 2 ? PANE_HOT : PANE;
          }
        }
      }
    }
  }

  // When each pixel of the place has its colour back: as the nearest light's ring
  // reaches it. Two pixels to a side is as fine as it need be, and a quarter of the work.
  const across = Math.ceil(width / 2);
  const wakes = new Float32Array(across * Math.ceil(tall / 2)).fill(Infinity);
  for (const [index, { x, y, at }] of lands.entries()) {
    if (index % 4 === 0) {
      yield;
    }
    for (let py = 0, cell = 0; py < tall; py += 2) {
      const dy = (py - y) * 1.2;
      for (let px = 0; px < width; px += 2, cell += 1) {
        const when = at + Math.sqrt((px - x) * (px - x) + dy * dy) / RUNS;
        if (when < wakes[cell]) {
          wakes[cell] = when;
        }
      }
    }
  }

  // Most of the picture is all dark or all lit at any moment. For each stretch
  // of eight pixels, when its first has its colour back and when its last has.
  const stretches = Math.ceil(across / 4);
  const first = new Float32Array(stretches * Math.ceil(tall / 2)).fill(Infinity);
  const last = new Float32Array(first.length);
  wakes.forEach((when, cell) => {
    const stretch = Math.floor(cell / across) * stretches + ((cell % across) >> 2);
    first[stretch] = Math.min(first[stretch], when);
    last[stretch] = Math.max(last[stretch], when);
  });

  return (screen, ms) => {
    const now = ms - LANDS_FROM;
    const eyeY = Math.round(easeOut(share(ms, FALLS_AFTER[1], FALLS_AFTER[1] + 760)) * COMES_DOWN);
    // Dark, and lit where the light has got to, with a bright edge as it goes.
    for (let y = 0, at = 0; y < height; y += 1) {
      let source = (y + eyeY) * width;
      const halfway = ((y + eyeY) >> 1) * across;
      const grains = (y & 7) << 3;
      for (let start = 0, stretch = ((y + eyeY) >> 1) * stretches; start < width; start += 8, stretch += 1) {
        const end = Math.min(width, start + 8);
        const whole = now < first[stretch] ? dark.data : now >= last[stretch] + EDGE_MS ? lit.data : null;
        if (whole) {
          for (let x = start; x < end; x += 1, at += 1, source += 1) {
            screen.data[at] = whole[source];
          }
          continue;
        }
        for (let x = start; x < end; x += 1, at += 1, source += 1) {
          const woken = wakes[halfway + (x >> 1)];
          const since = now - woken - DITHER[grains | (x & 7)] * 34;
          screen.data[at] = since < 0 ? dark.data[source] : since < 26 && woken < LANDS_FOR + 200 ? GOLD[since < 12 ? 3 : 2] : lit.data[source];
        }
      }
    }
    towed?.(screen, ms, left, top + eyeY);
    const isLit = (x: number, y: number): boolean => now >= (wakes[((y - top) >> 1) * across + ((x - left) >> 1)] ?? Infinity);
    fed?.(screen, ms, left, top + eyeY, isLit);
    paid?.(screen, ms, left, top + eyeY, isLit);
    won?.(screen, ms, left, top + eyeY, isLit);
    pour(screen, { ms, eye: { x: left, y: top + eyeY }, cover: (x, y) => after(x, y + eyeY), colours: DUSK_CLOUD });
    for (const [index, { x, y, at, stays }] of lands.entries()) {
      const since = now - at;
      const falls = 300 + chance(index, 96) * 120;
      if (since < 0 && since > -falls) {
        // A drop of gold with its own tail, straight down onto where it is wanted.
        const gone = -since / falls;
        const dropY = y - eyeY - gone * height * 0.95;
        const dropX = x + gone * 16;
        for (let tail = 0; tail < 9; tail += 1) {
          bar(screen, Math.round(dropX + tail * 0.35), Math.round(dropY - tail * 3), tail < 3 ? 2 : 1, 3, GOLD[Math.max(0, 3 - Math.floor(tail / 2.5))]);
        }
        glow(screen, dropX, dropY, 12, LAMP, 0.8);
      } else if (since >= 0 && since < 420) {
        glow(screen, x, y - eyeY, 30, LAMP, (stays ? 1.5 : 1) * (1 - since / 420));
        sparkle(screen, x, y - eyeY - 2, since);
      }
    }
    if (bank === RING_CHUNKS - 1) {
      letGo(screen, sheet, PIKACHU_FALLS.x * TILE + 8 - left, share(ms, PIKACHU_FALLS.from, HOMECOMING_MS));
    }
    // The last of it, still coming down like embers over a place that is awake.
    for (let index = 0; index < 26; index += 1) {
      const born = chance(index, 97) * 900;
      const age = now - born;
      if (age > 0) {
        const px = Math.round(chance(index, 98) * width + Math.sin(ms / 260 + index) * 4);
        const py = Math.round(chance(index, 99) * height * 0.8 + age * 0.03);
        if (chance(index + Math.floor(ms / 90), 95) > 0.4) {
          bar(screen, px, py, 1, index % 3 === 0 ? 2 : 1, GOLD[2 + (index % 2)]);
        }
      }
    }
    if (fed) {
      goIn(screen, ms, left, top + eyeY, SACK_GOES_IN, SACK_LOOKS_AT);
    }
    if (won) {
      goIn(screen, ms, left, top + eyeY, BELT_GOES_IN, BELT_LOOKS_AT);
    }
    if (paid) {
      goIn(screen, ms, left, top + eyeY, JACKPOT_GOES_IN, JACKPOT_LOOKS_AT);
    }
    flash(screen, DEEP, 0.85 * (1 - share(ms, FALLS_AFTER[1], FALLS_AFTER[1] + 120)));
  };
  }
  return { asItWas, lights: shotInSteps(lightsInSteps()) };
}

/**
 * The middle of a place, as the camera wants it: of its ground near enough to
 * what there is to look at to be in the same picture.
 */
function heartOf(bank: number, width: number, height: number): { readonly x: number; readonly y: number } {
  const { look, areas, stands } = CLOUD_BANKS[bank];
  const at = { x: look.x * TILE + TILE / 2, y: look.y * TILE };
  let [x, y, tiles] = [0, 0, 0];
  for (const area of areas) {
    for (let row = area.y; row < area.y + area.height; row += 1) {
      for (let column = area.x; column < area.x + area.width; column += 1) {
        const [tileX, tileY] = [column * TILE + TILE / 2, row * TILE + TILE / 2];
        if (Math.abs(tileX - at.x) < width * 0.4 && Math.abs(tileY - at.y) < height * 0.4) {
          x += tileX;
          y += tileY;
          tiles += 1;
        }
      }
    }
  }
  const heart = { x: lerp(at.x, x / tiles, 0.6), y: lerp(at.y, y / tiles, 0.8) };
  // On a phone the middle of THE GREEN leaves out its east end, which has the derby's board and what IVY has been left.
  return bank === cloudBankIndex(IVYS_SCARECROW_BANK) ? { ...heart, x: Math.max(heart.x, (stands.x + stands.width) * TILE - width / 2) } : heart;
}

/** The three of them being towed round the bay, looking back the way they came: drawn with `left`, `top` of the harbour at the picture's corner. */
function towedIn(sheet: FilmSetting['sheet']): (to: Picture, ms: number, left: number, top: number) => void {
  // In the same evening as the place is.
  const evening = (from: Picture): Picture => {
    const picture = { ...from, data: from.data.slice() };
    wash(picture, EVENING);
    return picture;
  };
  const [cat, him, her] = [evening(sheet(MEOWTH_SHEET)), evening(sheet(PLUTO_SHEET)), evening(sheet(VENUS_SHEET))];
  const deep = ink(DEEP_WATER);
  const under = (to: Picture, x: number, y: number, width: number): void => {
    const [first, last] = [Math.max(0, x), Math.min(to.width, x + width)];
    if (y < 0 || y >= to.height) {
      return;
    }
    for (let at = y * to.width + first; at < y * to.width + last; at += 1) {
      const pixel = to.data[at];
      const through = (shift: number): number => Math.round((((pixel >> shift) & 0xff) * ((deep >> shift) & 0xff)) / 255) << shift;
      to.data[at] = ((pixel & 0xff000000) | through(16) | through(8) | through(0)) >>> 0;
    }
  };
  return (to, ms, left, top) => {
    const nose = TOWED.already + (ms - TOWED.from) * TOWED.speed;
    if (ms < TOWED.from || nose - ON_THE_LINE.her > bayWay(TOWED.laps)) {
      return;
    }
    const back = (by: number): { x: number; y: number } => {
      const at = onTheBayWay(nose - by, TOWED.laps);
      return { x: at.x - left, y: at.y - top };
    };
    for (const { x, y, width } of shadowRuns(back)) {
      under(to, x, y, width);
    }
    // Foam opening out behind the last of them, and a splash at the heels of each.
    for (let along = 8; along < 84; along += 7) {
      const [at, before] = [back(ON_THE_LINE.her + along), back(ON_THE_LINE.her + along + 2)];
      const [dx, dy] = [(at.x - before.x) / 2, (at.y - before.y) / 2];
      const size = along < 30 ? 3 : along < 56 ? 2 : 1;
      for (const side of [-1, 1]) {
        const apart = side * (4 + along * 0.1);
        bar(to, Math.round(at.x - dy * apart), Math.round(at.y + dx * apart), size, size === 3 ? 2 : size, FOAM);
      }
    }
    const skips = (who: number): number => Math.round(4 * Math.abs(Math.sin(ms / 95 - who * 0.9)));
    const [paw, mouth] = [back(ON_THE_LINE.cat), back(ON_THE_LINE.float)];
    const drawn = [
      { sheet: cat, at: paw, who: 0, stands: standFollower },
      { sheet: him, at: back(ON_THE_LINE.him), who: 1, stands: standPerson },
      { sheet: her, at: back(ON_THE_LINE.her), who: 2, stands: standPerson },
    ];
    for (let step = 0; step <= 24; step += 1) {
      bar(to, Math.round(lerp(paw.x, mouth.x, step / 24)), Math.round(lerp(paw.y - 9 - skips(0), mouth.y, step / 24)), 1, 1, FISHING_LINE);
    }
    // Whoever is further down the picture is in front.
    for (const { sheet: wears, at, who, stands } of drawn.sort((a, b) => a.at.y - b.at.y)) {
      const next = back(ON_THE_LINE.cat + who * 12 - 6);
      const [dx, dy] = [next.x - at.x, next.y - at.y];
      const facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
      stands(to, wears, Math.round(at.x), Math.round(at.y), { facing, step: stepping(ms + who * 60, 70), up: skips(who), shadow: false });
      bar(to, Math.round(at.x) - 7 - (Math.floor(ms / 60) % 2), Math.round(at.y) - 1, 4, 2, FOAM);
      bar(to, Math.round(at.x) + 4 + (Math.floor(ms / 60) % 2), Math.round(at.y) - 1, 4, 2, FOAM);
    }
  };
}

/**
 * The last thing off the ring is the little girl's PIKACHU, who was the first
 * thing anybody saw go. He comes down in the last of the light, `gone` of the way
 * through the film's end, and is still in the air as it is over: where he lands is
 * for the harbour to show, on the player's head (`base/pikachuHome.ts`).
 */
function letGo(to: Picture, sheet: FilmSetting['sheet'], x: number, gone: number): void {
  if (gone <= 0) {
    return;
  }
  const feet = Math.round(lerp(-6, to.height * 0.62, gone));
  glow(to, x, feet - 12, 34, LAMP, 1);
  for (let tail = 0; tail < 14; tail += 1) {
    const side = Math.round(chance(tail, 98) * 14) - 7;
    bar(to, x + side, feet - 30 - tail * 5, tail < 5 ? 2 : 1, 5, GOLD[Math.max(0, 3 - Math.floor(tail / 4))]);
  }
  standFollower(to, sheet(PIKACHU_SHEET), x, feet, { facing: 'down', step: stepping(gone * 1300, 80) % 2, shadow: false });
}
