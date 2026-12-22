import { DUSK_CLOUD, GOLD_CLOUD, pour } from './cloud';
import { drawSkyline, drawStars, duskSky, skyline, SKYLINE_HEIGHT } from './duskSky';
import type { Film, FilmPainter, FilmSetting } from './film';
import { letterbox, LETTERBOX, stampedWords } from './letters';
import { ringLoad, RING_SHEETS } from './loot';
import { clamp, chance, easeOut, ink, lay, layTurned, lerp, shake, share, smooth, veil } from './pixels';
import { drawShip } from './planetShip';

/**
 * TEAM PLANET's ship comes down over the town out of its own cloud, and lights
 * up: the shot the opening film turns on, and the player's own test reel.
 */

/** When the P catches, and when their name lands. */
const POWER_MS = 1150;
const NAME_MS = 1550;

export const SHIP_REEL_MS = 3600;

/** Paints the shot; `ms` is from its own start. */
export function openShipShot({ width, height, sheet }: FilmSetting): FilmPainter {
  const sky = duskSky(width, height);
  const town = skyline(width);
  const upright = height > width;
  // As big as the sky holds with the ring whole on a wide screen, and the ring running off both sides of a narrow one.
  const radius = Math.round(upright ? width * 0.34 : Math.min(height * 0.35, width * 0.24));
  const load = ringLoad(sheet, radius / 62, 26);
  const name = stampedWords('TEAM PLANET', width < 360 ? 40 : 50);
  const nameY = upright ? Math.round(height * 0.72) : height - LETTERBOX - name.height - 8;
  const middle = { x: Math.round(width / 2), y: upright ? Math.round(height * 0.39) : LETTERBOX + Math.round(radius * 0.98) };
  return (screen, ms) => {
    const thud = shake(ms, POWER_MS, POWER_MS + 500, 5);
    const slam = shake(ms, NAME_MS, NAME_MS + 260, 4);
    const x = middle.x + thud.x + slam.x;
    const lit = ms < POWER_MS - 420 ? 0 : ms < POWER_MS ? (chance(Math.floor(ms / 62), 51) > 0.55 ? 0.6 : 0.08) : lerp(1.7, 1, share(ms, POWER_MS, POWER_MS + 700));
    const y = Math.round(lerp(-radius * 1.5, middle.y, easeOut(share(ms, 0, 1000)))) + thud.y + slam.y + Math.round(Math.sin(ms / 1100) * 2);
    lay(screen, sky, 0, 0);
    drawStars(screen, ms, height * 0.45);
    // The cloud it came out of parts as it comes: behind it first, then the wisps in front.
    const parted = smooth(share(ms, 200, 1500));
    const bank = (cx: number, cy: number): number =>
      clamp(1.15 - Math.abs(cy - lerp(middle.y * 0.7, -40, parted)) / (radius * 1.2)) * lerp(0.95, 0.6, parted) * clamp(Math.abs(cx - middle.x) / (radius * 2.4) + 0.75);
    const warm = (cx: number, cy: number): number => clamp(1.15 - Math.hypot(cx - x, (cy - y) * 1.3) / (radius * 2.1)) * Math.min(1, lit);
    pour(screen, { ms, cover: bank, colours: DUSK_CLOUD, lit: { colours: GOLD_CLOUD, amount: warm } });
    drawShip(screen, x, y, radius, { ms: ms + 4000, lit, riding: load });
    pour(screen, {
      ms: ms * 1.6 + 9000,
      cover: (_cx, cy) => clamp(1 - Math.abs(cy - (height - 44)) / 30) * 0.52 + clamp(1 - Math.abs(cy - lerp(middle.y + radius * 0.4, -60, parted)) / 50) * 0.55 * (1 - parted),
      colours: DUSK_CLOUD,
      lit: { colours: GOLD_CLOUD, amount: warm },
    });
    drawSkyline(screen, town, height - SKYLINE_HEIGHT - 6 + Math.round(thud.y / 2), (window) => chance(window, 54) > 0.35 && ms < POWER_MS - 380 + chance(window, 56) * 500);
    letterbox(screen, 1);
    if (ms >= NAME_MS) {
      // Two whole steps down to its own size, so it is never drawn between.
      const nameX = Math.round((width - name.width) / 2) + slam.x;
      if (ms < NAME_MS + 60) {
        layTurned(screen, name, width / 2, nameY + name.height / 2, 2, 0);
      } else {
        lay(screen, name, nameX, nameY + slam.y);
      }
    }
    veil(screen, ink('#fff6d8'), ms >= POWER_MS ? 0.85 * (1 - share(ms, POWER_MS, POWER_MS + 240)) : 0);
  };
}

export const SHIP_REEL: Film = {
  id: 'ship',
  lengthMs: SHIP_REEL_MS,
  sounds: [
    { atMs: 0, effect: 'planetLooms' },
    { atMs: POWER_MS, effect: 'planetLights' },
    { atMs: NAME_MS, effect: 'planetName' },
  ],
  needs: RING_SHEETS,
  words: ['TEAM PLANET'],
  still: { atMs: 2600, holdMs: 2200 },
  open: (setting) => {
    const paint = openShipShot(setting);
    return (screen, ms) => {
      paint(screen, ms);
      veil(screen, ink('#05040b'), Math.max(1 - share(ms, 0, 260), share(ms, SHIP_REEL_MS - 260, SHIP_REEL_MS)));
    };
  },
};
