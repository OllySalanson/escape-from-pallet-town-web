import { playtestHour } from '../dev/playtestClock';
import { getSpeciesById } from '../pokemon/species';
import { isDawn, windowLight } from './homeClock';

/**
 * THE POINT's coin telescope, looked through (`seaTelescopeView.ts` draws it).
 *
 * Faced from the walk behind it, the camera comes down out of the sky, swings
 * round behind the player's head, and goes in through the eyepiece: a round of
 * glass over the open sea, panned with the arrows and zoomed with Z or the
 * wheel. Out on the water is the life of Kanto's sea and coast by the hour of
 * the player's own clock (`SEA_LIFE`, `seaHourAt`) - the harbour's own water's
 * FireRed slots at every hour, and the sea routes', the Seafoam Islands' and the
 * Sevii shores' kinds beside them - swimming, leaping, bobbing, breaching,
 * sitting on rocks, small in the distance; and now and then something flies
 * across the sky behind it (`SKY_LIFE`). The far ones, out by the horizon and
 * up in the sky, only count with the glass zoomed in. Held in the middle of
 * the glass, close enough, for a moment, a kind is SEEN in the Pokédex
 * (`SaveManager.registerSeen`), as a fight's first sight of it would be - never
 * owned.
 *
 * Everything here is a pure function of the clock and a roll, so the view only
 * draws it, and the tests ask it directly.
 */

/** How a kind is seen at sea: what it does with its time out there. */
export type SeaMotion =
  /** Swims along the surface, half out of the water, a wake behind it. */
  | 'drift'
  /** Under the water, a ring now and then, and then a leap clean out of it. */
  | 'leap'
  /** Sits upright in the swell, and now and then dives and comes up somewhere else. */
  | 'bob'
  /** Long under, then up out of the sea in one go and down again with a great splash. */
  | 'breach'
  /** On a rock out in the water, side-stepping. */
  | 'perch'
  /** Across the sky on still wings, rising and falling a little. */
  | 'glide'
  /** Across the sky in a hurry, jinking up and down as it goes. */
  | 'flutter';

/**
 * Where a sighting is: the near water, the far by the horizon, or the sky
 * behind it all.
 */
export type SeaBand = 'near' | 'far' | 'sky';

/**
 * The hour the sea is looked at in, by the player's own clock: the harbour's
 * three lights (`windowLight`) with the morning told from the evening - the
 * dawn's twilight and the first hours of the day after it, until ten - so each
 * of the four has its own company and its own look.
 */
export type SeaHour = 'morning' | 'day' | 'evening' | 'night';
export const SEA_HOURS: readonly SeaHour[] = ['morning', 'day', 'evening', 'night'];
/** The hour the morning ends and the day's company is out. */
export const MORNING_ENDS_AT = 10;

export function seaHourAt(now: Date): SeaHour {
  const light = windowLight(now);
  if (light === 'night') return 'night';
  if (light === 'dusk') return isDawn(now) ? 'morning' : 'evening';
  // An hour set by hand on the explorer run's board is the day itself.
  return !playtestHour() && now.getHours() < MORNING_ENDS_AT ? 'morning' : 'day';
}

/** How often a kind is out at each hour; an hour it is not named for, it is not out. */
type HourShares = Readonly<Partial<Record<SeaHour, number>>>;

/** One kind of the sea's company: where it is, what it does, and how often at which hour. */
export interface SeaKind {
  readonly speciesId: string;
  readonly band: Exclude<SeaBand, 'sky'>;
  readonly motion: SeaMotion;
  readonly hours: HourShares;
}

/**
 * Who is out on the water, by the hour. The harbour's own sea's FireRed slots
 * (`fishingWaters.ts`: Tentacool, Magikarp, Horsea, Krabby, Shellder, Psyduck,
 * Seadra, Gyarados) are out at every hour but the dark, and beside them the
 * kinds FireRed puts on Kanto's sea routes (Tentacruel surfing, Kingler and
 * Staryu on the rods), on the Seafoam Islands' shore (Slowpoke, Seel,
 * Dewgong), and in the Sevii Islands' waters (Golduck, and a Lapras far out).
 * Mornings are Magikarp leaping and the Slowpoke out on the rocks; the day is
 * the busiest; the evening brings the Staryu up and the Lapras in; at night
 * Magikarp and Psyduck are asleep, and the sea is jellyfish, stars and the big
 * ones. `seaTelescope.test.ts` fails an hour whose company is another's.
 */
export const SEA_LIFE: readonly SeaKind[] = [
  { speciesId: 'tentacool', band: 'near', motion: 'drift', hours: { morning: 2, day: 3, evening: 3, night: 3 } },
  { speciesId: 'magikarp', band: 'near', motion: 'leap', hours: { morning: 4, day: 2, evening: 2 } },
  { speciesId: 'psyduck', band: 'near', motion: 'drift', hours: { morning: 3, day: 2, evening: 1 } },
  { speciesId: 'golduck', band: 'near', motion: 'drift', hours: { day: 1, evening: 1 } },
  { speciesId: 'horsea', band: 'near', motion: 'bob', hours: { morning: 2, day: 2, evening: 2, night: 1 } },
  { speciesId: 'shellder', band: 'near', motion: 'bob', hours: { morning: 1, day: 2, evening: 2, night: 2 } },
  { speciesId: 'krabby', band: 'near', motion: 'perch', hours: { morning: 2, day: 3, evening: 2, night: 1 } },
  { speciesId: 'kingler', band: 'near', motion: 'perch', hours: { day: 1, evening: 1, night: 1 } },
  { speciesId: 'slowpoke', band: 'near', motion: 'perch', hours: { morning: 3, day: 1 } },
  { speciesId: 'seel', band: 'near', motion: 'bob', hours: { morning: 2, evening: 1, night: 2 } },
  { speciesId: 'staryu', band: 'near', motion: 'bob', hours: { evening: 2, night: 4 } },
  { speciesId: 'tentacruel', band: 'far', motion: 'drift', hours: { morning: 1, day: 2, evening: 2, night: 3 } },
  { speciesId: 'seadra', band: 'far', motion: 'bob', hours: { morning: 2, day: 2, evening: 1, night: 1 } },
  { speciesId: 'gyarados', band: 'far', motion: 'breach', hours: { morning: 1, day: 2, evening: 2, night: 3 } },
  { speciesId: 'dewgong', band: 'far', motion: 'drift', hours: { morning: 2, evening: 1, night: 2 } },
  { speciesId: 'lapras', band: 'far', motion: 'drift', hours: { evening: 1, night: 1 } },
];

/** One kind that crosses the sky behind the sea: how it flies, how many fly together, and when. */
export interface SkyKind {
  readonly speciesId: string;
  readonly motion: Extract<SeaMotion, 'glide' | 'flutter'>;
  /** The fewest and the most that cross together. */
  readonly flock: readonly [number, number];
  readonly hours: HourShares;
}

/**
 * What flies over the sea, by the hour: Kanto's birds by day - Pidgey in a
 * little flock, a Pidgeotto, Spearow and the Fearow they grow into, the
 * birds of Kanto's roads in FireRed - and Zubat and a Golbat at
 * night, out of the caves. Never a legend: a legendary bird is a raid's, crossing the vale's sky.
 */
export const SKY_LIFE: readonly SkyKind[] = [
  { speciesId: 'pidgey', motion: 'glide', flock: [2, 4], hours: { morning: 3, day: 3, evening: 1 } },
  { speciesId: 'pidgeotto', motion: 'glide', flock: [1, 1], hours: { morning: 1, day: 1, evening: 1 } },
  { speciesId: 'spearow', motion: 'flutter', flock: [1, 3], hours: { morning: 1, day: 2, evening: 2 } },
  { speciesId: 'fearow', motion: 'glide', flock: [1, 1], hours: { day: 1, evening: 2 } },
  { speciesId: 'zubat', motion: 'flutter', flock: [2, 4], hours: { evening: 1, night: 3 } },
  { speciesId: 'golbat', motion: 'flutter', flock: [1, 1], hours: { night: 1 } },
];

/** The picture the glass looks over, in its own pixels: the sea's width, the sky and the horizon. */
export const PANORAMA = { width: 1200, height: 256, horizon: 96 } as const;

/** How the glass zooms: Z and the wheel step through these, a whole zoom each so every pixel is the same size at rest. */
export const ZOOM_STEPS = [1, 2, 4] as const;
export type TelescopeZoom = (typeof ZOOM_STEPS)[number];

/** A front sprite's scale in each band: a whole fraction, so the closest zoom draws the near ones at a pixel a pixel. */
export const BAND_SCALE: Readonly<Record<SeaBand, number>> = { near: 1 / 4, far: 1 / 8, sky: 1 / 8 };

/** The least zoom a band can be told apart at, for the glass to count it. */
export const BAND_ZOOM: Readonly<Record<SeaBand, TelescopeZoom>> = { near: 2, far: 4, sky: 4 };
/** The far band is not there at all below this zoom: specks too small to be anything. */
export const FAR_SHOWS_FROM_ZOOM: TelescopeZoom = 2;

/** How long a kind must be held in the middle of the glass to be SEEN. */
export const HOLD_TO_SEE_MS = 900;
/** How much of a body must be out of the water for it to count. */
export const SHOWN_TO_SEE = 0.3;
/** How far from the middle of the glass, in screen pixels past its body's edge, a sighting still counts. */
export const SIGHTS_SLACK = 3;

/** How many sightings a look has on the water in each band. */
export const SIGHTINGS_PER_LOOK: Readonly<Record<Exclude<SeaBand, 'sky'>, number>> = { near: 12, far: 4 };
/** No more than this many of one kind on one look, so the sea is a mix rather than two of this and two of that. */
export const MOST_OF_A_KIND = 2;

/** One Pokémon out at sea or in the sky, for the length of a look. */
export interface SeaSighting {
  readonly id: number;
  readonly speciesId: string;
  readonly dexId: number;
  readonly band: SeaBand;
  readonly motion: SeaMotion;
  /** Where it starts across the panorama (a flyer: the edge it comes in from). */
  readonly x: number;
  /** How far out it is in its band, 0 the horizon and 1 the nearest water; a flyer's height, 0 the top of the sky. */
  readonly depth: number;
  /** Which way it is going: 1 east, -1 west. */
  readonly heading: 1 | -1;
  /** How far into its cycle it is at the look's first moment. */
  readonly phaseMs: number;
  /** A flyer's moment to come in, into each round of the sky (`SKY_ROUND_MS`); 0 on the water. */
  readonly startMs: number;
}

/** Picks one of `items` by its share. */
function pickByShare<T>(items: readonly T[], share: (item: T) => number, rng: () => number): T {
  const total = items.reduce((sum, item) => sum + share(item), 0);
  let roll = rng() * total;
  for (const item of items) {
    roll -= share(item);
    if (roll < 0) return item;
  }
  return items[items.length - 1];
}

/** The kinds out at `hour`, with their share then. */
export function companyAt<T extends { readonly hours: HourShares }>(life: readonly T[], hour: SeaHour): readonly T[] {
  return life.filter((kind) => (kind.hours[hour] ?? 0) > 0);
}

/**
 * `count` kinds of `pool` by their shares, every kind once before any is out a
 * second time, and none more than `MOST_OF_A_KIND`: a sea of many kinds, the
 * commonest the likeliest to be out twice.
 */
function dealKinds<T extends { readonly hours: HourShares }>(pool: readonly T[], hour: SeaHour, count: number, rng: () => number): T[] {
  const dealt: T[] = [];
  for (let round = 0; round < MOST_OF_A_KIND && dealt.length < count; round += 1) {
    const left = [...pool];
    while (left.length > 0 && dealt.length < count) {
      const kind = pickByShare(left, (each) => each.hours[hour] ?? 0, rng);
      left.splice(left.indexOf(kind), 1);
      dealt.push(kind);
    }
  }
  return dealt;
}

const dexIdOf = (speciesId: string): number => getSpeciesById(speciesId)?.dexId ?? 0;

/** The longest any motion's cycle runs, for a sighting to start anywhere in it. */
const LONGEST_CYCLE_MS = 10_000;

/**
 * What is out on the water on one look at `hour`: a sea of many kinds near and
 * a few far, spread across the whole width so panning finds them.
 */
export function rollSea(hour: SeaHour, rng: () => number = Math.random): readonly SeaSighting[] {
  const kinds = (['near', 'far'] as const).flatMap((band) =>
    dealKinds(
      companyAt(SEA_LIFE, hour).filter((kind) => kind.band === band),
      hour,
      SIGHTINGS_PER_LOOK[band],
      rng,
    ),
  );
  // Each takes a lane of the width, the lanes dealt out at random so a far one
  // can be anywhere.
  const lanes = kinds.map((_kind, index) => index);
  for (let index = lanes.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    [lanes[index], lanes[swap]] = [lanes[swap], lanes[index]];
  }
  // The glass opens on the middle of the sea, and something is always out there:
  // the first near one has the middle lane.
  const middle = Math.floor(kinds.length / 2);
  const swapWith = lanes.indexOf(middle);
  [lanes[0], lanes[swapWith]] = [lanes[swapWith], lanes[0]];
  const laneWidth = PANORAMA.width / kinds.length;
  return kinds.map((kind, index) => ({
    id: index,
    speciesId: kind.speciesId,
    dexId: dexIdOf(kind.speciesId),
    band: kind.band,
    motion: kind.motion,
    x: Math.round((lanes[index] + 0.2 + rng() * 0.6) * laneWidth),
    depth: kind.band === 'near' ? 0.3 + rng() * 0.55 : 0.05 + rng() * 0.25,
    heading: rng() < 0.5 ? -1 : 1,
    phaseMs: Math.floor(rng() * LONGEST_CYCLE_MS),
    startMs: 0,
  }));
}

/**
 * The sky's round: two crossings in every two minutes, the first a few seconds
 * into a look, each the way back across from the round before. Now and then,
 * not all the time: most of a look the sky is empty.
 */
export const SKY_ROUND_MS = 120_000;
export const SKY_PASSES: readonly (readonly [number, number])[] = [
  [3000, 9000],
  [55_000, 62_000],
];
/** How fast each way of flying crosses the sky, in panorama pixels a second. */
export const FLY_SPEED: Readonly<Record<'glide' | 'flutter', number>> = { glide: 28, flutter: 22 };
/** How far past either end of the sea a flyer comes in from and goes out to. */
export const FLY_OFF = 16;

/**
 * TEAM PLANET, for a player who has seen the last of them (`film/ending.ts`):
 * they cannot leave orbit, so their ship goes over the sea too, high above the
 * hills, and round it goes again. It is already on its way as the glass opens,
 * and over the middle of the first look a few seconds in, so nobody has to know
 * to look for it. It goes over at about a bird's pace, slow enough that a glass
 * pointed ahead of it and left alone has it in the sights for long enough.
 */
export const SHIP_CROSSES_MS = 46_000;
export const SHIP_EVERY_MS = 60_000;
const SHIP_HEAD_START_MS = 16_000;
/** How far past either end of the sea it comes in from: its own length, and the letter behind it. */
const SHIP_OFF = 24;

/** Where the ship is `ms` into a look, in panorama pixels, or null while it is round the other side. */
export function shipAt(ms: number): { readonly x: number; readonly y: number } | null {
  const across = ((ms + SHIP_HEAD_START_MS) % SHIP_EVERY_MS) / SHIP_CROSSES_MS;
  if (across >= 1) return null;
  return { x: -SHIP_OFF + across * (PANORAMA.width + SHIP_OFF * 2), y: 64 - Math.sin(across * Math.PI) * 10 };
}

/** What crosses the sky on one look at `hour`, each one of a flock its own sighting, numbered on from `firstId`. */
export function rollSky(hour: SeaHour, firstId: number, rng: () => number = Math.random): readonly SeaSighting[] {
  const passes = dealKinds(companyAt(SKY_LIFE, hour), hour, SKY_PASSES.length, rng);
  const sightings: SeaSighting[] = [];
  passes.forEach((kind, pass) => {
    const [from, to] = SKY_PASSES[pass];
    const startMs = Math.round(from + rng() * (to - from));
    const heading: 1 | -1 = rng() < 0.5 ? -1 : 1;
    const flock = kind.flock[0] + Math.floor(rng() * (kind.flock[1] - kind.flock[0] + 1));
    const height = 0.2 + rng() * 0.5;
    for (let member = 0; member < flock; member += 1) {
      sightings.push({
        id: firstId + sightings.length,
        speciesId: kind.speciesId,
        dexId: dexIdOf(kind.speciesId),
        band: 'sky',
        motion: kind.motion,
        x: heading > 0 ? -FLY_OFF : PANORAMA.width + FLY_OFF,
        // A flock strung out behind its leader, a little above or below.
        depth: Math.max(0, Math.min(1, height + (member === 0 ? 0 : (rng() - 0.5) * 0.25))),
        heading,
        phaseMs: Math.floor(rng() * 2000),
        startMs: startMs + member * Math.round(350 + rng() * 500),
      });
    }
  });
  return sightings;
}

/** How long a flyer takes to cross the sky. */
export function crossingMs(motion: SeaMotion): number {
  const speed = motion === 'flutter' ? FLY_SPEED.flutter : FLY_SPEED.glide;
  return ((PANORAMA.width + FLY_OFF * 2) / speed) * 1000;
}

/**
 * The water's line under a sighting: the near band from a little below the
 * horizon to the foot of the glass, the far a few pixels under the horizon,
 * closer together the further out, as water in perspective is; a flyer's, the
 * line across the sky it flies on.
 */
export function waterlineOf(band: SeaBand, depth: number): number {
  if (band === 'sky') {
    // Not a waterline but the line a flyer's feet are on: across the sky, clear of the horizon.
    return Math.round(18 + depth * (PANORAMA.horizon - 40));
  }
  if (band === 'far') {
    return Math.round(PANORAMA.horizon + 2 + depth * 6);
  }
  const reach = PANORAMA.height - PANORAMA.horizon - 44;
  return Math.round(PANORAMA.horizon + 12 + depth ** 1.5 * reach);
}

/** A splash or a ring on the water, as far into it as `t` (0 to 1). */
export interface SeaSplash {
  readonly kind: 'ring' | 'splash';
  readonly t: number;
  /** How big, in panorama pixels across at its widest. */
  readonly size: number;
}

/** Where a sighting is and how much of it shows, at one moment of a look. */
export interface SeaPose {
  readonly x: number;
  readonly waterline: number;
  /** How far its body is lifted clear above the waterline, in panorama pixels. */
  readonly lift: number;
  /** How much of its body is out of the water, 0 (under) to 1 (all of it). */
  readonly shown: number;
  /** Whether it is drawn facing east (front sprites face west). */
  readonly flip: boolean;
  readonly splash: SeaSplash | null;
  /** A rock under it, for a kind that sits on one. */
  readonly rock: boolean;
  /** A wake behind it, for a kind swimming the surface. */
  readonly wake: boolean;
}

/** How far in from either end of the sea a swimmer turns back. */
export const SEA_EDGE = 24;

/**
 * Where something that set off from `x` has got to, `distance` on east (west if
 * less than nothing), turning back at either end of the sea rather than
 * vanishing off one end and coming in at the other; and which way it is going.
 */
export function travel(x: number, distance: number): { readonly x: number; readonly heading: 1 | -1 } {
  const low = SEA_EDGE;
  const span = PANORAMA.width - SEA_EDGE * 2;
  const along = (((x - low + distance) % (span * 2)) + span * 2) % (span * 2);
  return along <= span ? { x: low + along, heading: distance >= 0 ? 1 : -1 } : { x: low + span * 2 - along, heading: distance >= 0 ? -1 : 1 };
}

const wrap = (x: number): number => travel(x, 0).x;
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/** How far into its cycle a sighting is at `ms` into a look, and which time round. */
function cycle(sighting: SeaSighting, ms: number, length: number): { readonly at: number; readonly round: number } {
  const total = ms + sighting.phaseMs;
  return { at: total % length, round: Math.floor(total / length) };
}

/** Pixels in the band's own scale: a far one moves and leaps half as far. */
const bandPx = (sighting: SeaSighting, px: number): number => (sighting.band === 'far' ? px / 2 : px);

export const LEAP_CYCLE_MS = 4800;
export const BOB_CYCLE_MS = 8000;
export const BREACH_CYCLE_MS = 10_000;

/** Where `sighting` is at `ms` into a look. */
export function poseAt(sighting: SeaSighting, ms: number): SeaPose {
  const waterline = waterlineOf(sighting.band, sighting.depth);
  const still = {
    x: sighting.x,
    waterline,
    lift: 0,
    shown: 0,
    flip: sighting.heading > 0,
    splash: null,
    rock: false,
    wake: false,
  };
  switch (sighting.motion) {
    case 'drift': {
      const speed = bandPx(sighting, 6) / 1000;
      const bob = Math.sin((ms + sighting.phaseMs) / 700) * 0.04;
      const swum = travel(sighting.x, sighting.heading * speed * ms);
      return { ...still, x: swum.x, flip: swum.heading > 0, shown: 0.5 + bob, wake: true };
    }
    case 'leap': {
      const { at, round } = cycle(sighting, ms, LEAP_CYCLE_MS);
      // Each leap carries it on a little: where it went in is where the next ring is.
      const went = travel(sighting.x, sighting.heading * bandPx(sighting, 10) * round);
      const x = went.x;
      if (at < 400) {
        return { ...still, x, splash: { kind: 'splash', t: at / 400, size: bandPx(sighting, 12) } };
      }
      if (at < 3600) {
        const ring = at >= 3000 ? { kind: 'ring' as const, t: (at - 3000) / 600, size: bandPx(sighting, 10) } : null;
        return { ...still, x, splash: ring };
      }
      const p = (at - 3600) / 1200;
      const leap = travel(x, went.heading * bandPx(sighting, 10) * p);
      return {
        ...still,
        x: leap.x,
        flip: leap.heading > 0,
        lift: Math.round(Math.sin(Math.PI * p) * bandPx(sighting, 16)),
        shown: clamp01(Math.min(p, 1 - p) * 5),
      };
    }
    case 'bob': {
      const { at, round } = cycle(sighting, ms, BOB_CYCLE_MS);
      const side = round % 2 === 0 ? 0 : bandPx(sighting, 10) * sighting.heading;
      const up = 0.55 + Math.sin(at / 500) * 0.05;
      const x = wrap(sighting.x + side);
      if (at < 6000) return { ...still, x, shown: up };
      if (at < 6400) return { ...still, x, shown: up * (1 - (at - 6000) / 400) };
      // Under, and up again on the other side of where it went down.
      const nextX = wrap(sighting.x + (round % 2 === 0 ? bandPx(sighting, 10) * sighting.heading : 0));
      if (at < 7600) {
        const ring = at < 6800 ? { kind: 'ring' as const, t: (at - 6400) / 400, size: bandPx(sighting, 8) } : null;
        return { ...still, x, splash: ring };
      }
      return { ...still, x: nextX, shown: 0.55 * ((at - 7600) / 400) };
    }
    case 'breach': {
      const { at } = cycle(sighting, ms, BREACH_CYCLE_MS);
      if (at < 600) return { ...still, splash: { kind: 'splash', t: at / 600, size: bandPx(sighting, 22) } };
      if (at < 7000) {
        const ring = at >= 6200 ? { kind: 'ring' as const, t: (at - 6200) / 800, size: bandPx(sighting, 18) } : null;
        return { ...still, splash: ring };
      }
      if (at < 7800) {
        const p = (at - 7000) / 800;
        return { ...still, shown: p, lift: Math.round(p * bandPx(sighting, 6)) };
      }
      if (at < 9200) {
        return { ...still, shown: 1, lift: bandPx(sighting, 6) + Math.round(Math.sin((at - 7800) / 220) * 1) };
      }
      const p = (at - 9200) / 800;
      return { ...still, shown: 1 - p, lift: Math.round((1 - p) * bandPx(sighting, 6)) };
    }
    case 'glide':
    case 'flutter': {
      // Across the sky, round after round, each the way back from the one before.
      const round = Math.floor(ms / SKY_ROUND_MS);
      const into = (ms % SKY_ROUND_MS) - sighting.startMs;
      const hidden = { ...still, x: -FLY_OFF * 4 };
      if (into < 0 || into > crossingMs(sighting.motion)) return hidden;
      const heading: 1 | -1 = round % 2 === 0 ? sighting.heading : sighting.heading === 1 ? -1 : 1;
      const speed = FLY_SPEED[sighting.motion] / 1000;
      const from = heading > 0 ? -FLY_OFF : PANORAMA.width + FLY_OFF;
      const x = from + heading * speed * into;
      const t = into + sighting.phaseMs;
      const rise = sighting.motion === 'glide' ? Math.sin(t / 900) * 2 : Math.sin(t / 170) * 1.5 + Math.sin(t / 470) * 3;
      return { ...still, x, flip: heading > 0, shown: 1, lift: Math.round(rise) };
    }
    case 'perch': {
      const step = Math.round(Math.sin((ms + sighting.phaseMs) / 900) * bandPx(sighting, 3));
      return { ...still, x: wrap(sighting.x + step), shown: 1, lift: bandPx(sighting, 3), rock: true, flip: step > 0 };
    }
    default:
      return still;
  }
}

/** Whether the glass at `zoom` can make out a sighting at all, and whether it is close enough to count. */
export function showsAt(band: SeaBand, zoom: number): boolean {
  return band !== 'far' || zoom >= FAR_SHOWS_FROM_ZOOM;
}

export function closeEnoughAt(band: SeaBand, zoom: number): boolean {
  return zoom >= BAND_ZOOM[band];
}

/**
 * How far up and down the middle of the glass goes, at `zoom`, with
 * `halfHeight` panorama pixels of the view above and below it: inside the
 * picture, except that whatever can be held at this zoom is always in reach -
 * the sky's flyers up to the picture's top, the near ones down to its foot -
 * though the glass then looks past the edge, as it does at either end. A tall
 * view, a phone held either way, has so much picture above and below the
 * middle that, kept inside, it never rose to the highest flyers nor sank to the
 * nearest swimmers, and nothing up there could be logged (the phone hunt, 7 Dec 2026).
 */
export function aimRange(zoom: number, halfHeight: number): { readonly top: number; readonly bottom: number } {
  const inside = halfHeight * 2 >= PANORAMA.height ? { top: PANORAMA.height / 2, bottom: PANORAMA.height / 2 } : { top: halfHeight, bottom: PANORAMA.height - halfHeight };
  return {
    top: closeEnoughAt('sky', zoom) ? 0 : inside.top,
    bottom: closeEnoughAt('near', zoom) ? PANORAMA.height : inside.bottom,
  };
}

/**
 * How long a sighting has been held in the glass: on while it is in the
 * middle, close enough and out of the water, and running back down twice as
 * fast while it is not, so a near miss is not lost at once.
 */
export function heldFor(previousMs: number, inSights: boolean, deltaMs: number): number {
  return inSights ? previousMs + deltaMs : Math.max(0, previousMs - deltaMs * 2);
}

/** The next zoom in from `zoom` (Z wraps round to the whole sea), or out (`by` -1, the wheel). */
export function nextZoom(zoom: TelescopeZoom, by: 1 | -1, wrapRound: boolean): TelescopeZoom {
  const index = ZOOM_STEPS.indexOf(zoom);
  const next = index + by;
  if (next >= ZOOM_STEPS.length) return wrapRound ? ZOOM_STEPS[0] : zoom;
  if (next < 0) return zoom;
  return ZOOM_STEPS[next];
}

/**
 * The camera's way down to the player and round behind them, `share` of the
 * way (0 the harbour as it is, 1 at the player's back): it comes in close as
 * it turns, the turn finishing a little after the zoom so it reads as coming
 * down and then round. `turn` is how far round behind them is, in radians.
 * `from` is the harbour's own zoom, which it starts from: 2 on a phone held
 * upright (`harbourZoom.ts`). It ends as close in wherever it started, so the
 * shot behind the player is the same shot on every screen.
 */
export const SWOOP_MS = 1100;
export const SWOOP_ZOOM = 4;

export function swoopAt(share: number, turn: number, from = 1): { readonly zoom: number; readonly rotation: number } {
  const t = clamp01(share);
  const down = 1 - (1 - clamp01(t / 0.75)) ** 3;
  const round = clamp01((t - 0.15) / 0.85);
  const easedRound = round * round * (3 - 2 * round);
  return { zoom: from + (Math.max(SWOOP_ZOOM, from) - from) * down, rotation: turn * easedRound };
}

/** How far round the camera comes to stand behind somebody facing `facing`, so where they face is up the screen. */
export function turnBehind(facing: 'up' | 'down' | 'left' | 'right'): number {
  switch (facing) {
    case 'down':
      return Math.PI;
    case 'left':
      return Math.PI / 2;
    case 'right':
      return -Math.PI / 2;
    default:
      return 0;
  }
}

/** The shot behind the player's head: the cut in, a beat, then the push to the eyepiece. */
export const BEHIND_IN_MS = 260;
export const BEHIND_HOLD_MS = 320;
export const BEHIND_PUSH_MS = 760;
/** How far the push goes in on the eyepiece. */
export const BEHIND_PUSH_ZOOM = 5;
/** The round of the glass opening and closing. */
export const LENS_IRIS_MS = 300;
/** The camera's way back up, once the eye leaves the glass. */
export const SWOOP_BACK_MS = 900;

// --- the brass round the glass ---------------------------------------------------

/** The least room either side of the glass, for the logbook at its left and the dials at its right. */
export const GUTTER_MIN = 64;

/** Where the round of the glass stands in a screen `width` wide with `room` above the keys line. */
export function lensFor(width: number, room: number): { readonly x: number; readonly y: number; readonly radius: number } {
  const radius = Math.min(Math.floor(Math.min(width, room) / 2) - 4, Math.floor((width - GUTTER_MIN * 2) / 2));
  return { x: Math.round(width / 2), y: Math.round(room / 2), radius };
}

/** The logbook's wells: a well a kind out on this look, so many across as the page has room for. */
export const LOG_PITCH = 25;
export const LOG_WELL = 22;
/** The ink strip across the logbook's head, and its red seam. */
export const LOG_HEAD = 7;

export interface LogbookLayout {
  readonly page: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  /** Each well's top-left, in the order they are filled. */
  readonly wells: readonly { readonly x: number; readonly y: number }[];
}

/**
 * The logbook page down the left of the glass: as wide as the room there,
 * `count` wells in rows on it, as tall as they take.
 */
export function logbookLayout(lens: { readonly x: number; readonly y: number; readonly radius: number }, count: number): LogbookLayout {
  const gutter = lens.x - lens.radius;
  const width = gutter - 4;
  const columns = Math.max(1, Math.floor((width - 4) / LOG_PITCH));
  const rows = Math.max(1, Math.ceil(count / columns));
  const height = LOG_HEAD + 5 + rows * LOG_PITCH;
  const x = 2;
  const y = 3;
  const inset = Math.floor((width - columns * LOG_PITCH + (LOG_PITCH - LOG_WELL)) / 2);
  const wells = Array.from({ length: count }, (_well, index) => ({
    x: x + inset + (index % columns) * LOG_PITCH,
    y: y + LOG_HEAD + 4 + Math.floor(index / columns) * LOG_PITCH,
  }));
  return { page: { x, y, width, height }, wells };
}
