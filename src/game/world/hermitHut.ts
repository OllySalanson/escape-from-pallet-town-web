import type { GridPosition } from '../movement/gridMovement';
import type { WorldMapDefinition, WorldMapId } from '../worldMap';
import type { StandoffGround } from './planetStandoff';

/**
 * MAUD's LIBRARY BOOK, which HERMIT BRACKEN borrowed forty years ago and never brought
 * back: **his house is standing on it.**
 *
 * It lay in the grass of his glade, and he stood three steps off it selling directions
 * and never turned his head. Now the hut is up on a stone at one corner and on the book
 * at the other, there is a lamp on behind the door, and somebody in there is singing.
 * Pull it out, and the hut drops, and the whole front of it comes off its hinges and
 * down on top of you - and you are stood where the doorway was, without a scratch. And
 * there he is, in the bath, with a duck. He is still singing. He came out here to get
 * away from people.
 *
 * He sees you. He looks at you for exactly as long as you go on standing there reading
 * about a book, and then the curtain comes across.
 *
 * Nothing waits for any of it: it goes on behind the box that says what was found, and
 * whoever reads nothing walks off from it. On every other raid he is out by his hut as
 * he always was, and the hut has been put back up.
 *
 * Where it is and what moves when is here; `hermitHutView.ts` draws it.
 */
export const HERMIT_HUT_ERRAND = 'library-book';
/** HERMIT BRACKEN, by the first thing he says: a person on a map is not written down by name. */
export const HERMIT_SAYS = 'I came out here to get away from people';
export const HERMIT_HUT_TEXTURE = 'hermitHut';
export const HERMIT_HUT_PATH = 'assets/hermit-hut.png';
/** `scripts/draw-hermit-hut.mjs`, and how far in from the corner of a cell the hut's own tiles are. */
export const HERMIT_HUT_CELL = { frameWidth: 48, frameHeight: 56 } as const;
export const HUT_IN_CELL = 8;
/** In a cell of the falling front, the row its foot is along the top of. */
export const HINGE_IN_CELL = 13;
export const HUT_WIDE = 2;
export const HUT_HIGH = 3;

export interface HermitHut {
  readonly mapId: WorldMapId;
  /** The top left of the hut's tiles. */
  readonly position: GridPosition;
  /** Where the book is had from: in front of the corner that is stood on it. */
  readonly start: GridPosition;
  /** Whose hut it is, who is not outside it. */
  readonly hermit: string;
}

/** Asked of the hut: with him singing in it, and after. */
export const OCCUPIED = 'Occupied!';
export const HUT_SAYS = ['Somebody is singing in there.'] as const;
export const HUT_AFTER = [OCCUPIED] as const;
export const SONGS = ['La la la!', 'La la LAAA!'] as const;

export const hutTiles = ({ x, y }: GridPosition): GridPosition[] =>
  Array.from({ length: HUT_WIDE * HUT_HIGH }, (_each, at) => ({ x: x + (at % HUT_WIDE), y: y + Math.floor(at / HUT_WIDE) }));

/** He stands at the right hand side of his door, one row up from the front of it. */
const FROM_HIM = { x: -2, y: -2 } as const;

/**
 * Where the hut and the book are: undefined where there is no hermit, or somebody or
 * something is stood in front of his door, and then it lies in the grass as it always did.
 */
export function hutSeat(map: Pick<WorldMapDefinition, 'entities' | 'collision'>, thing: GridPosition, ground: Pick<StandoffGround, 'open'>): Omit<HermitHut, 'mapId'> | undefined {
  const him = map.entities.find(({ dialogLines }) => dialogLines[0]?.startsWith(HERMIT_SAYS));
  if (!him) {
    return undefined;
  }
  const position = { x: him.position.x + FROM_HIM.x, y: him.position.y + FROM_HIM.y };
  const start = { x: position.x + HUT_WIDE - 1, y: position.y + HUT_HIGH };
  const stands = hutTiles(position).every(({ x, y }) => map.collision[y]?.[x] === true);
  const isFree = ground.open(start) || (start.x === thing.x && start.y === thing.y);
  return stands && isFree ? { position, start, hermit: him.id } : undefined;
}

// -- what moves when, from the book coming out from under it ----------------------

/** It drops at that corner; the front starts to come away; it goes; and it is down. */
export const DROPS_AT_MS = 40;
export const COMES_AWAY_AT_MS = 260;
export const GOES_AT_MS = 420;
export const DOWN_AT_MS = 560;
/** He gets to the end of the line, opens his eyes, and there is no wall. */
export const SEES_YOU_AT_MS = 1_060;
/** However quickly it is all read, he is looked at for this long. */
export const CURTAIN_AT_MS = 1_760;
/** Across, and what he has to say about it, from the curtain starting. */
export const ACROSS_AT_MS = 210;
export const SAYS_FOR_MS = 1_500;

export const HUT_FRAMES = {
  stood: 0,
  dropped: 1,
  comingAway: 2,
  halfOver: 3,
  open: 4,
  lamp: { stood: 5, dropped: 6, comingAway: 7 },
  singing: [8, 9],
  sees: 10,
  curtain: [11, 12, 13],
  falling: { edge: 14, over: 15, down: 16 },
} as const;

export interface HutNow {
  readonly hut: number;
  /** The lamp, or the room, over the hut and over the dark. */
  readonly within: number | null;
  /** The front of it on its way over, and once it is down. */
  readonly front: number | null;
}

const SCRUBS_MS = 180;
const scrubbing = (ms: number): number => HUT_FRAMES.singing[Math.floor(Math.max(0, ms) / SCRUBS_MS) % 2];

/** What is drawn `ms` after the book came out, and `shutMs` after the curtain started across, if it has. */
export function hutAt(ms: number, shutMs: number | null): HutNow {
  const { lamp, curtain, falling } = HUT_FRAMES;
  if (ms < DROPS_AT_MS) {
    return { hut: HUT_FRAMES.stood, within: lamp.stood, front: null };
  }
  if (ms < COMES_AWAY_AT_MS) {
    return { hut: HUT_FRAMES.dropped, within: lamp.dropped, front: null };
  }
  if (ms < GOES_AT_MS) {
    return { hut: HUT_FRAMES.comingAway, within: lamp.comingAway, front: null };
  }
  if (ms < DOWN_AT_MS) {
    const share = (ms - GOES_AT_MS) / (DOWN_AT_MS - GOES_AT_MS);
    return share < 0.4
      ? { hut: HUT_FRAMES.halfOver, within: null, front: null }
      : { hut: HUT_FRAMES.open, within: scrubbing(ms), front: share < 0.7 ? falling.edge : falling.over };
  }
  const within = shutMs !== null ? curtain[Math.min(curtain.length - 1, Math.floor((shutMs * curtain.length) / ACROSS_AT_MS))] : ms < SEES_YOU_AT_MS ? scrubbing(ms) : HUT_FRAMES.sees;
  return { hut: HUT_FRAMES.open, within, front: falling.down };
}

/**
 * How far to the right of the middle of the hut the front comes down, in pixels: on
 * whoever is stood before it, so it is the doorway that comes down on them - and
 * clear of anybody who had the book out from round the side.
 */
export function landsAcross(hut: Pick<HermitHut, 'position'>, player: GridPosition, tile: number): number {
  const off = (player.x + 0.5 - (hut.position.x + HUT_WIDE / 2)) * tile;
  const before = player.y >= hut.position.y + HUT_HIGH && player.y <= hut.position.y + HUT_HIGH + 1;
  return !before ? 0 : Math.abs(off) <= tile / 2 ? off : off < 0 ? tile / 2 : -tile / 2;
}

// -- dust and soap ----------------------------------------------------------------

export interface Blob {
  /** From the middle of the foot of the hut's front, in whole pixels. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

const DUST_MS = 460;
const PUFFS = 14;
/** The dust it comes down in, out from under all three sides of it, `ms` after it is down. */
export function dustAt(ms: number): readonly Blob[] {
  if (ms < 0 || ms >= DUST_MS) {
    return [];
  }
  const share = ms / DUST_MS;
  const out = 1 - (1 - share) ** 2;
  return Array.from({ length: PUFFS }, (_each, index) => {
    // Down the left of it, along the end of it and up the right.
    const along = (index + 0.5) / PUFFS;
    const angle = Math.PI * (1 - along);
    const far = 1 + out * (0.42 + (index % 3) * 0.09);
    return {
      x: Math.round(Math.cos(angle) * 20 * far),
      y: Math.round(6 + Math.sin(angle) * 30 * far - out * 4),
      size: Math.max(1, Math.round((index % 2 === 0 ? 7 : 5) * (1 - share * share))),
    };
  });
}

const RISES_MS = 2_600;
const SOAP = 5;
/** Bubbles, out of the door and the window while he is in there with the lamp on, `ms` in. */
export function soapAt(ms: number): readonly Blob[] {
  return Array.from({ length: SOAP }, (_each, index) => {
    const share = (ms / RISES_MS + index / SOAP) % 1;
    const side = index % 2 === 0 ? -1 : 1;
    return {
      x: Math.round(side * (3 + share * 13) + Math.sin(share * 9 + index * 2) * 3),
      y: Math.round(-12 - share * 44),
      // Bigger as they go, and then they are not there.
      size: share < 0.12 ? 2 : share < 0.9 ? 3 + (index % 3) : 0,
    };
  }).filter(({ size }) => size > 0);
}
