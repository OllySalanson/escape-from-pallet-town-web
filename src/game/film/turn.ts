import { THINGS_TAKEN } from '../base/planetHeist';
import { SHARED_CHARACTER_TEXTURE } from '../world/characterPresentation';
import { CAT_ALONE, catsEyes, DARK, floorUnder, fromBehind, glint, HIM, laySquashed, loosePiece, onHisFeet, onlyTheCat, outsideThe, rimLit, RING_DEEP, RING_SPEED, ringCrumbs, ringGoesBy, ringRiders, roomRound, SNAPS_AT, wallLights, windowOn, type RingPiece } from './bossRoom';
import { DUSK_CLOUD, pour } from './cloud';
import { drawSkyline, drawStars, duskSky, skyline, SKYLINE_HEIGHT } from './duskSky';
import type { Film, FilmPainter, FilmSetting } from './film';
import { LETTERBOX, letterbox, sayInBox } from './letters';
import { PIKACHU_SHEET, pikachuRiding, RING_SHEETS, ringLoad } from './loot';
import { blank, chance, clamp, easeIn, easeOut, flash, ink, lay, layTurned, lerp, overshoot, shake, share, smooth, type Picture } from './pixels';
import { drawShip, holdsWith, RING_CHUNKS } from './planetShip';
import { FACE_AT, planetSeal, playerSheet, posterFar, posterNear, SEAL_AT, WANTED, WANTED_AT, WANTED_WORDS, wantedPoster, wantedSheet, wantedStamp } from './wanted';

/**
 * Half of the ring is gone, and THE BOSS has got up. The chair is empty; he is
 * at the window with his hands behind him, watching what is left of it go by,
 * and another piece comes away as he looks. He snaps his fingers, and down in
 * front of the picture comes a WANTED poster with the player's own face on it.
 * In at the face, and out again: it is one of hundreds, coming down out of the
 * ship over the whole valley, until there is nothing but posters to be seen.
 *
 * The first time he was seen he was enjoying it (`boss.ts`). This is the answer
 * to that, and the posters stay up in the town (`base/wantedPosters.ts`).
 */

const LINES = [
  { said: '???: That was half my ring.', from: 700, to: 2050 },
  { said: '???: I am not bored any more.', from: 2200, to: 3700 },
] as const;

/** Another piece of it goes, as he watches. */
const COMES_AWAY = 1700;
const ARM_UP = 3260;
const SNAP = 3500;
/** The poster, and what is stamped on it. */
const DROPS = [3680, 3950] as const;
const STAMPED = 4200;
const SEALED = 4480;
/** In at the face, and out again among the rest of them. */
const IN_AT_IT = [5540, 5780] as const;
const OUT_AGAIN = [5780, 6480] as const;
const WALL = [6940, 7580] as const;
export const TURN_MS = 7850;

export interface TurnTold {
  /** The icons still up there. */
  readonly stillTaken: readonly string[];
  /** How many pieces of town are home: what is gone from the ring. */
  readonly home: number;
  /** The texture the player is drawn from, and the name they go by, if they have given one. */
  readonly player: string;
  readonly name: string | null;
}

const WHITE = ink('#fffaf0');
/** What is left of the ring as the window sees it, from the middle of the window as the piece comes away. */
const PIECES: readonly RingPiece[] = [
  { from: -232, to: -168 },
  { from: 22, to: 86 },
  { from: 150, to: 196 },
];
/** The one that goes: it is out beyond him, on the right. */
const LOOSE: RingPiece = { from: -56, to: -4 };

export const TURN: Film<TurnTold> = {
  id: 'turn',
  lengthMs: TURN_MS,
  needs: [...RING_SHEETS, PIKACHU_SHEET],
  sounds: [
    { atMs: 100, effect: 'planetLooms' },
    { atMs: LINES[0].from, effect: 'textAdvance' },
    { atMs: COMES_AWAY, effect: 'ringSnap' },
    { atMs: LINES[1].from, effect: 'textAdvance' },
    { atMs: SNAP, effect: 'fingerSnap' },
    { atMs: DROPS[1] - 60, effect: 'paperSlap' },
    { atMs: STAMPED, effect: 'landThud' },
    { atMs: SEALED, effect: 'landThud' },
    { atMs: IN_AT_IT[0], effect: 'diveRush' },
    { atMs: OUT_AGAIN[0] + 60, effect: 'planetLooms' },
    ...[0, 90, 170, 240, 300, 360, 420, 480, 540].map((after) => ({ atMs: WALL[0] + after, effect: 'paperSlap' }) as const),
  ],
  // Nothing at all under "I am not bored any more", nor until what it does has begun.
  music: () => [
    { atMs: 0, theme: 'teamPlanet' },
    { atMs: LINES[0].to, theme: null },
    { atMs: STAMPED, theme: 'teamPlanet' },
  ],
  words: [...LINES.map(({ said }) => said), ...Object.values(WANTED_WORDS)],
  endsIn: 'white',
  still: { atMs: 5200, holdMs: 2800 },
  open: (setting, told) =>
    openTurn(setting, told ?? { stillTaken: THINGS_TAKEN.slice(4).map(({ icon }) => icon), home: RING_CHUNKS / 2, player: SHARED_CHARACTER_TEXTURE, name: null }),
};

function openTurn(setting: FilmSetting, told: TurnTold): FilmPainter {
  const face = { sheet: playerSheet(setting.sheet, told.player), name: told.name };
  const room = openRoom(setting, told);
  const held = openHeldUp(setting, face);
  const storm = openStorm(setting, told, face);
  return (screen, ms) => {
    if (ms < OUT_AGAIN[0]) {
      room(screen, ms);
      held(screen, ms);
    } else {
      storm(screen, ms);
    }
    letterbox(screen, ms < OUT_AGAIN[0] ? 1 : 1 - easeIn(share(ms, WALL[0], WALL[1])));
    flash(screen, DARK, 1 - share(ms, 0, 450));
    flash(screen, WHITE, easeIn(share(ms, TURN_MS - 220, TURN_MS)) * 0.92);
  };
}

/** His room: the chair empty, and him on his feet at the glass. */
function openRoom({ width, height, sheet }: FilmSetting, told: TurnTold): FilmPainter {
  const window = windowOn(width, height);
  const { radius } = window;
  const outside = outsideThe(window, width, height);
  const room = roomRound(width, height, window, true);
  const chair = rimLit(fromBehind(true));
  const cat = rimLit(onlyTheCat());
  const stood = rimLit(onHisFeet(false));
  const snapping = rimLit(onHisFeet(true));
  const floor = floorUnder(window);
  const seat = { x: window.x + Math.round(radius * 0.62), y: Math.max(Math.round(window.y - radius * 0.04), floor + 22 - HIM.height) };
  // Between the window's middle and its edge, so what is left of the ring goes by him and not behind him.
  const him = { x: window.x - Math.round(radius * 0.3), y: Math.max(window.y - Math.round(radius * 0.46), floor + 6 - HIM.height) };
  /** The cat has the top of the chair, now that he is out of it. */
  const perch = { x: seat.x + 2, y: seat.y + 16 };
  const ringY = window.y - Math.round(radius * 0.6);
  const riders = ringRiders(sheet, told.stillTaken);
  const spots = [
    { from: 54, picture: riders[0], scale: 1.35 },
    { from: 172, picture: riders[1], scale: 1.4 },
    { from: -200, picture: riders[2 % riders.length], scale: 1.5 },
  ];
  const loose = loosePiece(LOOSE);
  const middleOfIt = (LOOSE.from + LOOSE.to) / 2;

  return (screen, ms) => {
    const knock = shake(ms, COMES_AWAY, COMES_AWAY + 260, 3);
    outside(screen, ms);
    const along = ((ms - COMES_AWAY) * RING_SPEED) / 1000 + radius * 0.62;
    const whole = ms < COMES_AWAY;
    ringGoesBy(screen, { x: window.x, y: ringY, radius, ms, along, pieces: whole ? [...PIECES, LOOSE] : PIECES, spots });
    if (!whole) {
      const since = (ms - COMES_AWAY) / 1000;
      const [x, y] = [window.x + along - RING_SPEED * since * 0.6 + middleOfIt, ringY + RING_DEEP / 2 + 6 + since * 26 + since * since * 260];
      layTurned(screen, loose, x, y, 1, since * 1.7);
    }
    ringCrumbs(screen, window.x + along + middleOfIt, ringY, whole ? (LOOSE.to - LOOSE.from) / 2 + 4 : 40, ms);
    lay(screen, room, 0, 0);
    wallLights(screen, window, ms);

    const rise = Math.round((1 - easeOut(share(ms, 0, 1000))) * 40);
    // Still swinging from him getting out of it.
    const swing = 0.94 + Math.cos(ms / 210) * 0.06 * Math.exp(-ms / 900);
    lay(screen, cat, perch.x - cat.width / 2 + knock.x, perch.y + rise - CAT_ALONE.feet);
    laySquashed(screen, chair, seat.x + knock.x, seat.y + rise, swing);
    // The cat has heard that go. It looks round, and at us.
    const open = clamp((ms - COMES_AWAY - 260) / 90) * (ms > 2900 && ms < 2980 ? 0 : 1);
    catsEyes(screen, perch.x + knock.x, perch.y + rise - CAT_ALONE.eyes, open, ms > SNAP);
    const up = ms >= ARM_UP;
    const breath = Math.round(Math.sin(ms / 640));
    laySquashed(screen, up ? snapping : stood, him.x + knock.x, him.y + rise + breath, 1);
    if (up) {
      glint(screen, him.x + SNAPS_AT.x + 3, him.y + SNAPS_AT.y - 7 + breath, share(ms, SNAP, SNAP + 170));
    }
    for (const { said, from, to } of LINES) {
      if (ms >= from && ms < to) {
        sayInBox(screen, said, ms - from);
      }
    }
  };
}

/** How many times over the big poster is shown: twice, where a tall phone has the room. */
const timesOver = (width: number, height: number): number => (width >= WANTED.width * 2 + 8 && height - LETTERBOX * 2 >= WANTED.height * 2 ? 2 : 1);

/** The poster, down in front of everything, and stamped; and then in at the face on it. */
function openHeldUp({ width, height }: FilmSetting, face: { readonly sheet: Picture; readonly name: string | null }): FilmPainter {
  const times = timesOver(width, height);
  const bare = bigger(wantedSheet(face), times);
  const stamp = bigger(wantedStamp(), times);
  const seal = bigger(planetSeal(), times);
  const done = bigger(wantedPoster(face), times);
  const middle = { x: Math.round(width / 2), y: Math.round(height / 2) };
  const [left, top] = [middle.x - bare.width / 2, middle.y - bare.height / 2];
  // Near enough that there is nothing on the screen but the photograph.
  const close = Math.max(width / 84, height / 70) / times;
  return (screen, ms) => {
    if (ms < DROPS[0]) {
      return;
    }
    const falls = share(ms, ...DROPS);
    const jolt = shake(ms, STAMPED, STAMPED + 200, 5);
    const jolted = shake(ms, SEALED, SEALED + 160, 4);
    const [dx, dy] = [jolt.x + jolted.x, jolt.y + jolted.y - Math.round((1 - overshoot(falls)) * (height / 2 + bare.height / 2 + 10))];
    if (ms >= IN_AT_IT[0]) {
      const k = easeIn(share(ms, ...IN_AT_IT));
      const scale = lerp(1, close, k);
      const face = { x: (FACE_AT.x - WANTED.width / 2) * times, y: (FACE_AT.y - WANTED.height / 2) * times };
      layTurned(screen, done, middle.x - face.x * scale * k, middle.y - face.y * scale * k, scale, 0);
      return;
    }
    // Its shadow on the room, so it is in front of it.
    lay(screen, bare, left + dx + 5, top + dy + 5, { colour: DARK });
    lay(screen, bare, left + dx, top + dy);
    slam(screen, stamp, left + WANTED_AT.x * times + dx, top + WANTED_AT.y * times + dy, ms - STAMPED, 0);
    slam(screen, seal, left + SEAL_AT.x * times + dx, top + SEAL_AT.y * times + dy, ms - SEALED, -0.2);
  };
}

/** Something stamped on: there twice the size for a moment, and then there. */
function slam(screen: Picture, stamp: Picture, x: number, y: number, since: number, turn: number): void {
  if (since < 0) {
    return;
  }
  layTurned(screen, stamp, x, y, since < 60 ? 2 : 1, turn);
}

function bigger(from: Picture, times: number): Picture {
  if (times === 1) {
    return from;
  }
  const picture = blank(from.width * times, from.height * times);
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      picture.data[y * picture.width + x] = from.data[Math.floor(y / times) * from.width + Math.floor(x / times)];
    }
  }
  return picture;
}

/** How many are in the air at once, and how long one takes to come down. */
const IN_THE_AIR = 96;
const COMES_DOWN_MS = 1500;
/** How far apart the ones that slap down over the picture at the end are. */
const APART = { x: 62, y: 74 } as const;
const SLAPS_MS = 80;

/** Out of the ship they come, over the town and at us, until they are all there is. */
function openStorm({ width, height, sheet }: FilmSetting, told: TurnTold, face: { readonly sheet: Picture; readonly name: string | null }): FilmPainter {
  const upright = height > width;
  const sky = duskSky(width, height);
  const town = skyline(width);
  const times = timesOver(width, height);
  const big = wantedPoster(face);
  const [near, far] = [posterNear(face), posterFar(face)];
  const farBack = backOf(far);
  const radius = Math.round(upright ? width * 0.2 : Math.min(height * 0.2, width * 0.15));
  const load = [...ringLoad(sheet, Math.max(0.6, radius / 58), 14), pikachuRiding(sheet, Math.max(0.75, radius / 52))];
  const holds = holdsWith(told.home);
  const ship = { x: Math.round(width * 0.5), y: LETTERBOX + Math.round(radius * 1.15) };
  const middle = { x: width / 2, y: height / 2 };
  const close = Math.max(width / 84, height / 70);

  const columns = Math.ceil(width / APART.x) + 1;
  const rows = Math.ceil(height / APART.y) + 1;
  const tilted = Array.from({ length: 5 }, (_tilt, index) => turnedOnce(near, 2, (index - 2) * 0.13));
  // From all over the picture, and never a corner filling up.
  const wall = Array.from({ length: columns * rows }, (_poster, index) => ({
    x: (index % columns) * APART.x + (width - (columns - 1) * APART.x) / 2 + (chance(index, 103) - 0.5) * 14,
    y: Math.floor(index / columns) * APART.y + (height - (rows - 1) * APART.y) / 2 + (chance(index, 104) - 0.5) * 14,
    picture: tilted[Math.floor(chance(index, 105) * tilted.length)],
    order: chance(index, 106),
  }))
    .sort((a, b) => a.order - b.order)
    // Slowly, and then all at once.
    .map((poster, index, all) => ({ ...poster, at: lerp(WALL[0], WALL[1] - SLAPS_MS, Math.sqrt(index / all.length)) }));

  return (screen, ms) => {
    lay(screen, sky, 0, 0);
    if (ms < WALL[1]) {
      const since = ms - OUT_AGAIN[0];
      drawStars(screen, ms, height * 0.45);
      pour(screen, { ms: ms * 1.4, cover: (_x, y) => clamp(1 - Math.abs(y - ship.y - radius * 0.2) / (radius * 1.5)) * 0.5, colours: DUSK_CLOUD });
      drawShip(screen, ship.x, ship.y + Math.round(Math.sin(ms / 500) * 2), radius, { ms: ms + 2600, lit: 1.1, riding: load, holds });
      drawSkyline(screen, town, height - SKYLINE_HEIGHT - 6, (window) => chance(window, 54) > 0.35);
      for (let index = 0; index < IN_THE_AIR; index += 1) {
        const gone = since / COMES_DOWN_MS + chance(index, 111);
        const down = gone % 1;
        // Another one each time round, and never the same way twice.
        const which = index + Math.floor(gone) * IN_THE_AIR;
        const nearer = chance(which, 112) > 0.7;
        const out = (chance(which, 113) - 0.5) * 2;
        const swings = 120 + chance(which, 114) * 90;
        const x = ship.x + out * down ** 1.15 * width * (nearer ? 0.8 : 0.6) + Math.sin(ms / swings / 1.6 + which) * 9 * down;
        const y = lerp(ship.y + radius * 0.5, nearer ? height * 1.2 : height - 20, down ** (nearer ? 1.5 : 1.2) * (nearer ? 1 : 0.75 + chance(which, 115) * 0.25));
        const over = Math.cos(ms / swings + which * 1.7);
        const turn = Math.sin(ms / swings / 1.3 + which * 2.3) * 0.7;
        if (nearer) {
          // Near to, it is a face to be seen: it swings, and does not turn over.
          layTurned(screen, near, x, y, 0.3 + down * down * 1.5, turn, { wide: 0.45 + 0.55 * Math.abs(over) });
        } else {
          layTurned(screen, over > 0 ? far : farBack, x, y, 0.95 - down * 0.4, turn, { wide: Math.max(0.16, Math.abs(over)) });
        }
      }
      // The one that was in front of us, away among them.
      const away = share(ms, ...OUT_AGAIN);
      if (away < 1) {
        const k = easeOut(away);
        const face = { x: FACE_AT.x - WANTED.width / 2, y: FACE_AT.y - WANTED.height / 2 };
        const scale = lerp(close, 0.24 * times, k);
        const turn = smooth(away) * 1.1;
        layTurned(screen, big, middle.x - face.x * scale - width * 0.22 * k, middle.y - face.y * scale + height * 0.3 * k * k, scale, turn, { wide: 1 - 0.55 * k * Math.abs(Math.sin(away * 7)) });
      }
    }
    for (const { x, y, picture, at } of wall) {
      if (ms < at) {
        break;
      }
      // It is there bigger for a frame or two, and then flat.
      if (ms < at + SLAPS_MS) {
        layTurned(screen, near, x, y, 2.7 - ((ms - at) / SLAPS_MS) * 0.8, 0.2);
      } else {
        lay(screen, picture, x - picture.width / 2, y - picture.height / 2);
      }
    }
  };
}

/** The back of a sheet: paper, and nothing on it. */
function backOf(poster: Picture): Picture {
  const [paper, worn] = [ink('#dcc898'), ink('#c8b07c')];
  return { ...poster, data: poster.data.map((pixel, at) => (pixel === 0 ? 0 : (at % poster.width) + Math.floor(at / poster.width) < 14 ? worn : paper)) };
}

/** A picture turned and scaled once, to be laid as often as it is wanted. */
function turnedOnce(from: Picture, scale: number, turn: number): Picture {
  const reach = Math.ceil(Math.hypot(from.width, from.height) * scale) + 2;
  const picture = blank(reach, reach);
  layTurned(picture, from, reach / 2, reach / 2, scale, turn);
  return picture;
}
