import { shineStrength } from '../ui/titleScenery';
import { DUSK_CLOUD, pour } from './cloud';
import { standPerson, stepping } from './figures';
import type { FilmPainter, FilmSetting, FilmSheet } from './film';
import { LETTERBOX, letterbox, sayInBox, sayInBubble } from './letters';
import { STREET_THINGS } from './loot';
import { bar, blank, chance, clamp, easeIn, easeOut, flash, glow, ink, lay, layTurned, lerp, overshoot, shake, share, smooth, type Picture } from './pixels';
import { drawBeam, drawShip } from './planetShip';
import { dust, layLetters, N_LEANS, N_STANDS_UP, openSign, TITLE_SHEETS, type Letter } from './titleShot';

/**
 * PLANET TOWN is turned back into PALLET TOWN: the robbery's own first shot
 * (`titleShot.ts`), the other way about.
 *
 * Their ring is gone and all they have to show for it is the L. So he has them
 * put the light on the whole town at once, and nothing in it will come loose
 * but the one thing they hammered in themselves. It goes up their own light,
 * and that is the end of TEAM PLANET.
 */

/** The moments of it. */
const SHE_SAYS = [450, 2050] as const;
const HE_SAYS = [2200, 3480] as const;
/** The ship gets itself over the name. */
const SETTLES = [3440, 3800] as const;
const LIGHT_ON = 3700;
/** The N works loose, and then is not there any more. */
const WORKS_LOOSE = 3950;
const POPS = 4850;
export const HITS = 5070;
/** Everything stands still for the blow. */
const HELD_MS = 110;
const THEY_GO = [5420, 6420] as const;
const THEY_SAY = [5560, 6420] as const;
/** The L she had hold of comes down where it belongs, and the A goes back over it. */
const L_FALLS = [5750, 6560] as const;
const A_HOPS = [6640, 7060] as const;
/** The name goes back up to where the title has it, and the light runs along it. */
export const HOMES = [7060, 7560] as const;
const SHINES = [7420, 8250] as const;

export const SIGN_SHOT_MS = 8500;
export const SIGN_WORDS = ['At least we took the L!', '???: Then take the WHOLE TOWN.', 'LEAVING ORBIT!'] as const;
export const SIGN_SHEETS: readonly FilmSheet[] = TITLE_SHEETS;
export const SIGN_SOUNDS = [
  { atMs: 120, effect: 'planetHums' },
  { atMs: SHE_SAYS[0], effect: 'textAdvance' },
  { atMs: 1660, effect: 'planetHums' },
  { atMs: HE_SAYS[0], effect: 'textAdvance' },
  { atMs: 3180, effect: 'planetHums' },
  { atMs: LIGHT_ON - 60, effect: 'planetLights' },
  { atMs: LIGHT_ON + 250, effect: 'planetBeam' },
  { atMs: POPS, effect: 'ledgeHop' },
  { atMs: HITS, effect: 'ringSnap' },
  { atMs: HITS + HELD_MS + 60, effect: 'landThud' },
  { atMs: THEY_GO[0], effect: 'leavingOrbit' },
  { atMs: L_FALLS[1], effect: 'landThud' },
  { atMs: A_HOPS[0], effect: 'ledgeHop' },
  { atMs: A_HOPS[1], effect: 'landThud' },
  { atMs: SHINES[0], effect: 'lightsHome' },
] as const;

const WHITE = ink('#fffaf0');
const DARK = ink('#05040b');
const SPARK = ['#c89020', '#f8d030', '#fff4a8'].map(ink);

export function openSignShot(setting: FilmSetting): FilmPainter {
  const { width, height, sheet } = setting;
  const { street, overline, nameX, nameY: homeY, height: nameTall, letters, n, aNow, lNow, shoved } = openSign(setting, 20_000, SIGN_SHOT_MS);
  const him = sheet({ kind: 'person', design: 'planet-grunt' });
  const her = sheet({ kind: 'person', design: 'planet-grunt-woman' });
  const spare = letters[3];
  const wide = (letter: Letter): number => letter.coats[0].width;
  const upright = height > width;

  // The two of them and what they say have to fit over the ship, and the name under it.
  const radius = Math.round(Math.min(58, width * 0.155, height * 0.15));
  const said = { x: Math.round(width / 2), y: Math.max(58 + radius, Math.round(height * 0.24)) };
  const over = { x: said.x, y: Math.max(34 + radius, said.y - 26) };
  const sunkY = Math.round(upright ? height * 0.58 : Math.min(height * 0.72, height - nameTall - 26));
  const talkY = Math.min(sunkY, said.y + radius + 18);
  const off = { x: Math.round(width * 0.86), y: LETTERBOX + Math.round(height * 0.07) };
  const things = Array.from({ length: 18 }, (_thing, index) => ({
    picture: STREET_THINGS[index % STREET_THINGS.length],
    x: width * (0.03 + chance(index, 171) * 0.94),
    y: lerp(sunkY + 20, height + 6, chance(index, 172)),
    reach: 5 + chance(index, 173) * 12,
  }));
  const lit = blank(width, nameTall + 24);

  return (screen, ms) => {
    // The blow holds everything for a moment.
    const now = ms < HITS ? ms : Math.max(HITS, ms - HELD_MS);
    const straining = ms >= LIGHT_ON && ms < HITS + HELD_MS;
    const blow = shake(ms, HITS + HELD_MS, HITS + HELD_MS + 420, 8);
    const home = shake(ms, L_FALLS[1], L_FALLS[1] + 280, 6);
    const tick = shake(ms, A_HOPS[1], A_HOPS[1] + 140, 3);
    const rattle = straining ? (Math.floor(ms / 40) % 2 === 0 ? 1 : -1) * Math.round(share(ms, LIGHT_ON, POPS) * 1.6) : 0;
    const jolt = { x: blow.x + home.x + tick.x + rattle, y: blow.y + home.y + tick.y };

    const town = street(ms);
    lay(screen, { ...town, solid: true }, 0, 0);
    if (jolt.x !== 0 || jolt.y !== 0) {
      lay(screen, town, jolt.x, jolt.y);
    }

    // The last of their cloud, and then a clear sky.
    const blown = share(ms, HITS + HELD_MS, THEY_GO[1]);
    if (blown < 1) {
      pour(screen, {
        ms: ms + easeIn(blown) * 2600,
        eye: { x: 0, y: easeIn(blown) * 300 },
        cover: (_x, y) => 0.26 * (1 - blown) * clamp((height - y) / 40),
        colours: DUSK_CLOUD,
      });
    }

    // --- the ship, with nothing round it
    const settled = smooth(share(ms, ...SETTLES));
    const going = share(ms, ...THEY_GO);
    const hurt = now - HITS;
    const reel = hurt > 0 ? { x: Math.sin(hurt / 34) * 9 * (1 - going), y: -Math.sin(clamp(hurt / 300) * Math.PI) * 10 } : { x: 0, y: 0 };
    const bob = Math.sin(now / 420) * 1.6;
    const away = easeIn(going);
    // Out and round before it is gone, so it is thrown and has not left.
    const ship = {
      x: lerp(lerp(said.x, over.x, settled) + reel.x, off.x, away) - Math.sin(going * Math.PI) * width * 0.34,
      y: lerp(lerp(said.y, over.y, settled) + reel.y + bob, off.y, away) + Math.sin(going * Math.PI) * height * 0.1,
      radius: Math.max(2, Math.round(lerp(radius, 2, easeOut(going)))),
    };
    const power = ms < LIGHT_ON ? 0.55 + (chance(Math.floor(ms / 110), 174) > 0.8 ? -0.3 : 0) : ms < HITS ? 1.75 : hurt < 420 ? (chance(Math.floor(hurt / 50), 175) > 0.6 ? 0.7 : 0.05) : 0.08;
    const belly = { x: ship.x + jolt.x * 0.4, y: ship.y + radius * 0.55 };

    const nameY = Math.round(lerp(lerp(talkY, sunkY, settled), homeY, smooth(share(ms, ...HOMES)))) + jolt.y;
    const at = (x: number): number => nameX + x + jolt.x;
    const pull = straining ? share(ms, LIGHT_ON + 80, POPS) : 0;

    if (straining) {
      const shines = share(ms, LIGHT_ON, LIGHT_ON + 140);
      drawBeam(screen, belly.x, belly.y, width / 2, nameY + nameTall + 26, Math.min(width * 0.62, 260), ms, shines * 1.5);
      drawBeam(screen, belly.x, belly.y, width / 2, nameY + nameTall + 12, Math.min(width * 0.3, 120), ms * 1.4, shines * 1.2);
    }
    // Everything small comes up off its feet, and no further.
    things.forEach(({ picture, x, y, reach }, index) => {
      const up = straining ? easeOut(share(ms, LIGHT_ON + 60 + index * 26, LIGHT_ON + 460 + index * 26)) : 1 - share(ms, HITS + HELD_MS, HITS + HELD_MS + 190);
      if (ms > LIGHT_ON + 60 && up > 0) {
        layTurned(screen, picture, x + jolt.x, y - up * reach + Math.sin(ms / 60 + index) * 1.4, 1, Math.sin(ms / 90 + index) * 0.4 * up);
      }
    });

    const pairOn = ship.y - ship.radius + 3;
    const drawPair = (): void => {
      if (going >= 1) {
        return;
      }
      const small = lerp(1, 0.3, easeOut(going));
      const hop = ms >= SHE_SAYS[0] && ms < SHE_SAYS[1] ? Math.abs(Math.sin((ms - SHE_SAYS[0]) / 130)) * 4 * (1 - share(ms, 1300, 1900)) : 0;
      // Up they go when it is hit, and hang on.
      const tossed = hurt > 0 ? Math.sin(clamp(hurt / 460) * Math.PI) * 26 : 0;
      const turn = going > 0 ? going * Math.PI * 5 : hurt > 0 ? Math.round(clamp(hurt / 460) * 8) * (Math.PI / 4) : 0;
      const holds = ms < HITS + HELD_MS;
      standPerson(screen, him, ship.x - 20 * small, pairOn, { facing: straining ? 'down' : ms < SHE_SAYS[1] ? 'right' : 'down', step: straining ? stepping(ms, 70) : 0, up: tossed, shadow: false, turn, scale: small });
      if (holds) {
        // It is as tall as she is, and she has both arms round it.
        layLetters(screen, [{ letter: spare, x: Math.round(ship.x + 9), y: Math.round(pairOn - nameTall - hop - 2), turn: 0.08 + Math.sin(ms / 260) * 0.03 }]);
      }
      standPerson(screen, her, ship.x + 6 * small, pairOn, { facing: holds && ms > 700 && !straining ? 'down' : holds ? 'right' : 'down', step: straining ? stepping(ms, 60) : 0, up: tossed * 1.2 + hop, shadow: false, turn: -turn, scale: small });
    };
    if (going < 1) {
      drawShip(screen, ship.x + jolt.x * 0.4, ship.y, ship.radius, { ms: now * 1.4 + easeIn(going) * 9000, lit: power, ringed: false, evening: 0.4 });
      drawPair();
      if (going > 0) {
        for (let puff = 1; puff < 9; puff += 1) {
          const then = Math.max(0, going - puff * 0.035);
          const back = { x: lerp(over.x, off.x, easeIn(then)) - Math.sin(then * Math.PI) * width * 0.34, y: lerp(over.y, off.y, easeIn(then)) + Math.sin(then * Math.PI) * height * 0.1 };
          bar(screen, back.x + (chance(puff, 176) - 0.5) * 8, back.y + (chance(puff, 177) - 0.5) * 8, puff < 4 ? 3 : 2, puff < 4 ? 3 : 2, SPARK[2 - Math.floor(puff / 3)]);
        }
      }
    } else {
      star(screen, off.x, off.y, ms - THEY_GO[1]);
    }

    // --- the name
    const loose = straining ? share(ms, WORKS_LOOSE, POPS) : 0;
    const rock = Math.sin(ms / lerp(46, 22, loose)) * lerp(0, 0.34, easeIn(loose));
    const closing = ms < HITS + HELD_MS ? 0 : overshoot(share(ms, HITS + HELD_MS, HITS + HELD_MS + 200));
    const push = Math.round(shoved * (1 - closing));
    const flying = share(ms, ...A_HOPS);
    const lifts = (index: number): number => (straining && pull > 0 ? -Math.round(pull * 3 + (Math.sin(ms / 31 + index * 2.1) + 1) * pull * 1.5) : 0);
    const aAt = { x: Math.round(lerp(aNow, letters[1].x, smooth(flying))), y: -Math.round(Math.sin(flying * Math.PI) * 27), turn: flying > 0 && flying < 1 ? -flying * Math.PI * 2 : 0 };
    const lAt = Math.round(lerp(lNow, letters[2].x, overshoot(share(ms, A_HOPS[0] + 60, A_HOPS[1] - 40))));
    const laid = [
      { letter: letters[0], x: at(letters[0].x), y: nameY + lifts(0) },
      { letter: letters[2], x: at(lAt), y: nameY + lifts(1) },
      ...letters.slice(4).map((letter, index) => ({ letter, x: at(letter.x) + push, y: nameY + lifts(index + 4) })),
      { letter: letters[1], x: at(aAt.x), y: nameY + aAt.y + lifts(2), turn: aAt.turn },
    ];
    if (ms < POPS) {
      laid.push({ letter: n, x: at(n.x), y: nameY - N_STANDS_UP - Math.round(easeIn(loose) * 11) + lifts(3), turn: N_LEANS + rock });
    }
    if (ms >= L_FALLS[1]) {
      laid.push({ letter: spare, x: at(spare.x), y: nameY });
    }
    layLetters(screen, laid);
    if (ms >= POPS && ms < HITS + HELD_MS) {
      const k = easeIn(share(ms, POPS, HITS));
      const from = at(n.x) + wide(n) / 2 - 4;
      // Straight up their own light, and into the P.
      layLetters(screen, [{ letter: n, x: lerp(from, ship.x, k) - wide(n) / 2 + 4, y: lerp(nameY - 13, ship.y - nameTall * 0.4, k), turn: N_LEANS + k * Math.PI * 4, scale: lerp(1, 1.25, k) }]);
      for (let streak = 0; streak < 5; streak += 1) {
        const x = lerp(from, ship.x, k) + (streak - 2) * 5;
        bar(screen, x, lerp(nameY, ship.y, k) + 22 + chance(streak, 178) * 10, 1, 12 + k * 14, SPARK[2]);
      }
      if (k > 0.5) {
        glow(screen, ship.x, ship.y, 40 * k, SPARK[1], 0.8);
      }
    }
    // Off her hands, up out of the picture, and down where it was all along.
    if (ms >= HITS + HELD_MS && ms < L_FALLS[1]) {
      const up = share(ms, HITS + HELD_MS, L_FALLS[0]);
      const down = easeIn(share(ms, ...L_FALLS));
      const x = down > 0 ? lerp(at(spare.x) + 34, at(spare.x), down) : lerp(over.x + 9, at(spare.x) + 34, up);
      const y = down > 0 ? lerp(-60, nameY, down) : lerp(over.y - radius - nameTall, -60, easeOut(up));
      layLetters(screen, [{ letter: spare, x, y, turn: ((ms - HITS) / 1000) * Math.PI * 3 * (1 - share(ms, L_FALLS[1] - 60, L_FALLS[1])) }]);
    }
    dust(screen, at(spare.x) + 10, nameY + nameTall, ms - L_FALLS[1], 14, 181);
    dust(screen, at(letters[1].x) + 12, nameY + nameTall, ms - A_HOPS[1], 8, 182);
    if (ms >= HITS && hurt < 420) {
      bits(screen, ship.x, ship.y, hurt);
    }

    // And it is the title again, to the pixel, with the light going along it.
    if (ms >= HOMES[1]) {
      lay(screen, overline.picture, overline.x, overline.y);
      shineAlong(screen, lit, letters, nameX, homeY, nameTall, share(ms, ...SHINES));
    }

    if (ms >= SHE_SAYS[0] && ms < SHE_SAYS[1]) {
      sayInBubble(screen, SIGN_WORDS[0], ship.x + 6, pairOn - 27);
    }
    if (ms >= HE_SAYS[0] && ms < HE_SAYS[1]) {
      sayInBox(screen, SIGN_WORDS[1], ms - HE_SAYS[0]);
    }
    if (ms >= THEY_SAY[0] && ms < THEY_SAY[1] && going < 0.94) {
      sayInBubble(screen, SIGN_WORDS[2], ship.x, ship.y - ship.radius - 6 + 20 * going, ship.y < 60);
    }
    letterbox(screen, 1 - smooth(share(ms, ...HOMES)), false);
    flash(screen, DARK, 1 - share(ms, 0, 420));
    flash(screen, WHITE, ms >= HITS && ms < HITS + HELD_MS ? 0.85 : ms >= HITS ? 0.6 * (1 - share(ms, HITS + HELD_MS, HITS + HELD_MS + 220)) : 0);
    flash(screen, WHITE, easeIn(share(ms, SIGN_SHOT_MS - 260, SIGN_SHOT_MS)));
  };
}

/** What comes off a ship when it is hit with a letter. */
function bits(to: Picture, x: number, y: number, ms: number): void {
  for (let index = 0; index < 54; index += 1) {
    const turn = chance(index, 183) * Math.PI * 2;
    const far = 8 + ms * (0.06 + chance(index, 184) * 0.24);
    const size = chance(index, 185) > 0.6 ? 3 : 2;
    bar(to, x + Math.cos(turn) * far, y + Math.sin(turn) * far * 0.85 + (ms * ms) / 3800, size, size, SPARK[(index + Math.floor(ms / 60)) % 3]);
  }
}

/** The last anybody sees of them: a star that opens and shuts. */
function star(to: Picture, x: number, y: number, ms: number): void {
  const reach = Math.round(15 * Math.sin(clamp(ms / 340) * Math.PI));
  if (reach > 0) {
    bar(to, x - reach, y, reach * 2 + 1, 1, WHITE);
    bar(to, x, y - reach, 1, reach * 2 + 1, WHITE);
    bar(to, x - reach / 3, y - 1, (reach / 3) * 2 + 1, 3, WHITE);
  }
}

/** The title's own shine, along the faces of the letters. */
function shineAlong(to: Picture, lit: Picture, letters: readonly Letter[], x: number, y: number, tall: number, k: number): void {
  if (k <= 0 || k >= 1) {
    return;
  }
  lit.data.fill(0);
  layLetters(lit, letters.map((letter) => ({ letter: { ...letter, coats: [letter.coats[3], letter.coats[3], letter.coats[3], letter.coats[3]] }, x: x + letter.x, y: 12 })));
  const last = letters[letters.length - 1];
  const column = lerp(-20, last.x + last.coats[0].width + 20, k);
  for (let row = 0; row < tall; row += 1) {
    for (let across = 0; across < last.x + last.coats[0].width; across += 1) {
      const seen = lit.data[(row + 12) * lit.width + x + across];
      const shines = shineStrength(Math.round(column), across, row, tall);
      if (seen !== 0 && seen !== undefined && shines > 0 && y + row < to.height && x + across < to.width) {
        to.data[(y + row) * to.width + x + across] = shines === 1 ? WHITE : SPARK[2];
      }
    }
  }
}
