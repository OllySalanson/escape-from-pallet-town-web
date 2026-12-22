import { ink } from '../homeward/homewardInks';
import type { Inked } from './inks';
import type { Screen, Spot } from './landPaint';

/** How wide the bright edge of the torn cloud is, of the half-height of the screen. */
const RIM = 0.24;

/**
 * The portal's cloud with a hole torn in it, over a whole screen: what a dive
 * comes down out of (`theDive.ts`), and what closes behind whoever a lost raid
 * takes up (`theRise.ts`). Phaser-free.
 */
export class TornCloud {
  private readonly screen: Screen;
  /** A sheet that repeats: the one the jump went into. */
  private readonly sheet: Inked | null;
  /** Its shape, worked out once: how far out from the middle of the hole each pixel is, and which way, in 256ths of a turn. */
  private readonly out: Float32Array;
  private readonly way: Uint8Array;

  public constructor(screen: Screen, sheet: Inked | null, middle: Spot = { x: screen.width / 2, y: screen.height / 2 }) {
    this.screen = screen;
    this.sheet = sheet;
    const { width, height } = screen;
    this.out = new Float32Array(width * height);
    this.way = new Uint8Array(width * height);
    for (let y = 0, at = 0; y < height; y += 1) {
      const dy = (y - middle.y) / (height / 2);
      for (let x = 0; x < width; x += 1, at += 1) {
        const dx = (x - middle.x) / (width / 2);
        this.out[at] = Math.sqrt(dx * dx + dy * dy);
        this.way[at] = (Math.atan2(dy, dx) / (Math.PI * 2)) * 256;
      }
    }
  }

  /** The cloud with a hole this big in it, of the half-height of the screen, rim and all; `ms` is how far it has drifted. */
  public paint(inks: Uint32Array, size: number, ms: number): void {
    const { out, way, sheet } = this;
    const { width, height } = this.screen;
    const [bright, pale] = [ink(248, 248, 248), ink(192, 208, 240)];
    // It drifts as it did when they went into it (`arenaDiveView.ts`), from the same place.
    const across = Math.round(ms / 4);
    const down = Math.round(ms / 2);
    const torn = Float32Array.from({ length: 256 }, (_, turn) => {
      const angle = (turn / 256) * Math.PI * 2;
      return 1 + 0.12 * Math.sin(angle * 5 + ms / 240) + 0.09 * Math.abs(Math.sin(angle * 8 - ms / 190));
    });
    const hole = size - RIM;
    for (let y = 0, at = 0; y < height; y += 1) {
      const row = sheet ? ((y + down) % sheet.height) * sheet.width : 0;
      for (let x = 0; x < width; x += 1, at += 1) {
        const inside = out[at] * torn[way[at]] - hole;
        if (inside >= RIM && sheet) {
          inks[at] = sheet.inks[row + ((x + across) % sheet.width)];
        } else if (inside >= 0) {
          inks[at] = inside > 0.1 ? bright : pale;
        }
      }
    }
  }
}
