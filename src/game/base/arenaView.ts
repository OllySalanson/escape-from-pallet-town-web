import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { getWorldMap, worldMapName, type WorldMapId } from '../worldMap';
import type { RestoredGame } from '../save/SaveManager';
import { CANOPY_BAND, FIGURE_BAND, TERRAIN_DEPTH } from '../world/depths';
import { districtAt } from '../world/districts';
import { poisForMap } from '../world/pois';
import type { Minimap, PaintedPicture } from '../world/minimap';
import { GAME_FONT } from '../ui/gameFont';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { drawPixelWindow } from '../ui/pixelWindow';
import { ensureTexture } from '../ui/paintedTexture';
import { NAME_PLATE_HEIGHT, NAME_PLATE_WORDS } from '../ui/namePlate';
import {
  ARENA_GLINTS,
  ARENA_TORCHES,
  FLOOR_PARALLAX,
  MIST_PARALLAX,
  PIT_MAP_CENTRE,
  PIT_TIERS,
  PODIUM_PARALLAX,
  TIER_PARALLAX,
  ditherShare,
  namePlatePlace,
  parallaxShift,
  pitFrameFor,
  pitPointOf,
  podiumHole,
  type PitFrame,
} from './arenaHall';
import { deepened } from './hallCamera';
import { cloudBanksEarned } from './harbourCloud';
import { heldOpened, pitHeld, type HeldOpening, type PitHeld } from './pitHeldCloud';
import { isPlaytestRun } from '../dev/playtestMode';
import { windowLight, type WindowLight } from './homeClock';
import { SPARSE_CELL, addSparsePicture } from './sparsePicture';
import { ARENA_PODIUM_TEXTURE, ARENA_STANDS_TEXTURE, arenaTierTexture, cellsFromMask } from './arenaStillArt';
import { ARENA_STILL_CELLS } from './generated/arenaStillCells';
import type { LiftedStep, PortalSource } from './arenaPortalView';
import { closeZooms, type PortalRegion } from './arenaPortal';
import { CHART_CELLS, chartLight, fogChart, foggedChart, paintChart, tileCells, type ChartSheet } from '../world/chart';
import { knownOnChart } from '../world/chartKnown';
import { chartSheetsFor } from '../ui/chartSheets';
import { TWINKLE_STEP_MS, isDimmed, townLights, type TownLight } from './pitClock';
import { FLARE_FRAMES, FLARE_HEIGHT, FLARE_WIDTH, RING_OF_FIRE_MS, flareAt } from './ringOfFire';
import { shareTheRim, showsThroughTheHole, type RimLanding, type RimShare } from './arenaRim';
import {
  PIT_FLOOR_SIZE,
  RING_ORIGIN,
  isGroundKnown,
  paintMist,
  calmCloudInk,
  paintedPitFloor,
  paintPodium,
  paintTier,
} from './arenaPit';

import {
  CROWD_STIRRING,
  PERSON_WIDTH,
  POSED_HEIGHT,
  STANDS_ORIGIN,
  nextStir,
  paintBanners,
  paintCrowdLayer,
  paintCrowdPerson,
  paintPosedPeople,
  paintStands,
  crowdSeats,
  seatPoint,
  seatedAt,
  type CrowdStir,
} from './arenaStands';
import {
  CrowdMotion,
  LapWatch,
  angleInHall,
  crowdShare,
  leaverTurn,
  leaversFrom,
  paperFlakes,
  type CrowdMood,
  type LapNews,
} from './arenaCrowd';
import {
  EYES_HEIGHT,
  EYES_MS,
  EYES_WIDTH,
  EYE_LOOKS,
  SHADOW_HEIGHT,
  SHADOW_PARALLAX,
  SHADOW_WIDTH,
  chooseEyeGate,
  eyesAt,
  facesTheViewer,
  gateEyes,
  nextEyesInMs,
  nextShadowInMs,
  paintEyes,
  paintWingShadow,
  shadowAt,
  shadowPassFor,
  stareAt,
  STARE_MS,
  type ShadowPass,
} from './pitLife';
import { wallGroundPicture, wallMapPicture } from './wallMap';
import type { OverviewSource } from './valeOverviewView';
import { townsOf } from './valeOverview';
import { rumourRings } from './rumourRings';
import { treasureMark } from '../treasure/treasureMark';
import { sealedQuarters } from './sealedQuarters';
import { openedDoors } from '../world/gates';
import { getWorldCharacterAppearance } from '../world/characterPresentation';
import { GIOVANNI, HUNTER_RIVALS } from '../world/hunters';
import { marksOn, markToName, REPLAY_MS, replayAt, replayRuns, trailDots, type RaidMark } from '../world/raidMemory';
import { LOST_HAUL_PIT_LINE } from '../run/lostHaul';
import { PLAYER_BANNER_AT, PLAYER_BANNER_SIZE, paintPlayerBanner } from './arenaBouts';
import { COINS_TO_WAKE_THE_EYES, COIN_PLINK_MS, coinAt } from './pitCoins';
import { HALO_FRAME, HALO_SIZES, floorLight, haloSize, mistLeft, paintLandingHalos, sixteenthsTint, stoneLight } from './pitGlow';
import { PitGlowView } from './pitGlowView';
import { shipIsDown } from './planetHeist';
import { PlanetHeistView } from './planetHeistView';

/**
 * THE RAID ARENA's pit and its fires, as the scene draws them: everything in
 * the great hall that is not a tile.
 *
 * Under the hall's tile layers, which leave a hole for it, stand the floor (the
 * map a raid would go out to, painted fresh for this save on every visit), the
 * ways in on it, the mist over it, the wall and the steps; each is a picture of
 * its own so it can slide against the rest as the player walks, further the
 * further down it is, which is what makes a picture on a floor read as a long
 * way down. Over them stand the flames.
 */

/** Below the ground layer, deepest first. */
const FLOOR_DEPTH = TERRAIN_DEPTH - 0.9;
const LIFTING_DEPTH = TERRAIN_DEPTH - 0.89;
/** How low the fires burn with somebody on the rail. */
const BREATH_FIRES = 0.28;
/** What crosses the floor goes under the marks on it: a way in is never hidden by it. */
const SHADOW_DEPTH = TERRAIN_DEPTH - 0.885;
const TOWN_LIGHT_DEPTH = TERRAIN_DEPTH - 0.884;
const MEMORY_DEPTH = TERRAIN_DEPTH - 0.882;
const LIGHT_DEPTH = TERRAIN_DEPTH - 0.88;
/** The light round a way in, under the way in's own. */
const HALO_DEPTH_UNDER_LIGHT = LIGHT_DEPTH - 0.0005;
const LOOK_DEPTH = TERRAIN_DEPTH - 0.87;
const MIST_DEPTH = TERRAIN_DEPTH - 0.85;
const PODIUM_DEPTH = TERRAIN_DEPTH - 0.8;
const EYES_DEPTH = PODIUM_DEPTH + 0.01;
/** Outside the wall, under the hall's own layers wherever the two could meet. */
const STANDS_DEPTH = TERRAIN_DEPTH - 0.1;
const CROWD_LAYER_DEPTH = TERRAIN_DEPTH - 0.095;
const CROWD_DEPTH = TERRAIN_DEPTH - 0.09;
const BANNERS_DEPTH = TERRAIN_DEPTH - 0.085;
const tierDepth = (tier: number): number => TERRAIN_DEPTH - 0.7 + (PIT_TIERS - tier) * 0.05;
/** Over the steps and under the hall's own floor, so a name in the pit never lies across the platform. */
const NAME_DEPTH = TERRAIN_DEPTH - 0.3;
/**
 * A flame, its halo and the pool of light it throws burn over everything but the
 * screen's own words. A pool has to be over the pillars' upper tiles too, or it
 * lights a pillar's foot and stops in a straight line at the tile above - and it
 * lights whoever walks through it, which a pool of light should.
 */
const POOL_DEPTH = CANOPY_BAND + 0.03;
const HALO_DEPTH = CANOPY_BAND + 0.04;
export const FLAME_DEPTH = CANOPY_BAND + 0.05;
/** What the stands throw comes down over everything but the screen's own words. */
const PAPER_DEPTH = CANOPY_BAND + 0.06;

const floorTexture = (mapId: string): string => `arena-pit-floor-${mapId}`;
const LIGHT_TEXTURE = 'arena-landing-light';
const haloTexture = (light: WindowLight): string => `arena-landing-halo-${light}`;
const LIFTING_TEXTURE = 'arena-lifting-cloud';
const MIST_TEXTURE = 'arena-mist';
/** The hall's own fire, a frame to each lick of it by number: whatever else burns in it burns with this. */
export const FLAME_TEXTURE = 'arena-flame';
const HALO_TEXTURE = 'arena-halo';
const POOL_TEXTURE = 'arena-pool';
const FLARE_TEXTURE = 'arena-flare';
const BLAZE_TEXTURE = 'arena-blaze';
const LOOK_TEXTURE = 'arena-look';
const CROWD_TEXTURE = 'arena-crowd-person';
const CROWD_LAYER_TEXTURE = 'arena-crowd-layer';
const POSED_TEXTURE = 'arena-crowd-posed';
const BANNERS_TEXTURE = 'arena-banners';
const SHADOW_TEXTURE = 'arena-pit-shadow';
const EYES_TEXTURE = 'arena-pit-eyes';

const FLAME_WIDTH = 11;
const FLAME_HEIGHT = 15;
/**
 * A torch's flame, frame by frame, a character to the pixel: red at its edge,
 * then orange, yellow and a white heart. A flame leans and licks rather than
 * pulsing, so no two frames are the same shape.
 */
const FLAME_FRAMES: readonly (readonly string[])[] = [
  [
    '.....r.....',
    '.....ro....',
    '....roo....',
    '....rooo...',
    '...roooor..',
    '...rooyor..',
    '..rooyyoor.',
    '..rooyyyor.',
    '.rooyywyoor',
    '.rooywwyyor',
    '.rooywwwyor',
    '..roywwyor.',
    '..rooyyyor.',
    '...roooor..',
    '....rrrr...',
  ],
  [
    '...........',
    '....r......',
    '....or.....',
    '...roor....',
    '...roor..r.',
    '..roooor.r.',
    '..rooyoor..',
    '.rooyyoor..',
    '.rooyyyoor.',
    '.rooywyyor.',
    '.rooywwyor.',
    '.rooywwyor.',
    '..rooyyyor.',
    '...roooor..',
    '....rrrr...',
  ],
  [
    '......r....',
    '.....ror...',
    '.....oor...',
    '....rooor..',
    '.r..rooor..',
    '.r.roooor..',
    '..rooyyoor.',
    '..rooyyoor.',
    '.rooyyyyor.',
    '.rooywyyor.',
    '.rooywwyoor',
    '.rooywwyor.',
    '..rooyyyor.',
    '...roooor..',
    '....rrrr...',
  ],
  [
    '...........',
    '.....r.....',
    '....ror....',
    '....oor....',
    '...roor....',
    '...rooor...',
    '..roooyor..',
    '..rooyyor..',
    '..rooyyoor.',
    '.rooyywyor.',
    '.rooywwyor.',
    '.rooywwyor.',
    '..rooyyyor.',
    '...roooor..',
    '....rrrr...',
  ],
];
export const FLAME_FRAME_COUNT = FLAME_FRAMES.length;

const FLAME_INKS: Readonly<Record<string, readonly [number, number, number]>> = {
  r: [216, 56, 24],
  o: [248, 136, 40],
  y: [248, 208, 72],
  w: [248, 248, 200],
};

const FLAME_STEP_MS = 95;
/** How much more than its everyday glow a torch throws at each step of a flare. */
const BLAZE_ALPHA = [0, 0.4, 0.7, 1] as const;

/** How often the nearest fire can be heard, and how near it has to be, in pixels. */
const CRACKLE_EVERY_MS = 15000;
const CRACKLE_SPREAD_MS = 25000;
const CRACKLE_REACH = 88;
/** And how often something a long way down in the pit can. */
const DEEP_SOUND_EVERY_MS = 38000;
const DEEP_SOUND_SPREAD_MS = 40000;
/** How soon eyes that could not be seen try again. */
const EYES_NOT_SEEN_RETRY_MS = 4000;

/** How far below a seat's top-left its person's bottom is: what a posed person stands on. */
const PERSON_HEIGHT_ON_SEAT = 5;

/** What each map's floor texture was last painted from. */
const floorShows = new Map<string, string>();
/** How full the house was when its layer was last painted. */
let crowdLayerShows: number | null = null;
/** The most of the crowd that can be seen on their feet at once: any more than this in view just stay sat. */
const POSED_MOST = 320;

/** How often the telescopes' brass catches the light, and the little star it makes: a pixel wider a step, then gone. */
const TELESCOPE_GLINT_EVERY_MS = 2800;
const TELESCOPE_GLINT_STEP_MS = 70;
const TELESCOPE_GLINT_REACH = [0, 1, 2, 3, 2, 1] as const;

/** The mist's two sheets: how thick each, and at each hour the colour of the air they catch the light of. */
const MIST_ALPHAS = [0.2, 0.13] as const;
const MIST_TINTS: Readonly<Record<WindowLight, number>> = { day: 0xffffff, dusk: 0xf0c8a0, night: 0x7888b8 };
/** By day the same sheet again, dark, a long way down, as the shadows of cloud on the ground. */
const CLOUD_SHADOW_ALPHA = 0.14;
const CLOUD_SHADOW_TINT = 0x182838;

const TOWN_LIGHT_WARM = 0xf8d070;
const TOWN_LIGHT_PALE = 0xf8e8b8;
const TOWN_LIGHT_GLOW = 0x806030;

/** The last raid's walk, and how far a mark's ink has faded by how many raids ago it was. */
const TRAIL_INK = 0xf0c454;
const TRAIL_SHADE = 0x201808;
const CROSS_INKS = [0xf04838, 0xc03830, 0x883028] as const;
const FLAG_INKS = [0x78e8a0, 0x58b878, 0x408858] as const;
const POLE_INK = 0xe8e0c8;
const MARK_SHADE = 0x101018;
const COIN_INK = 0xf8d870;
const COIN_SHADE = 0x584010;

/**
 * How much of the portal's cloud rolling back off the vale is its front, from
 * the open ground outward, rather than an ordered dither: the front is what
 * reads as the cloud going, and the dither keeps its edge from being a line.
 * About a step of the dither and no more: at 0.85 a fifth of the cloud's depth
 * was coming off at once, every pixel of it glinting, and the pit washed cream.
 */
const ROLL_FRONT = 0.96;

/** How a landing's light beats, and how far a light is from the mark round the one being looked at. */
const LIGHT_BEAT_MS = 520;
/**
 * The map as it stood when this page last jumped, which is what a raid's fresh
 * ground is shown lifting out of when the player comes home. Kept for the page
 * and nowhere else: a game reloaded in between simply shows the ground as it is.
 */
let lastSeenBelow: { readonly mapId: string; readonly picture: Minimap; readonly held: PitHeld | null } | null = null;

/** A round glow of one colour, its strength stepped in dithered rings, for adding over stone. */
function paintGlow(radius: number, ink: readonly [number, number, number]): PaintedPicture {
  const size = radius * 2;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const share = 1 - Math.hypot(x + 0.5 - radius, y + 0.5 - radius) / radius;
      if (share <= 0) {
        continue;
      }
      // Stepped to whole levels with a checker between, as the hall's stone is.
      const level = Math.min(3, Math.floor(share * 4 + ((x + y) % 2 === 0 ? 0.25 : 0)));
      if (level === 0) {
        continue;
      }
      const at = (y * size + x) * 4;
      data[at] = (ink[0] * level) / 3;
      data[at + 1] = (ink[1] * level) / 3;
      data[at + 2] = (ink[2] * level) / 3;
      data[at + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}

function paintFlameFrames(frames: readonly (readonly string[])[], frameWidth: number, height: number): PaintedPicture {
  const width = frameWidth * frames.length;
  const data = new Uint8ClampedArray(width * height * 4);
  frames.forEach((frame, index) =>
    frame.forEach((row, y) => {
      for (let x = 0; x < frameWidth; x += 1) {
        const ink = FLAME_INKS[row[x]];
        if (!ink) {
          continue;
        }
        const at = (y * width + index * frameWidth + x) * 4;
        data[at] = ink[0];
        data[at + 1] = ink[1];
        data[at + 2] = ink[2];
        data[at + 3] = 255;
      }
    }),
  );
  return { width, height, data };
}

/** A mark on the floor of the pit: where a raid fell or where it got out. */
function drawRaidMark(on: Phaser.GameObjects.Graphics, mark: RaidMark & { readonly age: number }, x: number, y: number): void {
  const fade = mark.age < 2 ? 0 : mark.age < 7 ? 1 : 2;
  if (mark.kind === 'fell') {
    // A cross, ringed in ink so it reads on sea, wood and cloud.
    on.fillStyle(MARK_SHADE, 1);
    on.fillRect(x - 3, y - 3, 3, 3).fillRect(x + 1, y - 3, 3, 3).fillRect(x - 1, y - 1, 3, 3).fillRect(x - 3, y + 1, 3, 3).fillRect(x + 1, y + 1, 3, 3);
    on.fillStyle(CROSS_INKS[fade], 1);
    for (const at of [-2, -1, 0, 1, 2]) {
      on.fillRect(x + at, y + at, 1, 1).fillRect(x - at, y + at, 1, 1);
    }
  } else {
    // A pole with a pennant on it.
    on.fillStyle(MARK_SHADE, 1).fillRect(x - 1, y - 6, 3, 9).fillRect(x + 1, y - 7, 5, 5);
    on.fillStyle(POLE_INK, 1).fillRect(x, y - 5, 1, 7);
    on.fillStyle(FLAG_INKS[fade], 1).fillRect(x + 1, y - 6, 4, 3);
  }
}


/**
 * What the last raid lost, seen from high up where it fell (`run/lostHaul.ts`):
 * a small gold sparkle ringed in ink, so it reads on sea, wood and cloud, drawn
 * over the cross and blinking a beat behind it.
 */
const HAUL_GLOW_ROWS = ['...k...', '..kyk..', '.kywyk.', 'kywwwyk', '.kywyk.', '..kyk..', '...k...'] as const;
const HAUL_GLOW_INKS: Readonly<Record<string, number>> = { k: MARK_SHADE, y: 0xf0b830, w: 0xfff4c0 };

function drawHaulGlow(on: Phaser.GameObjects.Graphics, x: number, y: number): void {
  HAUL_GLOW_ROWS.forEach((row, dy) =>
    [...row].forEach((ink, dx) => {
      if (ink !== '.') {
        on.fillStyle(HAUL_GLOW_INKS[ink], 1).fillRect(x + dx - 3, y + dy - 3, 1, 1);
      }
    }),
  );
}

/** A way in, seen from high up: a small steady gold light with a dark ring round it, so it reads on sea, wood and cloud. */
function paintLandingLight(): PaintedPicture {
  const rows = [
    '..kkk..',
    '.kyyyk.',
    'kyywyyk',
    'kywwwyk',
    'kyywyyk',
    '.kyyyk.',
    '..kkk..',
  ];
  const inks: Readonly<Record<string, readonly [number, number, number]>> = {
    k: [16, 16, 24],
    y: [248, 200, 64],
    w: [248, 248, 200],
  };
  const size = rows.length;
  const data = new Uint8ClampedArray(size * size * 4);
  rows.forEach((row, y) => {
    for (let x = 0; x < size; x += 1) {
      const ink = inks[row[x]];
      if (ink) {
        const at = (y * size + x) * 4;
        data[at] = ink[0];
        data[at + 1] = ink[1];
        data[at + 2] = ink[2];
        data[at + 3] = 255;
      }
    }
  });
  return { width: size, height: size, data };
}

function paintLookMark(): PaintedPicture {
  const size = 15;
  const data = new Uint8ClampedArray(size * size * 4);
  const put = (x: number, y: number, ink: readonly [number, number, number]): void => {
    const at = (y * size + x) * 4;
    data[at] = ink[0];
    data[at + 1] = ink[1];
    data[at + 2] = ink[2];
    data[at + 3] = 255;
  };
  const CREAM = [248, 240, 216] as const;
  const INK = [16, 16, 24] as const;
  // Four corners of a box, ringed in ink so it reads on sea, wood and cloud.
  for (const [cornerX, stepX] of [[1, 1], [size - 2, -1]] as const) {
    for (const [cornerY, stepY] of [[1, 1], [size - 2, -1]] as const) {
      for (let along = -1; along <= 4; along += 1) {
        for (const across of [-1, 1]) {
          put(cornerX + along * stepX, cornerY + across, INK);
          put(cornerX + across, cornerY + along * stepY, INK);
        }
        put(cornerX + along * stepX, cornerY - stepY * 0, INK);
        put(cornerX, cornerY + along * stepY, INK);
      }
    }
  }
  for (const [cornerX, stepX] of [[1, 1], [size - 2, -1]] as const) {
    for (const [cornerY, stepY] of [[1, 1], [size - 2, -1]] as const) {
      for (let along = 0; along <= 3; along += 1) {
        put(cornerX + along * stepX, cornerY, CREAM);
        put(cornerX, cornerY + along * stepY, CREAM);
      }
    }
  }
  return { width: size, height: size, data };
}

interface Fire {
  readonly angle: number;
  /** What it burns as in a flare, made only for a jump. */
  flare: Phaser.GameObjects.Image | null;
  blaze: Phaser.GameObjects.Image | null;
  readonly flame: Phaser.GameObjects.Image;
  readonly halo: Phaser.GameObjects.Image;
  readonly pool: Phaser.GameObjects.Image;
  /** Each fire has its own time, or the hall flickers as one. */
  clock: number;
  every: number;
  frame: number;
}

export class ArenaView {
  private readonly scene: Phaser.Scene;
  private readonly game: RestoredGame;
  private floor: Phaser.GameObjects.Image;
  private readonly podium: Phaser.GameObjects.Blitter;
  private readonly tiers: Phaser.GameObjects.Blitter[] = [];
  private readonly mists: Phaser.GameObjects.TileSprite[] = [];
  private readonly look: Phaser.GameObjects.Image;
  private readonly glints: Phaser.GameObjects.Graphics;
  private glintMs = 0;
  private readonly fires: Fire[] = [];
  private breathHeld = false;
  private readonly nameFrame: Phaser.GameObjects.Graphics;
  private readonly nameText: Phaser.GameObjects.Text;
  private nameShown = '';
  private lights: { readonly landing: RimLanding; readonly image: Phaser.GameObjects.Image; readonly halo: Phaser.GameObjects.Image }[] = [];
  /** The pit waking up as somebody comes to the rail (`pitGlow.ts`). */
  private readonly glow: PitGlowView;
  /** What the glow last lit the floor and the haze to, so each is told only when it changes. */
  private floorLit = 16;
  private mistLit = 1;
  private lightMs = 0;
  /** What the pit remembers (`world/raidMemory.ts`), laid on the floor, and the plate that says what a mark was. */
  private readonly memoryLayer: Phaser.GameObjects.Graphics;
  private readonly newestMark: Phaser.GameObjects.Graphics;
  /** What the last raid lost, glowing on the cross where it fell while it waits (`run/lostHaul.ts`). */
  private readonly haulGlow: Phaser.GameObjects.Graphics;
  private readonly markFrame: Phaser.GameObjects.Graphics;
  private readonly markText: Phaser.GameObjects.Text;
  private markShown: (RaidMark & { readonly age: number }) | null = null;
  /** Whether somebody is stood at the rail, looking. */
  private lookingAtRim = false;
  private picture: Minimap;
  /** The portal's cloud over this floor's map, where a raid is still held out of it (`pitHeldCloud.ts`). */
  private held: PitHeld | null;
  private walkedShare: number;
  private mapIdValue: WorldMapId;
  private frameValue: PitFrame;
  private shareValue: RimShare;
  private aimedId: string | null = null;
  /** The portal is up over the hall, with its own mark and name on the way in (`ArenaPortalView`). */
  private portalMarks = false;
  /** The portal stands over the rail, the hall dimmed under it (`coveredByThePortal`). */
  private underPortal = false;
  private lastPlayer = { x: 0, y: 0 };
  /** How far over the fence the player is leaning (`leanOver`). */
  private peekDepthValue = 0;
  /** The fire running round the hall from a jump (`ringOfFire.ts`), while it is. */
  private ringOfFire: { elapsedMs: number; readonly from: number } | null = null;
  /** The hour this visit is at: the clock is read when the hall is walked into, as a room's is. */
  private readonly light: WindowLight = windowLight(new Date());
  private readonly townLightLayer: Phaser.GameObjects.Graphics;
  private townLightsHere: readonly TownLight[] = [];
  private twinkleMs = 0;
  private twinkleBeat = 0;
  private cloudShadow: Phaser.GameObjects.TileSprite | null = null;
  /** The few of the crowd who are shifting in their seats just now: dim, and barely at all. */
  private readonly stirring: { readonly image: Phaser.GameObjects.Image; stir: CrowdStir | null; leftMs: number }[] = [];
  /** How full the house is, for this save: the people in it are this share of the seats. */
  private readonly house: number;
  /** What the crowd is doing (`arenaCrowd.ts`), and the people drawn on their feet doing it. */
  private readonly crowd = new CrowdMotion();
  private readonly lapWatch = new LapWatch();
  private lapNews: LapNews = { running: false, way: 0, quarter: false, lapMs: null };
  private readonly posed: Phaser.GameObjects.Image[] = [];
  private posedUsed = 0;
  private paper: Phaser.GameObjects.Graphics | null = null;
  /** What lives in the pit (`pitLife.ts`): when each next shows, and whatever is showing. */
  private shadowInMs = nextShadowInMs(Math.random(), true);
  private eyesInMs = nextEyesInMs(Math.random(), true);
  private shadow: { readonly image: Phaser.GameObjects.Image; readonly pass: ShadowPass; elapsedMs: number } | null = null;
  private eyes: { readonly image: Phaser.GameObjects.Image; readonly gate: number; elapsedMs: number; staringMs: number | null } | null = null;
  /** Coins in the air, and how long until each is heard (`pitCoins.ts`). */
  private coins: { readonly from: { readonly x: number; readonly y: number }; ms: number; heard: boolean; readonly image: Phaser.GameObjects.Graphics }[] = [];
  private drift = 0;
  private crackleInMs = CRACKLE_EVERY_MS;
  private hushed = false;
  private deepSoundInMs = DEEP_SOUND_EVERY_MS / 2;
  /** The old cloud over ground a raid has just walked, a little less of it each step (`liftFogFrom`). */
  private lifting: {
    readonly image: Phaser.GameObjects.Image;
    readonly texture: Phaser.Textures.CanvasTexture;
    readonly pixels: ImageData;
    /** How far through the lift each pixel goes, from 0 to 1 (`thinTheFog`). */
    readonly goneAt: Float32Array;
    readonly left: number;
    readonly top: number;
    step: number;
  } | null = null;

  private readonly still: boolean;
  /** TEAM PLANET's ship, down there until the last thing they took is home (`planetHeist.ts`). */
  private readonly heist: PlanetHeistView | null;

  public constructor(scene: Phaser.Scene, game: RestoredGame, still: boolean, mapId: WorldMapId, landings: readonly RimLanding[]) {
    this.scene = scene;
    this.game = game;
    this.still = still;
    this.mapIdValue = mapId;
    this.picture = wallMapPicture(game, mapId);
    this.held = this.heldOver(mapId);
    this.frameValue = pitFrameFor(this.picture.width, this.picture.height);
    this.walkedShare = this.shareWalked();
    this.shareValue = shareTheRim(landings, this.frameValue);
    this.floor = scene.add.image(0, 0, this.paintFloorFor(mapId, this.picture)).setOrigin(0, 0).setDepth(FLOOR_DEPTH);

    ensureTexture(scene, MIST_TEXTURE, () => paintMist());
    const hole = podiumHole();
    const mistWidth = Math.ceil(hole.rx * 2) + 96;
    const mistHeight = Math.ceil(hole.ry * 2) + 96;
    for (const [index, flipped] of [false, true].entries()) {
      const mist = scene.add
        .tileSprite(0, 0, mistWidth, mistHeight, MIST_TEXTURE)
        .setOrigin(0.5, 0.5)
        .setDepth(MIST_DEPTH)
        .setAlpha(MIST_ALPHAS[index])
        .setTint(MIST_TINTS[this.light])
        .setFlipX(flipped);
      this.mists.push((mist));
    }
    if (this.light === 'day') {
      this.cloudShadow = scene.add
        .tileSprite(0, 0, mistWidth, mistHeight, MIST_TEXTURE)
        .setOrigin(0.5, 0.5)
        .setDepth(SHADOW_DEPTH - 0.001)
        .setAlpha(CLOUD_SHADOW_ALPHA)
        .setTint(CLOUD_SHADOW_TINT);
    }
    this.townLightLayer = scene.add.graphics().setDepth(TOWN_LIGHT_DEPTH);
    this.placeTownLights();
    this.memoryLayer = scene.add.graphics().setDepth(MEMORY_DEPTH);
    this.newestMark = scene.add.graphics().setDepth(MEMORY_DEPTH + 0.0001);
    this.haulGlow = scene.add.graphics().setDepth(MEMORY_DEPTH + 0.0002);
    this.drawMemory();
    const missionsHome = cloudBanksEarned(game.raidProgress);
    this.heist = shipIsDown(missionsHome) ? new PlanetHeistView(scene, still, missionsHome) : null;

    // The podium, the rings and the stands are the boot's pictures (`arenaStillArt.ts`),
    // painted here only where a scene has not loaded them.
    const inkOf = (texture: string): readonly GridPosition[] => cellsFromMask(ARENA_STILL_CELLS[texture], SPARSE_CELL);
    ensureTexture(scene, ARENA_PODIUM_TEXTURE, paintPodium);
    this.podium = addSparsePicture(scene, ARENA_PODIUM_TEXTURE, 0, 0, PODIUM_DEPTH, inkOf(ARENA_PODIUM_TEXTURE));
    for (let tier = 0; tier < PIT_TIERS; tier += 1) {
      const texture = arenaTierTexture(tier);
      ensureTexture(scene, texture, () => paintTier(tier));
      this.tiers.push(addSparsePicture(scene, texture, 0, 0, tierDepth(tier), inkOf(texture)));
    }

    ensureTexture(scene, ARENA_STANDS_TEXTURE, paintStands);
    addSparsePicture(scene, ARENA_STANDS_TEXTURE, STANDS_ORIGIN.x, STANDS_ORIGIN.y, STANDS_DEPTH, inkOf(ARENA_STANDS_TEXTURE));
    this.house = crowdShare(game.raidProgress.raidRecord);
    if (crowdLayerShows !== this.house && scene.textures.exists(CROWD_LAYER_TEXTURE)) {
      scene.textures.remove(CROWD_LAYER_TEXTURE);
    }
    crowdLayerShows = this.house;
    ensureTexture(scene, CROWD_LAYER_TEXTURE, () => paintCrowdLayer(this.house));
    addSparsePicture(scene, CROWD_LAYER_TEXTURE, STANDS_ORIGIN.x, STANDS_ORIGIN.y, CROWD_LAYER_DEPTH);
    ensureTexture(scene, BANNERS_TEXTURE, paintBanners);
    addSparsePicture(scene, BANNERS_TEXTURE, STANDS_ORIGIN.x, STANDS_ORIGIN.y, BANNERS_DEPTH);
    if (!still) {
      ensureTexture(scene, CROWD_TEXTURE, paintCrowdPerson);
      const people = scene.textures.get(CROWD_TEXTURE);
      if (!people.has('0')) {
        for (let ink = 0; ink * PERSON_WIDTH < people.source[0].width; ink += 1) {
          people.add(String(ink), 0, ink * PERSON_WIDTH, 0, PERSON_WIDTH, people.source[0].height);
        }
      }
      for (let index = 0; index < CROWD_STIRRING; index += 1) {
        this.stirring.push({
          image: scene.add.image(0, 0, CROWD_TEXTURE, '0').setOrigin(0, 0).setDepth(CROWD_DEPTH).setVisible(false),
          stir: null,
          leftMs: Math.random() * 3000,
        });
      }
    }

    this.glints = scene.add.graphics().setDepth(PAPER_DEPTH);
    ensureTexture(scene, LOOK_TEXTURE, paintLookMark);
    this.look = (scene.add.image(0, 0, LOOK_TEXTURE).setDepth(LOOK_DEPTH).setVisible(false));
    ensureTexture(scene, LIGHT_TEXTURE, paintLandingLight);
    ensureTexture(scene, haloTexture(this.light), () => paintLandingHalos(this.light));
    const halos = scene.textures.get(haloTexture(this.light));
    if (!halos.has('0')) {
      for (let size = 0; size < HALO_SIZES; size += 1) {
        halos.add(String(size), 0, size * HALO_FRAME, 0, HALO_FRAME, HALO_FRAME);
      }
    }
    this.placeLights(landings);
    this.glow = new PitGlowView(scene, still, this.light);
    this.nameFrame = scene.add.graphics().setDepth(NAME_DEPTH).setVisible(false);
    this.nameText = scene.add
      .text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: '#f8f7dd' })
      .setDepth(NAME_DEPTH + 0.001)
      .setVisible(false);
    this.markFrame = scene.add.graphics().setDepth(NAME_DEPTH).setVisible(false);
    this.markText = scene.add
      .text(0, 0, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: '#f8f7dd' })
      .setDepth(NAME_DEPTH + 0.001)
      .setVisible(false);

    ensureTexture(scene, FLAME_TEXTURE, () => paintFlameFrames(FLAME_FRAMES, FLAME_WIDTH, FLAME_HEIGHT));
    ensureTexture(scene, HALO_TEXTURE, () => paintGlow(24, [96, 56, 16]));
    ensureTexture(scene, POOL_TEXTURE, () => paintGlow(52, [40, 24, 8]));
    const flames = scene.textures.get(FLAME_TEXTURE);
    if (!flames.has('0')) {
      FLAME_FRAMES.forEach((_frame, index) => flames.add(String(index), 0, index * FLAME_WIDTH, 0, FLAME_WIDTH, FLAME_HEIGHT));
    }
    ARENA_TORCHES.forEach((torch, index) => {
      const pool = scene.add
        .image(torch.x, torch.y + 34, POOL_TEXTURE)
        .setDepth(POOL_DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD);
      const halo = scene.add
        .image(torch.x, torch.y - 4, HALO_TEXTURE)
        .setDepth(HALO_DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD);
      const flame = scene.add
        .image(torch.x, torch.y + 2, FLAME_TEXTURE, String(index % FLAME_FRAMES.length))
        .setOrigin(0.5, 1)
        .setDepth(FLAME_DEPTH);
      this.fires.push({
        angle: angleInHall(torch),
        flare: null,
        blaze: null,
        flame,
        halo,
        pool,
        clock: (index * 37) % FLAME_STEP_MS,
        every: FLAME_STEP_MS + (index * 13) % 40,
        frame: index % FLAME_FRAMES.length,
      });
    });
  }

  /** The map at the bottom of the pit. */
  public get mapId(): WorldMapId {
    return this.mapIdValue;
  }

  public get frame(): PitFrame {
    return this.frameValue;
  }

  /** How the rim is shared out among the ways in on this map (`arenaRim.ts`). */
  public get share(): RimShare {
    return this.shareValue;
  }

  private shareWalked(): number {
    const { knownWalkable, walkable } = this.picture;
    return walkable === 0 ? 0 : knownWalkable / walkable;
  }

  /** The portal's cloud over a map as this save has it lifted: none for the explorer's walk or a maker's try, which see it all. */
  private heldOver(mapId: WorldMapId): PitHeld | null {
    return isPlaytestRun() ? null : pitHeld(mapId, cloudBanksEarned(this.game.raidProgress));
  }

  /** The floor's texture for this map, painted again only if what it shows has changed. */
  private paintFloorFor(mapId: WorldMapId, picture: Minimap): string {
    const key = floorTexture(mapId);
    // The floor is this save's, so it is painted again whenever what it shows
    // has changed - which a trip to the bench and back has not.
    const held = this.held;
    const shows = `${this.light}${held?.key ?? ''}${picture.rows.join('')}`;
    if (floorShows.get(mapId) !== shows && this.scene.textures.exists(key)) {
      this.scene.textures.remove(key);
    }
    floorShows.set(mapId, shows);
    ensureTexture(this.scene, key, () => paintedPitFloor(picture, this.light, { ground: wallGroundPicture(this.game, mapId), held }));
    return key;
  }

  /**
   * Puts another map at the bottom of the pit: a way in on a player's map has
   * come under the cursor. The vale's floor is kept, so coming back to it is
   * immediate, and a map's own floor is painted only the first time it is asked.
   */
  public showMap(mapId: WorldMapId, landings: readonly RimLanding[]): void {
    if (mapId === this.mapIdValue) {
      return;
    }
    this.mapIdValue = mapId;
    this.picture = wallMapPicture(this.game, mapId);
    this.held = this.heldOver(mapId);
    this.frameValue = pitFrameFor(this.picture.width, this.picture.height);
    this.walkedShare = this.shareWalked();
    this.shareValue = shareTheRim(landings, this.frameValue);
    this.floor.setTexture(this.paintFloorFor(mapId, this.picture));
    this.placeLights(landings);
    this.placeTownLights();
    this.drawMemory();
    this.aimedId = null;
  }

  /** A tile of the map on the floor's own picture. */
  public floorPixelOf(tile: GridPosition): { readonly x: number; readonly y: number } {
    const { scale, width, height } = this.frameValue;
    return {
      x: Math.floor((PIT_FLOOR_SIZE - width * scale) / 2 + (tile.x + 0.5) * scale),
      y: Math.floor((PIT_FLOOR_SIZE - height * scale) / 2 + (tile.y + 0.5) * scale),
    };
  }

  /** The last raid's walk and where the last dozen ended, on the floor. */
  private drawMemory(): void {
    const memory = this.game.raidProgress.raidMemory;
    const layer = this.memoryLayer;
    layer.clear();
    this.newestMark.clear();
    trailDots(memory, this.mapIdValue).forEach((tile, index) => {
      const { x, y } = this.floorPixelOf(tile);
      layer.fillStyle(TRAIL_SHADE, 1).fillRect(x, y + 1, 1, 1);
      if (index % 2 === 0) {
        layer.fillStyle(TRAIL_INK, 1).fillRect(x, y, 1, 1);
      }
    });
    for (const mark of marksOn(memory, this.mapIdValue)) {
      const { x, y } = this.floorPixelOf(mark);
      drawRaidMark(mark.age === 0 ? this.newestMark : layer, mark, x, y);
    }
    this.haulGlow.clear();
    const haul = this.haulMark();
    if (haul) {
      const { x, y } = this.floorPixelOf(haul);
      drawHaulGlow(this.haulGlow, x, y);
    }
  }

  /** The last raid's things as a mark on this map's floor, while they wait one raid there. */
  private haulMark(): (RaidMark & { readonly age: number }) | null {
    const haul = this.game.raidProgress.lostHaul;
    return haul && haul.mapId === this.mapIdValue
      ? { mapId: haul.mapId, x: haul.position.x, y: haul.position.y, kind: 'fell', line: LOST_HAUL_PIT_LINE, age: 0 }
      : null;
  }

  /** What a telescope shows (`valeOverviewView.ts`): the floor's own picture and everything laid on it. */
  public overviewSource(): OverviewSource {
    const { width, height, scale } = this.frameValue;
    ensureTexture(this.scene, SHADOW_TEXTURE, paintWingShadow);
    this.addShadowFrames();
    const memory = this.game.raidProgress.raidMemory;
    return {
      floorTexture: floorTexture(this.mapIdValue),
      mapFloor: {
        left: (PIT_FLOOR_SIZE - width * scale) / 2,
        top: (PIT_FLOOR_SIZE - height * scale) / 2,
        width: width * scale,
        height: height * scale,
      },
      scale,
      mapName: worldMapName(this.mapIdValue),
      walkedPercent: Math.round(this.walkedShare * 100),
      landings: this.shareValue.landings,
      towns: this.townsWalked(),
      townLights: this.townLightsHere,
      marks: marksOn(memory, this.mapIdValue),
      trail: trailDots(memory, this.mapIdValue),
      drawMark: drawRaidMark,
      haul: this.haulMark(),
      drawHaul: drawHaulGlow,
      placeAt: (tile) => (this.isWalked(tile) ? (districtAt(this.mapIdValue, tile)?.name ?? null) : null),
      isWalked: (tile) => this.isWalked(tile),
      cloudInk: calmCloudInk(this.light),
      light: this.light,
      // A quarter a gym holds shut lies under a heavier cloud with its badge pressed in.
      sealed: sealedQuarters(this.mapIdValue, openedDoors(this.game.raidProgress)),
      // Every rumour heard, chalked over its district on the glass: it lifts no cloud.
      rings: rumourRings(this.mapIdValue, this.game.raidProgress.rumoursHeard ?? [], {
        secretsFound: this.game.raidProgress.secretsFound ?? [],
        giftsReceived: this.game.raidProgress.giftsReceived,
      }),
      // The treasure map's X, once the chart is whole: on the spot itself.
      treasure: treasureMark(this.mapIdValue, this.game),
      textures: { light: LIGHT_TEXTURE, shadow: SHADOW_TEXTURE },
      trailInk: TRAIL_INK,
      trailShade: TRAIL_SHADE,
    };
  }

  /** What the portal shows (`arenaPortalView.ts`): this floor, its mist and its ways in, the pit seen whole. */
  public portalSource(): PortalSource {
    const { width, height, scale } = this.frameValue;
    const tint = MIST_TINTS[this.light];
    return {
      floorTexture: floorTexture(this.mapIdValue),
      mapSpan: Math.max(width, height) * scale,
      mistTexture: MIST_TEXTURE,
      mistInk: [(tint >> 16) & 0xff, (tint >> 8) & 0xff, tint & 0xff],
      landings: this.shareValue.landings.map((landing) => ({ id: landing.id, floorPixel: this.floorPixelOf(landing.tile) })),
      lightTexture: LIGHT_TEXTURE,
      lookTexture: LOOK_TEXTURE,
      lifting: () => this.liftingPatch(),
      covered: (floorPixel) => this.stillLiftingAt(floorPixel),
      replay: () => this.replayOnTheFloor(),
      chaser: () => this.chaserOnTheFloor(),
      replayFloor: () => this.replayFloor(),
      closeUp: (square, size) => this.closeUp(square, size),
    };
  }

  /**
   * How far into playing the last raid back, or null when it is not being
   * played (`BaseScene.advanceReplay`): below 0 while the portal goes down to
   * it, before the walk starts.
   */
  private replayMs: number | null = null;

  /** Plays the last raid back this far into it, or stops it. */
  public playReplay(ms: number | null): void {
    this.replayMs = ms;
  }

  /**
   * The whole of the last raid's walk, in floor pixels, while it is played
   * back, and the map's own pixels: what the portal goes down to. The hunter's
   * is not asked about: it comes in from wherever it was, off the edge if need
   * be, so a long chase never holds the view far off a short walk.
   */
  private replayFloor(): { readonly walked: PortalRegion; readonly map: PortalRegion; readonly zooms: readonly number[] } | null {
    if (this.replayMs === null) {
      return null;
    }
    const whole = replayAt(this.game.raidProgress.raidMemory, this.mapIdValue, REPLAY_MS);
    const pixels = whole ? whole.route.map((tile) => this.floorPixelOf(tile)) : [];
    if (pixels.length === 0) {
      return null;
    }
    const xs = pixels.map(({ x }) => x);
    const ys = pixels.map(({ y }) => y);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    const { width, height, scale } = this.frameValue;
    return {
      walked: { left, top, width: Math.max(...xs) - left + 1, height: Math.max(...ys) - top + 1 },
      map: { left: (PIT_FLOOR_SIZE - width * scale) / 2, top: (PIT_FLOOR_SIZE - height * scale) / 2, width: width * scale, height: height * scale },
      zooms: closeZooms(scale),
    };
  }

  /** The sheets the map is drawn from, as THE MAP reads them: asked for once, null until they come. */
  private sheets: readonly ChartSheet[] | null = null;
  private sheetsAsked = false;
  /** The last close view drawn, kept while it is the one asked for. */
  private closeUpDrawn: { readonly key: string; readonly pixels: ImageData } | null = null;

  /** Home with a raid to play back: the sheets the close view is drawn from are sent for now, so they are there when it is. */
  public prepareReplay(): void {
    if (this.sheetsAsked) {
      return;
    }
    this.sheetsAsked = true;
    chartSheetsFor(getWorldMap(this.mapIdValue).tileset.sources).then(
      (sheets) => {
        this.sheets = sheets;
      },
      () => {
        // Without them the portal stays on the pit's own floor.
      },
    );
  }

  /**
   * A square of the floor as the place itself looks close, at `size` - its own
   * tiles shrunk, in colour where it has been walked and fog where it has not,
   * as THE MAP draws it (`world/chart.ts`) - where the portal has gone down
   * to a whole number of the chart's cells to each of its pixels: four pixels
   * to the tile on the vale, or two with each the mean of four cells. Null at
   * any other closeness, and until the sheets have come.
   */
  private closeUp(square: PortalRegion, size: { readonly width: number; readonly height: number }): ImageData | null {
    const { width, height, scale } = this.frameValue;
    // The chart's cells to a floor pixel, and to each pixel of the close view.
    const cells = CHART_CELLS / scale;
    const close = size.width / square.width;
    const per = Math.round(cells / close);
    const mapLeft = (PIT_FLOOR_SIZE - width * scale) / 2;
    const mapTop = (PIT_FLOOR_SIZE - height * scale) / 2;
    const whole = [cells, square.left, square.top, mapLeft, mapTop].every(Number.isInteger);
    const even = Math.abs(cells / close - per) < 1e-6 && Math.abs(size.height / square.height - close) < 1e-6;
    if (!whole || !even || per < 1 || close < 2) {
      return null;
    }
    const key = `${square.left},${square.top},${size.width}x${size.height}`;
    if (this.closeUpDrawn?.key === key) {
      return this.closeUpDrawn.pixels;
    }
    const sheets = this.sheets;
    if (!sheets) {
      this.prepareReplay();
      return null;
    }
    // The square's first cell of the chart, and the tiles that cover it.
    const cellLeft = (square.left - mapLeft) * cells;
    const cellTop = (square.top - mapTop) * cells;
    const rect = {
      x: Math.floor(cellLeft / CHART_CELLS),
      y: Math.floor(cellTop / CHART_CELLS),
      width: Math.ceil((cellLeft + size.width * per) / CHART_CELLS) - Math.floor(cellLeft / CHART_CELLS),
      height: Math.ceil((cellTop + size.height * per) / CHART_CELLS) - Math.floor(cellTop / CHART_CELLS),
    };
    const map = getWorldMap(this.mapIdValue);
    const colour = paintChart(map, rect, tileCells(sheets));
    const known = knownOnChart(this.mapIdValue, map.width, this.game.raidProgress);
    const light = chartLight(rect, (tile) => tile.x >= 0 && tile.x < map.width && known.has(tile.y * map.width + tile.x));
    const chart = fogChart(colour, foggedChart(colour, rect), rect, light);
    const data = new Uint8ClampedArray(size.width * size.height * 4);
    const offsetX = cellLeft - rect.x * CHART_CELLS;
    const offsetY = cellTop - rect.y * CHART_CELLS;
    // Each pixel the mean of the cells it covers, as the chart's own cells are of the sheet.
    for (let y = 0; y < size.height; y += 1) {
      for (let x = 0; x < size.width; x += 1) {
        const to = (y * size.width + x) * 4;
        for (let channel = 0; channel < 3; channel += 1) {
          let sum = 0;
          for (let dy = 0; dy < per; dy += 1) {
            for (let dx = 0; dx < per; dx += 1) {
              sum += chart.data[((offsetY + y * per + dy) * chart.width + offsetX + x * per + dx) * 4 + channel];
            }
          }
          data[to + channel] = Math.round(sum / (per * per));
        }
        data[to + 3] = 255;
      }
    }
    const pixels = new ImageData(data, size.width, size.height);
    this.closeUpDrawn = { key, pixels };
    return pixels;
  }

  /** The floor as it is painted now, for the view over the player's shoulder to lay out ahead of them (`overTheShoulderView.ts`), or null until it is. */
  public floorPicture(): HTMLCanvasElement | null {
    const source = this.scene.textures.get(floorTexture(this.mapIdValue)).getSourceImage();
    return source instanceof HTMLCanvasElement ? source : null;
  }

  /** Whether the last raid can be played back on this floor: it walked here and kept the times to play it by. */
  public get hasReplay(): boolean {
    return replayAt(this.game.raidProgress.raidMemory, this.mapIdValue, 0) !== null;
  }

  /**
   * The replay as far as it has got, in floor pixels, for the portal to draw
   * (`PortalSource.replay`): the middle of each tile, and not rounded, so a
   * walker between two tiles glides through the portal's close view.
   */
  private replayOnTheFloor(): {
    readonly route: readonly (readonly { x: number; y: number }[])[];
    readonly chase: readonly (readonly { x: number; y: number }[])[];
    readonly done: boolean;
  } | null {
    if (this.replayMs === null || this.replayMs < 0) {
      return null;
    }
    const frame = replayAt(this.game.raidProgress.raidMemory, this.mapIdValue, this.replayMs);
    const { scale, width, height } = this.frameValue;
    const onFloor = (tile: { readonly x: number; readonly y: number }): { x: number; y: number } => ({
      x: (PIT_FLOOR_SIZE - width * scale) / 2 + (tile.x + 0.5) * scale,
      y: (PIT_FLOOR_SIZE - height * scale) / 2 + (tile.y + 0.5) * scale,
    });
    const drawn = (walk: readonly { readonly x: number; readonly y: number }[]) => replayRuns(walk).map((run) => run.map(onFloor));
    return frame ? { route: drawn(frame.route), chase: drawn(frame.chase), done: frame.done } : null;
  }

  /** The hunter whose walk the replay runs after the player's, as they are drawn, or null for one the raid did not name. */
  private chaserOnTheFloor(): { readonly texture: string; readonly sheetColumns: number } | null {
    const by = this.game.raidProgress.raidMemory?.chase?.by;
    const rival = [...HUNTER_RIVALS, GIOVANNI].find((each) => each.id === by);
    if (!rival) {
      return null;
    }
    const { textureKey, sheetColumns } = getWorldCharacterAppearance('npc', rival.design);
    return { texture: textureKey, sheetColumns };
  }

  /** Where the hole the floor shows through is on the screen now, for the portal to draw back from. */
  public holeOnScreen(): { readonly x: number; readonly y: number; readonly rx: number } {
    // The camera's scroll as it stands now: its view is only worked out as it draws.
    const camera = this.scene.cameras.main;
    const hole = podiumHole();
    const shift = this.podiumShift(this.lastPlayer);
    return { x: hole.x + shift.x - camera.scrollX, y: hole.y + shift.y - camera.scrollY, rx: hole.rx };
  }

  /** The pit's middle, in the hall's pixels. */
  public get pitMiddle(): { readonly x: number; readonly y: number } {
    return { x: PIT_MAP_CENTRE.x, y: PIT_MAP_CENTRE.y };
  }

  private isWalked(tile: GridPosition): boolean {
    return isGroundKnown(this.picture.rows[tile.y]?.[tile.x]);
  }

  /** The towns a telescope marks: doors standing together, on ground this save has walked. */
  private townsWalked(): readonly GridPosition[] {
    const doors = getWorldMap(this.mapIdValue)
      .warps.map((warp) => warp.source)
      .filter((door) => door.x < this.picture.width && door.y < this.picture.height);
    return townsOf(doors, (door) => this.isWalked(door));
  }

  private addShadowFrames(): void {
    const sheet = this.scene.textures.get(SHADOW_TEXTURE);
    if (!sheet.has('0')) {
      [0, 1, 2].forEach((frame) => sheet.add(String(frame), 0, frame * SHADOW_WIDTH, 0, SHADOW_WIDTH, SHADOW_HEIGHT));
    }
  }

  /** Lets the brass catch the light now and then, so what a player has come for is seen from across the hall. */
  private glintTheTelescopes(deltaMs: number): void {
    this.glintMs = (this.glintMs + deltaMs) % TELESCOPE_GLINT_EVERY_MS;
    const on = this.glints;
    on.clear();
    const step = Math.floor(this.glintMs / TELESCOPE_GLINT_STEP_MS);
    const reach = TELESCOPE_GLINT_REACH[step];
    if (reach === undefined) {
      return;
    }
    on.fillStyle(0xfff8d0, 1);
    for (const { x, y } of ARENA_GLINTS) {
      on.fillRect(x - reach, y, reach * 2 + 1, 1).fillRect(x, y - reach, 1, reach * 2 + 1);
    }
  }

  /** The player's own banner on the far wall, for going through all five rivals in a row, with their name under it. */
  public hangPlayerBanner(ladders: number, name: string): void {
    const key = `arena-player-banner-${Math.min(5, ladders)}`;
    ensureTexture(this.scene, key, () => paintPlayerBanner(ladders));
    const { x, y } = PLAYER_BANNER_AT;
    this.scene.add.image(x, y, key).setOrigin(0, 0).setDepth(FIGURE_BAND - 0.02);
    const text = this.scene.add.text(0, 0, name, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: '#f8f7dd' }).setDepth(FIGURE_BAND - 0.009);
    const width = Math.ceil(text.width) + 8;
    const left = Math.round(x + PLAYER_BANNER_SIZE.width / 2 - width / 2);
    // Over the cloth, where nothing stands in front of it.
    const top = y - NAME_PLATE_HEIGHT - 1;
    const plate = this.scene.add.graphics({ x: left, y: top }).setDepth(FIGURE_BAND - 0.01);
    drawPixelWindow(plate, { x: 0, y: 0, width, height: NAME_PLATE_HEIGHT }, { fill: 0x221d1e, border: 0xf0c454 });
    text.setPosition(left + NAME_PLATE_WORDS.x, top + NAME_PLATE_WORDS.y);
  }

  /** Whether somebody is stood at the rail, looking: the rim says what a mark was. */
  public atTheRail(looking: boolean): void {
    this.lookingAtRim = looking;
  }

  /**
   * How far the player is leaning over the fence, from 0 to 1 (`hallCamera.ts`):
   * the steps and the wall at their foot slide further apart the further in it
   * is, as a shaft does to somebody looking down it. The floor and what is
   * marked on it stay where they are, so a way in is under the same point.
   */
  public leanOver(depth: number): void {
    this.peekDepthValue = depth;
  }

  /** How far the wall at the foot of the steps slides, for how far over the fence the player is leaning. */
  private podiumAmount(): number {
    return deepened(PODIUM_PARALLAX, this.peekDepthValue);
  }

  private podiumShift(player: { readonly x: number; readonly y: number }): { readonly x: number; readonly y: number } {
    return parallaxShift(this.podiumAmount(), player);
  }

  /** Something is being read or chosen, and no torch crackles over it. */
  public hush(hushed: boolean): void {
    this.hushed = hushed;
  }

  /** The mark in view nearest somebody at the rail, on a plate of its own beside whatever else is named. */
  private nameTheMark(player: { readonly x: number; readonly y: number }): void {
    let best: (RaidMark & { readonly age: number }) | null = null;
    let point = { x: 0, y: 0 };
    // The haul first: on the cross it fell by, it is the one named. Then the
    // raid just played back (`markToName`).
    const haul = this.lookingAtRim ? this.haulMark() : null;
    if (this.lookingAtRim) {
      const view = this.scene.cameras.main.worldView;
      const seen = [...(haul ? [haul] : []), ...marksOn(this.game.raidProgress.raidMemory, this.mapIdValue)].flatMap((mark) => {
        const at = pitPointOf(mark, player, this.frameValue);
        return view.contains(at.x, at.y) && showsThroughTheHole(mark, player, this.frameValue, this.podiumAmount())
          ? [{ mark, at, away: Math.hypot(at.x - player.x, at.y - player.y) }]
          : [];
      });
      const named = markToName(seen, haul);
      if (named) {
        best = named.mark;
        point = named.at;
      }
    }
    if (best !== this.markShown && (best?.line !== this.markShown?.line || best?.kind !== this.markShown?.kind)) {
      this.markText.setText(best?.line ?? '');
      if (best) {
        const width = Math.ceil(this.markText.width) + 8;
        this.markFrame.clear();
        drawPixelWindow(this.markFrame, { x: 0, y: 0, width, height: NAME_PLATE_HEIGHT }, { fill: 0x221d1e, border: best.kind === 'fell' ? CROSS_INKS[0] : FLAG_INKS[0] });
        this.markFrame.setData('width', width);
      }
    }
    this.markShown = best;
    const view = this.scene.cameras.main.worldView;
    const plate =
      best && view.width > 0
        ? namePlatePlace(point, { width: this.markFrame.getData('width') as number, height: NAME_PLATE_HEIGHT }, view)
        : null;
    // Two plates never lie over each other. The way in's own name comes before
    // an old raid's, and gives way to what the last one lost: fallen beside
    // where they landed, the bag is what the player came to the rail for.
    const over =
      plate !== null &&
      this.nameFrame.visible &&
      Math.abs(plate.y - this.nameFrame.y) < NAME_PLATE_HEIGHT + 1 &&
      plate.x < this.nameFrame.x + (this.nameFrame.getData('width') as number) &&
      this.nameFrame.x < plate.x + (this.markFrame.getData('width') as number);
    const theirThings = best !== null && best === haul;
    if (over && theirThings) {
      this.nameFrame.setVisible(false);
      this.nameText.setVisible(false);
    }
    const clear = plate !== null && (!over || theirThings);
    this.markFrame.setVisible(clear);
    this.markText.setVisible(clear);
    if (plate && clear) {
      this.markFrame.setPosition(plate.x, plate.y);
      this.markText.setPosition(plate.x + NAME_PLATE_WORDS.x, plate.y + NAME_PLATE_WORDS.y);
    }
  }

  /** The little lights at the doors of the towns, on ground this save has walked. */
  private placeTownLights(): void {
    const map = getWorldMap(this.mapIdValue);
    const doors = (map.warps ?? []).map((warp) => warp.source);
    const pois = poisForMap(this.mapIdValue).map((poi) => poi.position);
    this.townLightsHere = townLights(this.picture, [...doors, ...pois], isGroundKnown, PIT_FLOOR_SIZE, this.light);
    this.drawTownLights();
  }

  private drawTownLights(): void {
    const layer = this.townLightLayer;
    layer.clear();
    this.townLightsHere.forEach((light, index) => {
      if (isDimmed(index, this.twinkleBeat)) {
        layer.fillStyle(TOWN_LIGHT_GLOW, 1).fillRect(light.x, light.y, 1, 1);
        return;
      }
      layer.fillStyle(TOWN_LIGHT_GLOW, 1);
      layer.fillRect(light.x - 1, light.y, 3, 1);
      layer.fillRect(light.x, light.y - 1, 1, 3);
      layer.fillStyle(light.warm ? TOWN_LIGHT_WARM : TOWN_LIGHT_PALE, 1).fillRect(light.x, light.y, 1, 1);
    });
  }

  private twinkle(deltaMs: number): void {
    if (this.townLightsHere.length === 0) {
      return;
    }
    this.twinkleMs += deltaMs;
    if (this.twinkleMs >= TWINKLE_STEP_MS) {
      this.twinkleMs = 0;
      this.twinkleBeat += 1;
      this.drawTownLights();
    }
  }

  private placeLights(landings: readonly RimLanding[]): void {
    this.lights.forEach((light) => {
      light.image.destroy();
      light.halo.destroy();
    });
    this.lights = landings.map((landing) => ({
      landing,
      image: this.scene.add.image(0, 0, LIGHT_TEXTURE).setDepth(LIGHT_DEPTH),
      halo: this.scene.add
        .image(0, 0, haloTexture(this.light), '0')
        .setDepth(HALO_DEPTH_UNDER_LIGHT)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false),
    }));
  }

  /** A frame of the hall, for somebody standing at `player` (their figure's middle, in hall pixels). */
  /**
   * @param eye Where the pit is seen from, if not from the player: a new game's
   * first look comes down to them from over the pit's middle (`hallOpening.ts`).
   * The rings, the floor and what is marked on it are slid for it; the glow, the
   * sounds and the crowd go on answering the player.
   */
  public update(
    deltaMs: number,
    player: { readonly x: number; readonly y: number },
    onTheRim = false,
    eye: { readonly x: number; readonly y: number } = player,
  ): void {
    this.lastPlayer = eye;
    this.slide(eye);
    this.glow.update(deltaMs, player, this.hushed || this.crowd.busy);
    this.wake(this.glow.glow);
    this.placeTheLights(deltaMs, eye);
    this.nameTheMark(eye);
    this.flyCoins(deltaMs);
    this.heist?.update(deltaMs, eye);
    this.newestMark.setVisible(!this.underPortal && (this.still || Math.floor(this.lightMs / LIGHT_BEAT_MS) % 4 !== 3));
    // A beat behind the cross's, so the one shows through the other's blink.
    this.haulGlow.setVisible(!this.underPortal && (this.still || Math.floor(this.lightMs / LIGHT_BEAT_MS) % 4 !== 1));
    if (this.still) {
      this.moveTheCrowd(deltaMs);
      return;
    }
    this.drift += deltaMs;
    const [slow, fast] = this.mists;
    slow.setTilePosition(Math.round(this.drift / 170), Math.round(this.drift / 420));
    fast.setTilePosition(-Math.round(this.drift / 95), Math.round(this.drift / 300));
    this.burn(deltaMs);
    this.glintTheTelescopes(deltaMs);
    this.listen(deltaMs, player);
    this.cloudShadow?.setTilePosition(Math.round(this.drift / 120), Math.round(this.drift / 260));
    this.twinkle(deltaMs);
    this.stir(deltaMs, player);
    this.shift(deltaMs);
    this.watchTheRunner(deltaMs, player, onTheRim);
    this.moveTheCrowd(deltaMs);
  }

  // --- the crowd answering ------------------------------------------------------

  /** The raid that has just come home, as the house takes it. */
  public crowdReacts(mood: CrowdMood, player: { readonly x: number; readonly y: number }): void {
    // A reduced-motion hall hears them and does not see them jump about.
    this.crowd.react(mood, angleInHall(player));
  }

  /** Somebody has waved at the stands: whoever is nearest waves back. */
  public crowdWaves(player: { readonly x: number; readonly y: number }): void {
    this.crowd.waveFrom(angleInHall(player));
  }

  /** The whole house up: a lap, and paper if it was one of honour. */
  public crowdCheersLap(player: { readonly x: number; readonly y: number }, honour: boolean): void {
    this.crowd.react(honour ? 'roar' : 'cheer', angleInHall(player));
  }

  /** What the lap being run has come to this frame, for the scene to say. */
  public get lap(): LapNews {
    return this.lapNews;
  }

  /**
   * Follows the player round the ring, and runs the band of people getting up
   * beside them on the outer floor. On the rim it only keeps the count: walking
   * that is choosing a way in, and nobody cheers somebody for choosing.
   */
  private watchTheRunner(deltaMs: number, player: { readonly x: number; readonly y: number }, onTheRim: boolean): void {
    const angle = angleInHall(player);
    this.lapNews = this.lapWatch.note(angle, deltaMs);
    if (this.lapNews.running && !onTheRim) {
      this.crowd.runBand(angle, this.lapNews.way);
      if (this.lapNews.quarter) {
        audioManager.play('crowdCheer');
      }
    } else {
      this.crowd.stopBand();
    }
  }

  private moveTheCrowd(deltaMs: number): void {
    for (const sound of this.crowd.update(deltaMs)) {
      audioManager.play(sound);
    }
    if (this.still) {
      return;
    }
    this.drawPosed();
    this.drawPaper();
  }

  private posedImage(): Phaser.GameObjects.Image | null {
    if (this.posedUsed >= POSED_MOST) {
      return null;
    }
    if (this.posedUsed === this.posed.length) {
      ensureTexture(this.scene, POSED_TEXTURE, paintPosedPeople);
      const sheet = this.scene.textures.get(POSED_TEXTURE);
      if (!sheet.has('stand0')) {
        const inks = sheet.source[0].width / PERSON_WIDTH;
        for (let ink = 0; ink < inks; ink += 1) {
          sheet.add(`stand${ink}`, 0, ink * PERSON_WIDTH, 0, PERSON_WIDTH, POSED_HEIGHT);
          sheet.add(`up${ink}`, 0, ink * PERSON_WIDTH, POSED_HEIGHT, PERSON_WIDTH, POSED_HEIGHT);
        }
      }
      this.posed.push(this.scene.add.image(0, 0, POSED_TEXTURE, 'stand0').setOrigin(0, 1).setDepth(CROWD_DEPTH));
    }
    const image = this.posed[this.posedUsed];
    this.posedUsed += 1;
    return image;
  }

  /** Everybody in view who is on their feet, drawn over where they sit. Nobody is drawn if nobody is up. */
  private drawPosed(): void {
    this.posedUsed = 0;
    if (this.crowd.busy) {
      const view = this.scene.cameras.main.worldView;
      const left = view.left - PERSON_WIDTH;
      const right = view.right + PERSON_WIDTH;
      const top = view.top - POSED_HEIGHT;
      const bottom = view.bottom + POSED_HEIGHT;
      for (const seat of seatedAt(this.house)) {
        if (seat.x < left || seat.x > right || seat.y < top || seat.y > bottom) {
          continue;
        }
        const pose = this.crowd.pose(seat);
        if (pose) {
          const image = this.posedImage();
          if (!image) {
            break;
          }
          image
            .setFrame(`${pose.pose}${seat.ink}`)
            .setPosition(seat.x, seat.y + PERSON_HEIGHT_ON_SEAT - pose.lift)
            .setVisible(true);
        }
      }
      if (this.crowd.leaving) {
        for (const seat of leaversFrom(crowdSeats(), this.house)) {
          const turn = leaverTurn(seat, this.crowd.leavingMs);
          if (turn === null) {
            continue;
          }
          const at = seatPoint(seat.row, seat.north, seat.angle + turn);
          if (at.x < left || at.x > right || at.y < top || at.y > bottom) {
            continue;
          }
          const image = this.posedImage();
          if (!image) {
            break;
          }
          image.setFrame(`stand${seat.ink}`).setPosition(at.x, at.y + PERSON_HEIGHT_ON_SEAT).setVisible(true);
        }
      }
    }
    for (let index = this.posedUsed; index < this.posed.length; index += 1) {
      this.posed[index].setVisible(false);
    }
  }

  private drawPaper(): void {
    const ms = this.crowd.paperMs;
    if (ms === null) {
      this.paper?.clear();
      return;
    }
    const camera = this.scene.cameras.main;
    this.paper ??= this.scene.add.graphics().setScrollFactor(0).setDepth(PAPER_DEPTH);
    this.paper.clear();
    for (const flake of paperFlakes(ms, camera.width, camera.height)) {
      this.paper.fillStyle(flake.ink, 1);
      this.paper.fillRect(flake.x, flake.y, flake.flat ? 2 : 1, flake.flat ? 1 : 2);
    }
  }

  /** One or two of the crowd lean over or sit up, and settle back. That is all they do. */
  private shift(deltaMs: number): void {
    const view = this.scene.cameras.main.worldView;
    for (const person of this.stirring) {
      person.leftMs -= deltaMs;
      if (person.leftMs > 0) {
        continue;
      }
      if (person.stir) {
        person.stir = null;
        person.image.setVisible(false);
        person.leftMs = 1500 + Math.random() * 6000;
        continue;
      }
      const stir = nextStir([Math.random(), Math.random(), Math.random()], (seat) => view.contains(seat.x, seat.y), seatedAt(this.house));
      if (!stir) {
        person.leftMs = 1000;
        continue;
      }
      person.stir = stir;
      person.leftMs = stir.forMs;
      person.image.setFrame(String(stir.seat.ink)).setPosition(stir.seat.x + stir.dx, stir.seat.y + stir.dy).setVisible(true);
    }
  }

  /** Now and then, something in the pit: nobody is told, and it never happens twice at once. */
  private stir(deltaMs: number, player: { readonly x: number; readonly y: number }): void {
    this.shadowInMs -= deltaMs;
    this.eyesInMs -= deltaMs;
    const view = this.scene.cameras.main.worldView;
    if (this.shadowInMs <= 0 && !this.shadow && !this.eyes) {
      this.startShadow(view);
    }
    if (this.eyesInMs <= 0 && !this.shadow && !this.eyes) {
      this.startEyes(view, player);
    }
    if (this.shadow) {
      this.shadow.elapsedMs += deltaMs;
      const at = shadowAt(this.shadow.pass, this.shadow.elapsedMs);
      if (at) {
        const shift = parallaxShift(SHADOW_PARALLAX, player);
        this.shadow.image.setPosition(at.x + shift.x, at.y + shift.y).setFrame(String(at.frame));
      } else {
        this.shadow.image.destroy();
        this.shadow = null;
      }
    }
    if (this.eyes) {
      this.eyes.elapsedMs += deltaMs;
      if (this.eyes.staringMs !== null) {
        this.eyes.staringMs += deltaMs;
        // They hold it until they have looked long enough, then go on as they would have.
        if (this.eyes.staringMs >= STARE_MS) {
          this.eyes.staringMs = null;
          this.eyes.elapsedMs = Math.max(this.eyes.elapsedMs, EYES_MS - 500);
        }
      }
      const rest = gateEyes(this.eyes.gate);
      const at = this.eyes.staringMs !== null ? stareAt(this.eyes.staringMs, Math.sign(player.x - rest.x)) : eyesAt(this.eyes.elapsedMs);
      if (at) {
        const shift = this.podiumShift(player);
        this.eyes.image
          .setPosition(rest.x + shift.x + at.shift, rest.y + shift.y)
          .setFrame(at.look);
      } else {
        this.eyes.image.destroy();
        this.eyes = null;
      }
    }
  }

  private startShadow(view: Phaser.Geom.Rectangle): void {
    ensureTexture(this.scene, SHADOW_TEXTURE, paintWingShadow);
    this.addShadowFrames();
    // Across the part of the hole on the screen, or a thing this rare is wasted.
    const hole = podiumHole();
    const seenTop = Math.max(view.top, hole.y - hole.ry);
    const seenBottom = Math.min(view.bottom, hole.y + hole.ry);
    const slid = parallaxShift(SHADOW_PARALLAX, this.lastPlayer);
    const pass = shadowPassFor((seenTop + seenBottom) / 2 - slid.y, Math.random() < 0.5);
    this.shadow = {
      image: this.scene.add.image(0, 0, SHADOW_TEXTURE, '0').setDepth(SHADOW_DEPTH).setFlipX(!pass.east),
      pass,
      elapsedMs: 0,
    };
    this.shadowInMs = nextShadowInMs(Math.random(), false);
  }

  private startEyes(view: Phaser.Geom.Rectangle, player: { readonly x: number; readonly y: number }): void {
    const shift = this.podiumShift(player);
    const gate = chooseEyeGate(
      Math.random(),
      (point) => facesTheViewer(point) && view.contains(point.x + shift.x, point.y + shift.y),
    );
    if (gate === null) {
      // Not from where they are standing: they might walk round in a moment.
      this.eyesInMs = EYES_NOT_SEEN_RETRY_MS;
      return;
    }
    ensureTexture(this.scene, EYES_TEXTURE, paintEyes);
    const sheet = this.scene.textures.get(EYES_TEXTURE);
    if (!sheet.has('open')) {
      EYE_LOOKS.forEach((look, frame) => sheet.add(look, 0, frame * EYES_WIDTH, 0, EYES_WIDTH, EYES_HEIGHT));
    }
    this.eyes = { image: this.scene.add.image(0, 0, EYES_TEXTURE, 'slit').setDepth(EYES_DEPTH), gate, elapsedMs: 0, staringMs: null };
    this.eyesInMs = EYES_MS + nextEyesInMs(Math.random(), false);
  }

  /** A coin over the rail. Whatever is looking up out of a gate looks at whoever threw it, and every so often something does. */
  public tossCoin(from: { readonly x: number; readonly y: number }, fed: number): void {
    audioManager.play('coinToss');
    this.coins.push({
      from,
      ms: 0,
      heard: false,
      image: this.scene.add.graphics().setDepth(CANOPY_BAND + 0.02).setVisible(!this.still),
    });
    if (this.eyes) {
      this.eyes.staringMs = 0;
    } else if (fed % COINS_TO_WAKE_THE_EYES === 0) {
      this.eyesInMs = Math.min(this.eyesInMs, COIN_PLINK_MS);
    }
  }

  /** Coins going over, and the plink a long time after each is out of sight. */
  private flyCoins(deltaMs: number): void {
    for (const coin of this.coins) {
      coin.ms += deltaMs;
      coin.image.clear();
      const at = coinAt(coin.ms, coin.from);
      if (at) {
        coin.image.fillStyle(COIN_SHADE, 1).fillRect(at.x, at.y + 1, at.flat ? at.size + 1 : 1, at.size);
        coin.image.fillStyle(COIN_INK, 1).fillRect(at.x, at.y, at.flat ? at.size + 1 : 1, at.size);
      }
      if (!coin.heard && coin.ms >= COIN_PLINK_MS) {
        coin.heard = true;
        audioManager.play('coinPlink');
        coin.image.destroy();
      }
    }
    this.coins = this.coins.filter((coin) => !coin.heard);
  }

  /** Whatever is in the pit is gone: the camera is about to go in, and it was never going to be seen up close. */
  private stillThePit(): void {
    this.shadow?.image.destroy();
    this.shadow = null;
    this.eyes?.image.destroy();
    this.eyes = null;
  }

  /** The hall's fires, which go on burning through everything, a jump included. */
  public burn(deltaMs: number): void {
    this.fires.forEach((fire, index) => {
      fire.clock += deltaMs;
      if (fire.clock < fire.every) {
        return;
      }
      fire.clock -= fire.every;
      // Never the same frame twice in a row, and never in order: a flame licks.
      const next = (fire.frame + 1 + Math.floor(Math.random() * (FLAME_FRAMES.length - 1))) % FLAME_FRAMES.length;
      fire.frame = next;
      fire.flame.setFrame(String(next));
      const strength = (0.7 + Math.random() * 0.3) * this.crowd.fireShare * (this.breathHeld ? BREATH_FIRES : 1);
      fire.halo.setAlpha(strength);
      fire.pool.setAlpha(strength);
      fire.flare?.setFrame(String((next + index) % FLARE_FRAMES.length));
    });
    this.runTheRingOfFire(deltaMs);
  }

  /** The whole hall holds its breath with somebody on the rail: the fires drop, whatever they were doing. */
  public holdBreath(held: boolean): void {
    this.breathHeld = held;
    for (const fire of this.fires) {
      fire.clock = fire.every;
    }
  }

  /**
   * The hall answers a jump: from the place they went over, fire runs round both
   * ways and meets at the far side. Asked for with a jump and never on the way home.
   */
  public sendOff(from: { readonly x: number; readonly y: number }): void {
    ensureTexture(this.scene, FLARE_TEXTURE, () => paintFlameFrames(FLARE_FRAMES, FLARE_WIDTH, FLARE_HEIGHT));
    ensureTexture(this.scene, BLAZE_TEXTURE, () => paintGlow(38, [168, 96, 32]));
    const sheet = this.scene.textures.get(FLARE_TEXTURE);
    if (!sheet.has('0')) {
      FLARE_FRAMES.forEach((_frame, index) => sheet.add(String(index), 0, index * FLARE_WIDTH, 0, FLARE_WIDTH, FLARE_HEIGHT));
    }
    for (const fire of this.fires) {
      fire.flare = this.scene.add
        .image(fire.flame.x, fire.flame.y, FLARE_TEXTURE, '0')
        .setOrigin(0.5, 1)
        .setDepth(FLAME_DEPTH)
        .setVisible(false);
      fire.blaze = this.scene.add
        .image(fire.halo.x, fire.halo.y, BLAZE_TEXTURE)
        .setDepth(HALO_DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setVisible(false);
    }
    this.ringOfFire = { elapsedMs: 0, from: angleInHall(from) };
  }

  private runTheRingOfFire(deltaMs: number): void {
    const ring = this.ringOfFire;
    if (!ring) {
      return;
    }
    ring.elapsedMs += deltaMs;
    const over = ring.elapsedMs >= RING_OF_FIRE_MS;
    for (const fire of this.fires) {
      const step = over ? 0 : flareAt(ring.elapsedMs, fire.angle, ring.from);
      fire.flame.setVisible(step < 2);
      fire.flare?.setVisible(step >= 2);
      fire.blaze?.setVisible(step > 0).setAlpha(BLAZE_ALPHA[step]);
    }
    if (over) {
      this.ringOfFire = null;
    }
  }

  /** The lights on the ways in, the mark round the one looked at, and its name on a plate over it. */
  private placeTheLights(deltaMs: number, player: { readonly x: number; readonly y: number }): void {
    this.lightMs += deltaMs;
    const beat = !this.still && Math.floor(this.lightMs / LIGHT_BEAT_MS) % 2 === 1;
    let aimed: { readonly x: number; readonly y: number } | null = null;
    const halo = haloSize(this.glow.glow, this.glow.breathMs, this.still);
    for (const { landing, image, halo: around } of this.lights) {
      const point = pitPointOf(landing.tile, player, this.frameValue);
      image.setPosition(Math.round(point.x), Math.round(point.y));
      // A way in under cloud still rolling back off the vale comes on as it goes.
      if (this.underPortal || this.stillLiftingAt(this.floorPixelOf(landing.tile))) {
        image.setVisible(false);
        around.setVisible(false);
        continue;
      }
      around.setVisible(halo > 0);
      if (halo > 0) {
        around.setFrame(String(halo - 1)).setPosition(Math.round(point.x), Math.round(point.y));
      }
      if (landing.id === this.aimedId) {
        aimed = showsThroughTheHole(landing.tile, player, this.frameValue, this.podiumAmount()) ? point : null;
        image.setVisible(!beat);
      } else {
        image.setVisible(true);
      }
    }
    // Not while the portal is up over the hall: it marks and names the way in
    // itself, and MILL SQUARE was said twice (the missions hunt, 6 Dec 2026).
    if (this.portalMarks) {
      aimed = null;
    }
    this.look.setVisible(aimed !== null);
    if (aimed) {
      this.look.setPosition(Math.round(aimed.x), Math.round(aimed.y));
    }
    const view = this.scene.cameras.main.worldView;
    const plate =
      aimed && this.nameShown !== '' && view.width > 0
        ? namePlatePlace(aimed, { width: this.nameFrame.getData('width') as number, height: NAME_PLATE_HEIGHT }, view)
        : null;
    this.nameFrame.setVisible(plate !== null);
    this.nameText.setVisible(plate !== null);
    if (plate) {
      this.nameFrame.setPosition(plate.x, plate.y);
      this.nameText.setPosition(plate.x + NAME_PLATE_WORDS.x, plate.y + NAME_PLATE_WORDS.y);
    }
  }

  /** Whether the portal is up over the hall and marks the way in itself, so the hall does not. */
  public marksElsewhere(portal: boolean): void {
    this.portalMarks = portal;
  }

  /**
   * Whether the portal stands over the rail, the hall dimmed to almost nothing
   * under it. The portal draws the pit's marks itself, so the hall's own go
   * while it does, as the player at the rail does: they are the brightest
   * things in the hall, and stood through the dimming as a second trail, flag
   * and light on the dark stands off the portal's side (the first session's
   * look, 9 Dec 2026, on a phone home from THE BOLTHOLE KEY).
   */
  public coveredByThePortal(covered: boolean): void {
    this.underPortal = covered;
    this.heist?.setVisible(!covered);
    for (const layer of [this.memoryLayer, this.townLightLayer, this.newestMark, this.haulGlow]) {
      layer.setVisible(!covered);
    }
    if (covered) {
      this.look.setVisible(false);
      for (const { image, halo } of this.lights) {
        image.setVisible(false);
        halo.setVisible(false);
      }
    }
  }

  /** Which way in the mark is on, and what it is called, or nothing. */
  public aimAt(landing: RimLanding | null, name: string): void {
    this.aimedId = landing?.id ?? null;
    if (name === this.nameShown) {
      return;
    }
    this.nameShown = name;
    this.nameText.setText(name);
    const width = Math.ceil(this.nameText.width) + 8;
    this.nameFrame.clear();
    drawPixelWindow(this.nameFrame, { x: 0, y: 0, width, height: NAME_PLATE_HEIGHT }, { fill: 0x221d1e, border: 0xf0c454 });
    this.nameFrame.setData('width', width);
  }

  /** Where a way in lies right now, in hall pixels, for the camera to look at. */
  public pointOfLanding(landing: RimLanding): { readonly x: number; readonly y: number } {
    return pitPointOf(landing.tile, this.lastPlayer, this.frameValue);
  }

  /** The torch nearest the player crackles now and then, and something stirs a long way down. */
  private listen(deltaMs: number, player: { readonly x: number; readonly y: number }): void {
    this.crackleInMs -= deltaMs;
    if (this.crackleInMs <= 0) {
      this.crackleInMs = CRACKLE_EVERY_MS + Math.random() * CRACKLE_SPREAD_MS;
      const heard = !this.hushed && !this.crowd.busy;
      if (heard && ARENA_TORCHES.some((torch) => Math.hypot(torch.x - player.x, torch.y - player.y) < CRACKLE_REACH)) {
        audioManager.play('torchCrackle');
      }
    }
    this.deepSoundInMs -= deltaMs;
    if (this.deepSoundInMs <= 0) {
      this.deepSoundInMs = DEEP_SOUND_EVERY_MS + Math.random() * DEEP_SOUND_SPREAD_MS;
      audioManager.play('distantHorn');
    }
  }

  /**
   * The pit as awake as the glow: its floor lit up out of its dimness and its
   * haze thinned, a step at a time, as somebody comes to the rail.
   */
  private wake(glow: number): void {
    const lit = floorLight(glow);
    if (lit !== this.floorLit) {
      this.floorLit = lit;
      this.floor.setTint(sixteenthsTint(lit));
      this.lifting?.image.setTint(sixteenthsTint(lit));
    }
    const mist = mistLeft(glow);
    if (mist !== this.mistLit) {
      this.mistLit = mist;
      this.mists.forEach((each, index) => each.setAlpha(MIST_ALPHAS[index] * mist));
    }
  }

  /** How lit the hall's stone should be, in sixteenths of its own light: a step or two down at the rail, so the hole is the bright thing. */
  public get stoneLight(): number {
    return stoneLight(this.glow.glow);
  }

  private slide(player: { readonly x: number; readonly y: number }): void {
    const floor = parallaxShift(FLOOR_PARALLAX, player);
    this.floor.setPosition(
      PIT_MAP_CENTRE.x - PIT_FLOOR_SIZE / 2 + floor.x,
      PIT_MAP_CENTRE.y - PIT_FLOOR_SIZE / 2 + floor.y,
    );
    // Only what can show through the hole, or the floor would stand out past the
    // hall's wall on whichever side the player has walked it towards.
    const podiumShift = this.podiumShift(player);
    const hole = podiumHole();
    this.floor.setCrop(
      Math.floor(hole.x + podiumShift.x - hole.rx - this.floor.x) - 2,
      Math.floor(hole.y + podiumShift.y - hole.ry - this.floor.y) - 2,
      Math.ceil(hole.rx * 2) + 4,
      Math.ceil(hole.ry * 2) + 4,
    );
    this.townLightLayer.setPosition(this.floor.x, this.floor.y);
    this.memoryLayer.setPosition(this.floor.x, this.floor.y);
    this.newestMark.setPosition(this.floor.x, this.floor.y);
    this.haulGlow.setPosition(this.floor.x, this.floor.y);
    if (this.lifting) {
      this.lifting.image.setPosition(this.floor.x + this.lifting.left, this.floor.y + this.lifting.top);
    }
    const mist = parallaxShift(MIST_PARALLAX, player);
    for (const each of this.mists) {
      each.setPosition(PIT_MAP_CENTRE.x + mist.x, PIT_MAP_CENTRE.y + mist.y);
    }
    this.cloudShadow?.setPosition(this.floor.x + PIT_FLOOR_SIZE / 2, this.floor.y + PIT_FLOOR_SIZE / 2);
    const podium = this.podiumShift(player);
    this.podium.setPosition(RING_ORIGIN.x + podium.x, RING_ORIGIN.y + podium.y);
    this.tiers.forEach((image, tier) => {
      // Leaning over the fence, the rings slide apart: the deeper, the more (`hallCamera.ts`).
      const shift = parallaxShift(deepened(TIER_PARALLAX[tier], this.peekDepthValue), player);
      image.setPosition(RING_ORIGIN.x + shift.x, RING_ORIGIN.y + shift.y);
    });
  }

  // --- a jump ------------------------------------------------------------------

  /** Going over: the portal is what is looked at now, so the pit's own lights, mark and names go. */
  public hideTheMarks(): void {
    this.look.setVisible(false);
    this.nameFrame.setVisible(false);
    this.nameText.setVisible(false);
    this.markFrame.setVisible(false);
    this.markText.setVisible(false);
    for (const { image, halo } of this.lights) {
      image.setVisible(false);
      halo.setVisible(false);
    }
    this.glow.hide();
  }

  /** Writes down what the pit shows now, for the fog a raid lifts to lift out of. */
  public rememberBelow(): void {
    lastSeenBelow = { mapId: this.mapIdValue, picture: this.picture, held: this.held };
    this.stillThePit();
  }

  // --- home again ----------------------------------------------------------------

  /**
   * Home from a raid: if it walked any ground that was under cloud when it left,
   * lays the old cloud back over that ground and starts taking it away, which the
   * portal shows (`arenaPortalView.ts`). And if a mission it brought home lifted
   * the portal's cloud off the vale (`pitHeldCloud.ts`), that cloud is laid back
   * too, and rolls back off the vale from the ground that was open, outward.
   * Hands back how much of the map was walked, and what was opened, or null when
   * there was nothing new - or nothing to compare with, after a reload.
   */
  public liftFogFromLastRaid(): {
    readonly gained: number;
    readonly opened: HeldOpening | null;
    /** Where what waits in what opened lies, on the floor's own picture (`HeldOpening.waiting`). */
    readonly waitsAt: { readonly x: number; readonly y: number } | null;
  } | null {
    const before = lastSeenBelow;
    lastSeenBelow = null;
    if (!before || before.mapId !== this.mapIdValue || this.still) {
      return null;
    }
    const size = PIT_FLOOR_SIZE;
    // What the cloud is torn onto is the same ground either side of the homecoming.
    const ground = wallGroundPicture(this.game, this.mapIdValue);
    const old = paintedPitFloor(before.picture, this.light, { ground, held: before.held });
    const fresh = paintedPitFloor(this.picture, this.light, { ground, held: this.held });
    const differs = (at: number): boolean =>
      old.data[at] !== fresh.data[at] || old.data[at + 1] !== fresh.data[at + 1] || old.data[at + 2] !== fresh.data[at + 2];
    let left = Infinity;
    let top = Infinity;
    let right = -1;
    let bottom = -1;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (differs((y * size + x) * 4)) {
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x);
          bottom = Math.max(bottom, y);
        }
      }
    }
    if (right < 0) {
      return null;
    }
    const width = right - left + 1;
    const height = bottom - top + 1;
    const texture = this.scene.textures.createCanvas(LIFTING_TEXTURE, width, height);
    if (!texture) {
      return null;
    }
    // The portal's cloud rolls back from what was open, the deepest last; the
    // old cloud over walked ground thins all at once, on an ordered dither.
    const opened = heldOpened(this.mapIdValue, before.held, this.held);
    const rolled = opened && before.held ? before.held : null;
    // Timed by the cloud over the vale itself: past its edges it goes in the last step.
    const deepest = rolled?.deepest ?? 1;
    const pixels = new ImageData(width, height);
    const goneAt = new Float32Array(width * height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const from = ((y + top) * size + x + left) * 4;
        // Only where the two pictures differ: the rest of the box is the floor already.
        if (!differs(from)) {
          continue;
        }
        const to = (y * width + x) * 4;
        pixels.data[to] = old.data[from];
        pixels.data[to + 1] = old.data[from + 1];
        pixels.data[to + 2] = old.data[from + 2];
        pixels.data[to + 3] = 255;
        const scatter = ditherShare(x + left, y + top);
        const depth = rolled ? rolled.depth(x + left, y + top) : -1;
        goneAt[y * width + x] = depth > -2 ? Math.min(0.999, (Math.max(0, depth) / deepest) * ROLL_FRONT + scatter * (1 - ROLL_FRONT)) : 1 - scatter;
      }
    }
    texture.context.putImageData(pixels, 0, 0);
    texture.refresh();
    const image = this.scene.add.image(0, 0, LIFTING_TEXTURE).setOrigin(0, 0).setDepth(LIFTING_DEPTH).setTint(sixteenthsTint(this.floorLit));
    this.lifting = { image, texture, pixels, goneAt, left, top, step: 0 };
    return {
      gained: Math.round(this.walkedShare * 100) - Math.round(oldShare(before.picture) * 100),
      opened,
      waitsAt: opened?.waiting ? this.floorPixelOf(opened.waiting.tile) : null,
    };
  }

  /** The old cloud still lying over what the last raid walked, on the floor's picture, while it lifts. */
  public liftingPatch(): { readonly pixels: ImageData; readonly left: number; readonly top: number } | null {
    return this.lifting ? { pixels: this.lifting.pixels, left: this.lifting.left, top: this.lifting.top } : null;
  }

  /** Whether a pixel of the floor is still under cloud that is lifting: a way in there stays dark until it has gone. */
  public stillLiftingAt(point: { readonly x: number; readonly y: number }): boolean {
    const lifting = this.lifting;
    if (!lifting) {
      return false;
    }
    const x = Math.floor(point.x) - lifting.left;
    const y = Math.floor(point.y) - lifting.top;
    return x >= 0 && y >= 0 && x < lifting.pixels.width && y < lifting.pixels.height && lifting.pixels.data[(y * lifting.pixels.width + x) * 4 + 3] !== 0;
  }

  /**
   * Takes the next step of the old cloud away: each pixel goes at its own
   * share of the way through (`goneAt`), on an ordered dither where the cloud
   * thins as a whole, and from the open ground outward where it rolls back.
   * Hands back the pixels it took, null if there was no step left to take.
   */
  public thinTheFog(steps: number): LiftedStep | null {
    const lifting = this.lifting;
    if (!lifting || lifting.step >= steps) {
      return null;
    }
    lifting.step += 1;
    const { pixels, goneAt } = lifting;
    const through = lifting.step / steps;
    // The last step takes whatever is left, as the cloud being done with is the floor showing whole.
    const last = lifting.step >= steps;
    const cleared: number[] = [];
    for (let at = 0; at < goneAt.length; at += 1) {
      if (pixels.data[at * 4 + 3] !== 0 && (last || goneAt[at] < through)) {
        pixels.data[at * 4 + 3] = 0;
        cleared.push(at);
      }
    }
    const lifted = { left: lifting.left, top: lifting.top, width: pixels.width, cleared: Uint32Array.from(cleared) };
    if (last) {
      this.endFog();
    } else {
      lifting.texture.context.putImageData(pixels, 0, 0);
      lifting.texture.refresh();
    }
    // What the step took away, for the portal to lay on the floor it has already read (`ArenaPortalView.refreshFloor`).
    return lifted;
  }

  /**
   * Takes whatever is left of the old cloud at once, for a lift cut short, and
   * hands back what it took as `thinTheFog`'s last step does, for the portal's
   * floor to lose it too. Null if no cloud was lifting.
   */
  public liftTheRest(): LiftedStep | null {
    // The next step, taken as the last.
    return this.lifting ? this.thinTheFog(this.lifting.step + 1) : null;
  }

  /** Done with the old cloud: the floor is the floor. */
  public endFog(): void {
    if (!this.lifting) {
      return;
    }
    this.lifting.image.destroy();
    this.scene.textures.remove(LIFTING_TEXTURE);
    this.lifting = null;
  }

  /** A new game's first look is `ms` in, and TEAM PLANET as far on their way (`planetHeist.ts`). */
  public heistReaches(ms: number): void {
    this.heist?.reach(ms);
  }

  public destroy(): void {
    this.endFog();
  }
}

/** How much of a map a picture of it says has been walked. */
function oldShare(picture: Minimap): number {
  return picture.walkable === 0 ? 0 : picture.knownWalkable / picture.walkable;
}

