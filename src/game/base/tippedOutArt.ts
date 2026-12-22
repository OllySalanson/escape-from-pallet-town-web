import { dithered, scatter } from './arenaHall';
import { clothOf, FINGERTIP, SAID, type Box } from './bagRoomArt';
import { paintKitRoom, type KitRoom } from './kitRoomArt';
import { paintWayDown, UNDERFOOT, type Stand } from './teamRoomArt';

/**
 * Out of the pit and home (Olly, 22 Dec 2026): the player's own bag, upside
 * down on the floor of THE RAID ARENA in front of the gate they have just come
 * out of, with everything they found tumbled out of it across the stones, the
 * team that walked out stood by, and whoever was caught stepped forward.
 *
 * `tippedOut` is where everything lies and stands on whatever screen it is
 * asked to fill, and `paintTippedOut` paints it in the same stone, light and
 * gold as BAG, TEAM and RESCUE. The things and everybody in it are buttons
 * laid over it (`ui/tippedOutView.ts`). Phaser-free.
 */

export interface TippedOutAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  /** Played by finger: everything to press is a fingertip across. */
  readonly touch: boolean;
  /** Each kind of thing that came out of the bag, in order: whether something is written beside it. */
  readonly things: readonly boolean[];
  /** How many walked out who had walked in. */
  readonly team: number;
  /** How many more came home than went. */
  readonly caught: number;
}

/** Everything but `unit` is in game pixels. */
export interface TippedOut {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  readonly rail: number;
  /** The row the wall meets the floor. */
  readonly wallFoot: number;
  /** The gate they came out of. */
  readonly gate: { readonly middle: number; readonly half: number; readonly top: number; readonly spring: number };
  /** The bag's cloth, its mouth along the foot of it. */
  readonly bag: Box;
  /** One square across. */
  readonly cell: number;
  /** Where each thing lies, in the order they come out, the nearest the bag first. */
  readonly things: readonly Box[];
  /** Everybody who went in, the one who goes out first first. */
  readonly team: readonly Stand[];
  /** Whoever was caught, nearest the player. */
  readonly caught: readonly Stand[];
  /** One place in either row of them across. */
  readonly pitch: number;
  readonly foot: Box;
  readonly stackedFoot: boolean;
}

const RAIL = 4;
const EDGE = 5;
const SQUARE = 22;
/** How far over their feet the top of somebody is. */
const HEAD = 52;
export const TIPPED = { width: 76, height: 38, flap: 11 } as const;
/** A thing with something written beside it: its picture, and a stamp or a sum of money. */
const WRITTEN = 60;
/** How many squares lie abreast, a row at a time: it spreads as it comes. */
const SPREAD = [5, 7, 9, 9, 9, 9] as const;
const PITCH = 48;
const LEAST_PITCH = 40;

const across = (row: readonly number[]): number => row.reduce((sum, wide) => sum + wide, 0);

/** What lies in each row, by how wide each thing is: no row wider than `room`, and none left with one over. */
export function spreadOut(things: readonly number[], cell: number, room: number): readonly (readonly number[])[] {
  const rows: number[][] = [];
  for (const wide of things) {
    const row = rows[rows.length - 1];
    if (row && across(row) + wide <= Math.min(room, SPREAD[Math.min(rows.length, SPREAD.length) - 1] * cell)) {
      row.push(wide);
    } else {
      rows.push([wide]);
    }
  }
  // One or two on their own at the front look dropped there by mistake: the row behind shares.
  const [behind, last] = rows.slice(-2);
  if (last && across(last) < across(behind) - 2 * cell) {
    while (across(last) + behind[behind.length - 1] <= across(behind) - behind[behind.length - 1]) {
      last.unshift(...behind.splice(-1));
    }
  }
  return rows;
}

function fitted(ask: TippedOutAsk, unit: number, squeeze: boolean): TippedOut | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 0;
  const cell = Math.max(SQUARE, tip);
  const stackedFoot = ask.touch && width < 260;
  const said = stackedFoot ? SAID.over + Math.max(tip, 17) + 3 : Math.max(SAID.beside, tip);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const floor = foot.y - 3;
  const middle = width / 2;
  const over = ask.touch ? Math.max(tip, 22) + 4 : 24;
  const upright = ask.height > ask.width;

  const rows = spreadOut(ask.things.map((written) => (written ? Math.max(WRITTEN, cell) : cell)), cell, width - 8);
  const widest = Math.max(TIPPED.width, ...rows.map(across));

  // Either side of the bag; or an upright phone's rows of three behind it.
  const rowsOfTeam = upright && ask.team > 2 ? Math.ceil(ask.team / 3) : 0;
  const apart = squeeze ? 34 : 40;
  const pitch = Math.max(PITCH, tip + 4);
  const beside = TIPPED.width / 2 + pitch / 2 + 2;
  const perSide = Math.ceil(ask.team / 2);
  const roomBeside = middle - 2 - (TIPPED.width / 2 + 2);
  const teamPitch = rowsOfTeam > 0 ? Math.min(60, Math.floor((width - 8) / 3)) : Math.min(pitch, Math.floor(roomBeside / Math.max(1, perSide)));
  if (teamPitch < Math.max(LEAST_PITCH, tip)) {
    return null;
  }
  const back = over + (squeeze ? HEAD - 8 : HEAD);
  const feet = back + Math.max(0, rowsOfTeam - 1) * apart;
  const bagTop = rowsOfTeam > 0 ? feet + 3 : feet - 18;
  const lands = bagTop + TIPPED.height + TIPPED.flap;
  // A thing lies half in the mouth of it; a stamp is as tall as its square, and stays clear where there is room.
  const inside = ask.things[0] && !squeeze ? 1 : 6;
  const heap = lands - inside + rows.length * cell;

  // Whoever was caught is in front of it all: at either side of what came out, or in a row nearer than any of it.
  const aSide = Math.ceil(ask.caught / 2);
  const roomAside = middle - 2 - widest / 2;
  const asidePitch = Math.min(pitch, Math.floor(roomAside / Math.max(1, aSide)));
  const aside = !upright && asidePitch >= Math.max(LEAST_PITCH, tip);
  const nearer = ask.caught > 0 && !aside;
  // Beside what came out, their heads are still clear of the feet of whoever stands behind.
  const behind = ask.caught > 0 && aside ? feet + UNDERFOOT + HEAD + 1 : 0;
  const slack = floor - Math.max(Math.max(heap, lands) + (nearer ? HEAD - (squeeze ? 6 : 0) + 4 : 4), behind);
  if (slack < 0) {
    return null;
  }
  // Some of what is over is more wall, some of it more floor.
  const down = Math.min(26, Math.round(slack * 0.4));
  const looser = Math.min(16, Math.round((slack - down) * 0.35));
  const wallFoot = back + down - 11;
  const bag: Box = { x: middle - TIPPED.width / 2, y: bagTop + down, width: TIPPED.width, height: TIPPED.height };

  const team = Array.from({ length: ask.team }, (_, at): Stand => {
    if (rowsOfTeam > 0) {
      // Whoever goes first stands in the front row.
      const row = Math.floor(at / 3);
      const along = Math.min(3, ask.team - row * 3);
      return { x: Math.round(middle + ((at % 3) - (along - 1) / 2) * teamPitch), y: feet + down - row * apart, tall: row === 0 && rowsOfTeam > 1 ? apart - UNDERFOOT - 1 : HEAD - 6 };
    }
    const place = Math.floor(at / 2);
    const way = at % 2 === 0 ? -1 : 1;
    return { x: Math.round(middle + way * (Math.min(beside, TIPPED.width / 2 + 2 + teamPitch / 2) + place * teamPitch)), y: feet + down - (place % 2 === 1 ? 5 : 0), tall: HEAD - 6 };
  });
  const front = floor - 5;
  const caughtPitch = aside ? asidePitch : Math.min(60, Math.floor((width - 8) / Math.max(1, ask.caught)));
  const caught = Array.from({ length: ask.caught }, (_, at): Stand => {
    if (nearer) {
      return { x: Math.round(middle + (at - (ask.caught - 1) / 2) * caughtPitch), y: front, tall: HEAD - 6 };
    }
    const place = Math.floor(at / 2);
    const way = at % 2 === 0 ? -1 : 1;
    return { x: Math.round(middle + way * (widest / 2 + caughtPitch / 2 + 4 + place * caughtPitch)), y: front - (place % 2 === 1 ? 6 : 0), tall: HEAD - 6 };
  });
  const from = bag.y + bag.height + TIPPED.flap - inside + looser;
  const things = rows.flatMap((lie, row) => {
    const left = Math.round(middle - across(lie) / 2);
    return lie.map((wide, at): Box => ({ x: left + across(lie.slice(0, at)), y: from + row * cell, width: wide, height: cell }));
  });
  const half = upright ? 34 : 40;
  const top = Math.max(over - 4, wallFoot - (upright ? 104 : 84));
  return {
    unit,
    width,
    height,
    rail: RAIL,
    wallFoot,
    gate: { middle, half, top, spring: top + half },
    bag,
    cell,
    things,
    team,
    caught,
    pitch: Math.max(tip, Math.min(teamPitch, ask.caught > 0 ? caughtPitch : teamPitch)),
    foot,
    stackedFoot,
  };
}

/** Where it all lies, at the biggest whole pixel it fits at. */
export function tippedOut(ask: TippedOutAsk): TippedOut {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    for (const squeeze of [false, true]) {
      const room = fitted(ask, device / ask.ratio, squeeze);
      if (room) {
        return room;
      }
    }
  }
  // A window smaller than any the game is played in still gets a floor rather than nothing.
  const room = fitted({ ...ask, width: 620, height: 520, touch: false }, 1, true);
  if (!room) {
    throw new Error('What came home has no room at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 620, ask.height / 520)) };
}

/* --- Painting it ------------------------------------------------------------ */

type Rgb = readonly [number, number, number];
type Put = (x: number, y: number, ink: Rgb) => void;

const OUTLINE: Rgb = [24, 16, 24];
const GOLD: readonly Rgb[] = [[176, 120, 40], [248, 200, 64], [248, 232, 152]];
const STRAP: readonly Rgb[] = [[72, 48, 32], [112, 72, 40], [152, 104, 56]];

function wallOf({ width, height, wallFoot, gate, rail }: TippedOut): KitRoom {
  const aside = Math.min(118, width / 2 - 22);
  return {
    width,
    height,
    middle: gate.middle,
    wallFoot,
    stood: wallFoot + 20,
    front: wallFoot + 40,
    arch: { half: gate.half, top: gate.top, spring: gate.spring },
    rail,
    torches: [],
    glows: [-1, 1].map((side) => ({ x: gate.middle + side * aside, y: wallFoot - 26 })),
    drapes: [],
    runner: false,
  };
}

/** A pixel at a time on to a picture as big as the room. */
function inkOn(into: Uint8ClampedArray, { width, height }: TippedOut): Put {
  return (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const at = (y * width + x) * 4;
    into[at] = r;
    into[at + 1] = g;
    into[at + 2] = b;
    into[at + 3] = 255;
  };
}

/** The wall, the gate they came out of and the floor: everything that is there before the bag is. */
export function paintTippedOut(into: Uint8ClampedArray, room: TippedOut): void {
  const { width, height, caught, gate, wallFoot } = room;
  const put = inkOn(into, room);
  const wall = wallOf(room);
  paintWayDown(gate, wallFoot, wall, put);
  paintKitRoom(into, wall);
  const lighten = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const at = (y * width + x) * 4;
    into[at] = Math.min(255, into[at] * 1.28 + 8);
    into[at + 1] = Math.min(255, into[at + 1] * 1.24 + 5);
    into[at + 2] *= 1.12;
  };
  // A light on whoever has just come, wherever they stand.
  for (const { x, y } of caught) {
    for (let dy = -9; dy <= 9; dy += 1) {
      for (let dx = -30; dx <= 30; dx += 1) {
        const from = Math.hypot(dx / 30, dy / 9);
        if (from < 1 && dithered((1 - from) * 1.6, x + dx, y + dy)) {
          lighten(x + dx, y + dy);
        }
      }
    }
  }
}

/** The bag itself, which is seen to land: a picture of its own over the room. */
export function paintTippedBag(into: Uint8ClampedArray, room: TippedOut, pack: string | undefined): void {
  drawTippedBag(room, pack, inkOn(into, room), (x, y, strength) => {
    // Its shadow, on nothing: half of the dots of it black is what the floor under it shows through.
    const at = (y * room.width + x) * 4;
    if (x >= 0 && y >= 0 && x < room.width && y < room.height && into[at + 3] === 0 && dithered(strength, x, y)) {
      into[at + 3] = 128;
    }
  });
}

/** The bag upside down: its base up, its mouth down on the stone with the dark in it, and its flap fallen open towards the player. */
function drawTippedBag({ bag }: TippedOut, pack: string | undefined, put: Put, darken: (x: number, y: number, strength: number) => void): void {
  const { ramp, lining } = clothOf(pack);
  const middle = bag.x + bag.width / 2;
  const lip = bag.y + bag.height;
  const at = (level: number, x: number, y: number): Rgb => {
    const clamped = Math.max(0, Math.min(ramp.length - 1, level));
    const whole = Math.floor(clamped);
    return ramp[Math.min(ramp.length - 1, dithered(clamped - whole, x, y) ? whole + 1 : whole)];
  };
  /** Half its width on a row: a sack that has slumped, wider where it meets the floor. */
  const half = (y: number): number => {
    const down = (y - bag.y) / bag.height;
    const round = down < 0.3 ? Math.sqrt(1 - ((0.3 - down) / 0.3) ** 2) : 1;
    return (bag.width / 2 - 8 + down * 7) * (0.62 + 0.38 * round) + Math.sin(y * 0.7) * 0.5;
  };
  // Its weight on the ground, down and to the right.
  for (let y = bag.y + 8; y < lip + TIPPED.flap + 4; y += 1) {
    const reach = y < lip ? half(y) : bag.width / 2 - 4;
    for (let x = Math.round(middle - reach); x < middle + reach + 8; x += 1) {
      darken(x, y, x > middle + reach + 4 ? 0.4 : 0.85);
    }
  }
  // The two straps it is carried by, thrown out loose either side.
  for (const side of [-1, 1]) {
    for (let step = 0; step <= 60; step += 1) {
      const turn = (step / 60) * Math.PI;
      const cx = middle + side * (half(bag.y + 14) - 3 + Math.sin(turn) * (side < 0 ? 11 : 8));
      const cy = bag.y + 9 + (step / 60) * 23 + Math.sin(turn * 2) * 2;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const from = Math.hypot(dx, dy);
          if (from < 2.4) {
            const x = Math.round(cx + dx);
            const y = Math.round(cy + dy);
            if (from >= 1.5) {
              put(x, y, OUTLINE);
            }
          }
        }
      }
    }
    for (let step = 0; step <= 60; step += 1) {
      const turn = (step / 60) * Math.PI;
      const cx = middle + side * (half(bag.y + 14) - 3 + Math.sin(turn) * (side < 0 ? 11 : 8));
      const cy = bag.y + 9 + (step / 60) * 23 + Math.sin(turn * 2) * 2;
      put(Math.round(cx), Math.round(cy), STRAP[1]);
      put(Math.round(cx) - 1, Math.round(cy), STRAP[2]);
      put(Math.round(cx), Math.round(cy) + 1, STRAP[0]);
    }
  }
  // Its flap, lining up, lying on the stone.
  for (let y = lip - 4; y < lip + TIPPED.flap; y += 1) {
    const down = (y - (lip - 4)) / (TIPPED.flap + 3);
    const reach = Math.round(bag.width / 2 - 6 - down * 3 - (down > 0.72 ? ((down - 0.72) / 0.28) ** 2 * 7 : 0));
    for (let x = middle - reach; x < middle + reach; x += 1) {
      const edge = x === middle - reach || x === middle + reach - 1 || y === lip + TIPPED.flap - 1;
      const hem = x < middle - reach + 3 || x >= middle + reach - 3 || y >= lip + TIPPED.flap - 3;
      const fold = Math.sin((x - middle) * 0.23) * 0.4;
      put(x, y, edge ? OUTLINE : hem ? at(2.8 + fold, x, y) : dithered(0.45 + fold * 0.6 - (down < 0.35 ? 0.4 : 0), x, y) ? lining[1] : lining[0]);
    }
  }
  for (const side of [-1, 1]) {
    const x0 = middle + side * 19;
    for (let y = lip + 1; y < lip + TIPPED.flap + 3; y += 1) {
      for (let dx = -2; dx <= 1; dx += 1) {
        const end = y >= lip + TIPPED.flap - 2;
        put(x0 + dx, y, dx === -2 || dx === 1 || y === lip + TIPPED.flap + 2 ? OUTLINE : end ? GOLD[dx === -1 ? 2 : 1] : STRAP[dx === -1 ? 2 : 1]);
      }
    }
  }
  // Its body.
  for (let y = bag.y; y < lip; y += 1) {
    const reach = Math.round(half(y));
    const above = y === bag.y ? 0 : Math.round(half(y - 1));
    for (let x = middle - reach; x < middle + reach; x += 1) {
      const across = (x + 0.5 - middle) / reach;
      const down = (y - bag.y) / bag.height;
      const edge = x === middle - reach || x === middle + reach - 1 || Math.abs(x + 0.5 - middle) > above;
      if (edge) {
        put(x, y, OUTLINE);
        continue;
      }
      // Rounds away from the light, and creases where it has slumped.
      const crease = Math.sin(x * 0.31 + Math.sin(y * 0.4) * 1.3) * 0.32 * down;
      let level = 3.05 - (across + 0.35) ** 2 * 1.25 - down * 0.95 + crease;
      level += y < bag.y + 3 ? 0.9 : 0;
      put(x, y, at(level, x, y));
    }
  }
  // The leather it stands on, up in the air now, and the stitching round it.
  for (let y = bag.y + 7; y < bag.y + 10; y += 1) {
    const reach = Math.round(half(y)) - 1;
    for (let x = middle - reach; x < middle + reach; x += 1) {
      const bow = Math.round((1 - ((x + 0.5 - middle) / reach) ** 2) * 3);
      put(x, y + bow, y === bag.y + 9 ? STRAP[0] : STRAP[y === bag.y + 7 ? 2 : 1]);
    }
  }
  // The pocket on its front, its flap hanging open downwards.
  const pocket: Box = { x: middle - 14, y: bag.y + 15, width: 28, height: 13 };
  for (let y = pocket.y; y < pocket.y + pocket.height; y += 1) {
    for (let x = pocket.x; x < pocket.x + pocket.width; x += 1) {
      const from = Math.min(x - pocket.x, pocket.x + pocket.width - 1 - x);
      const over = Math.min(y - pocket.y, pocket.y + pocket.height - 1 - y);
      if (from + over < 2) {
        continue;
      }
      const edge = from === 0 || over === 0 || from + over === 2;
      const seam = y === pocket.y + pocket.height - 5;
      put(x, y, edge ? at(0.2, x, y) : seam ? at(0.7, x, y) : at((y > pocket.y + pocket.height - 5 ? 3.2 : 2.7) - (x - pocket.x) * 0.045, x, y));
    }
  }
  for (let y = pocket.y + pocket.height - 6; y < pocket.y + pocket.height - 2; y += 1) {
    for (let x = middle - 2; x < middle + 2; x += 1) {
      put(x, y, GOLD[x === middle - 2 ? 2 : x === middle + 1 ? 0 : 1]);
    }
  }
  // Its mouth, on the ground: a lip, and the dark it all came out of.
  const rx = half(lip - 1) - 4;
  for (let y = lip - 7; y < lip + 4; y += 1) {
    for (let x = Math.round(middle - rx - 2); x < middle + rx + 2; x += 1) {
      const ring = Math.hypot((x + 0.5 - middle) / rx, (y + 0.5 - (lip - 1.5)) / 4.6);
      if (ring < 1.12) {
        const under = y < lip - 2;
        put(x, y, ring > 0.98 ? OUTLINE : ring > 0.8 ? at(under ? 1.2 : 3.6, x, y) : under ? [14, 10, 18] : dithered(0.35 + scatter(x, y) * 0.2, x, y) ? lining[0] : [32, 20, 26]);
      }
    }
  }
}
