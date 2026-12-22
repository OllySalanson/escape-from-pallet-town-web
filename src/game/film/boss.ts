import { CAT_EYES, catsEyes, DARK, FINGER, floorUnder, fromBehind, fromInFront, glint, HIM, laySquashed, outsideThe, rimLit, RING_SPEED, ringCrumbs, ringGoesBy, ringRiders, roomRound, shutter, wallLights, windowOn } from './bossRoom';
import type { Film, FilmPainter, FilmSetting } from './film';
import { letterbox, sayInBox } from './letters';
import { PIKACHU_SHEET } from './loot';
import { clamp, easeIn, easeOut, flash, lay, share, smooth } from './pixels';
import { THINGS_TAKEN } from '../base/planetHeist';

/**
 * Whoever is behind TEAM PLANET, seen once: inside the ship, at a round window
 * its own ring slides past, with a cat. The town's things go by on the ring,
 * and then a piece of it that is not there any more. His chair comes round, and
 * there is no more of his face from the front than there was from the back. The
 * window shuts like an eye, and the last thing left is the cat's two.
 *
 * It says that bringing things home is felt up there, and that he is enjoying
 * it. It says no name, because nobody in the harbour knows it either.
 */

const LINES = [
  { said: '???: Somebody is picking my ring apart.', from: 900, to: 3250 },
  { said: '???: Good. I was getting bored.', from: 3950, to: 5450 },
] as const;
/** The bitten-out piece goes by the middle of the window as he says so. */
const GAP_PASSES = 2050;
/** How far it is from the middle of what is gone to what is left. */
const GAP_HALF = 34;
const TURNS = [3280, 3900] as const;
const EYES_OPEN = 3800;
const SHUTS = [5080, 5500] as const;
/** The cat's two and nothing else, for as long as a held breath: something big has happened, and nobody says a word. */
const EYES_BLINK = [6160, 6260] as const;
const EYES_GO = 6680;

export const BOSS_MS = 6850;

/** What the film is told: the icons still up there, for a ring that has lost what this save has brought home. */
export interface BossTold {
  readonly stillTaken: readonly string[];
}

export const BOSS: Film<BossTold> = {
  id: 'boss',
  lengthMs: BOSS_MS,
  needs: [...THINGS_TAKEN.map(({ icon }) => ({ kind: 'icon', name: icon }) as const), PIKACHU_SHEET],
  sounds: [
    { atMs: 100, effect: 'planetLooms' },
    { atMs: 900, effect: 'textAdvance' },
    { atMs: 3280, effect: 'spin' },
    { atMs: 3950, effect: 'textAdvance' },
    { atMs: 5080, effect: 'barrierLifts' },
    { atMs: 5480, effect: 'landThud' },
  ],
  // Theirs, shut in with him.
  music: () => [
    { atMs: 0, theme: 'teamPlanet' },
    { atMs: SHUTS[0], theme: null },
  ],
  words: LINES.map(({ said }) => said),
  endsIn: 'black',
  still: { atMs: 2700, holdMs: 2600 },
  open: openBoss,
};

function openBoss({ width, height, sheet }: FilmSetting, told: BossTold): FilmPainter {
  const window = windowOn(width, height);
  const { radius } = window;
  const outside = outsideThe(window, width, height);
  const room = roomRound(width, height, window, true);
  const unlit = roomRound(width, height, window, false);
  const back = rimLit(fromBehind());
  const inFront = fromInFront();
  const front = rimLit(inFront);
  const floor = floorUnder(window);
  // His chair on the floor where there is floor to be seen, and as high as the box leaves him where there is not.
  const seat = { x: window.x, y: Math.max(Math.round(window.y - Math.max(20, radius * 0.24)), floor + 12 - HIM.height) };
  /** Over his head, so the piece that is gone is seen to go by. */
  const ringY = window.y - Math.round(radius * 0.54);

  // --- what is on the ring, and the piece of it that is gone
  const riders = ringRiders(sheet, told?.stillTaken);
  /** Where on the ring each rides, from the middle of the gap: ahead of it and behind it. */
  const spots = [96, 150, 208, 262, -88, -142, -196, -250].map((from, index) => ({ from, picture: riders[index % riders.length], scale: index === 0 ? 1.35 : 1.5 }));
  const pieces = [{ from: -Infinity, to: -GAP_HALF }, { from: GAP_HALF, to: Infinity }];

  return (screen, ms) => {
    outside(screen, ms);
    const along = ((ms - GAP_PASSES) * RING_SPEED) / 1000;
    ringGoesBy(screen, { x: window.x, y: ringY, radius, ms, along, pieces, spots });
    ringCrumbs(screen, window.x + along, ringY, GAP_HALF - 1, ms);
    lay(screen, ms < SHUTS[1] - 120 ? room : unlit, 0, 0);

    const shut = easeIn(share(ms, ...SHUTS));
    if (shut > 0) {
      shutter(screen, window, shut);
    }

    // --- him, and the cat
    const rise = Math.round((1 - easeOut(share(ms, 0, 1100))) * 46);
    const turning = share(ms, ...TURNS);
    const round = Math.cos(smooth(turning) * Math.PI);
    // With the window shut there is no light behind him, and he is only a darker dark.
    const seen = round >= 0 ? back : ms >= SHUTS[1] ? inFront : front;
    const y = seat.y + rise + Math.round(Math.sin(ms / 640));
    laySquashed(screen, seen, seat.x, y, Math.max(0.16, Math.abs(round)));
    flash(screen, DARK, share(ms, SHUTS[1] - 60, SHUTS[1] + 160));
    if (round < 0) {
      const blinks = (ms > 4640 && ms < 4730) || (ms > EYES_BLINK[0] && ms < EYES_BLINK[1]);
      const open = clamp((ms - EYES_OPEN) / 90) * (blinks ? 0 : 1);
      const gone = clamp((ms - EYES_GO) / 90);
      catsEyes(screen, seat.x - round * CAT_EYES.x, y + CAT_EYES.y, open * (1 - gone), ms > SHUTS[0]);
      // The ring on his own finger, as the light finds it.
      if (ms < SHUTS[1]) {
        glint(screen, seat.x - round * FINGER.x, y + FINGER.y, share(ms, 4180, 4620));
      }
    }
    if (ms < SHUTS[1]) {
      wallLights(screen, window, ms);
    }
    for (const { said, from, to } of LINES) {
      if (ms >= from && ms < to) {
        sayInBox(screen, said, ms - from);
      }
    }
    letterbox(screen, 1);
    flash(screen, DARK, 1 - share(ms, 0, 450));
  };
}
