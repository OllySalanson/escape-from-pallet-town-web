import type Phaser from 'phaser';
import { bitNow, firstSightOver, nameStands, nameTop, NAMES_MADE_OF } from '../feel/firstSight';
import { setLine, type Line } from '../film/letters';
import { createSeededRng } from '../run/rng';
import { FAR_PLACE_NAMES, type FarPlace } from '../world/farPlaces';
import { speaksBig } from './speechBox';

/** Over the world and whatever is falling on it, under every plate, box and panel. */
const NAME_DEPTH = 93;
/** The face at two and four times its own grid, and the size of one of its pixels then. */
const SIZES = { small: { font: 25, grain: 2 }, big: { font: 50, grain: 4 } } as const;
/** How far down the view its top is: on one line, and on two, which would come down on to the player's head from there. */
const DOWN = 0.2;
const DOWN_ON_TWO = 0.06;
const ROOM_BESIDE = 12;

interface Bit {
  readonly x: number;
  readonly y: number;
  readonly along: number;
  readonly loose: number;
  readonly ink: number;
}

/** A far place's name, made out of its own air (`feel/firstSight.ts`). */
export class FirstSight {
  private readonly place: FarPlace;
  private readonly still: boolean;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly bits: readonly Bit[];
  private readonly grain: number;
  private ms = 0;
  private drawnStanding = false;

  /** `inTheWay` is what stands in the corner of the screen, which the name goes under and never over. */
  public constructor(scene: Phaser.Scene, place: FarPlace, still: boolean, inTheWay: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[]) {
    this.place = place;
    this.still = still;
    const { font, grain } = speaksBig(scene.scale.zoom) ? SIZES.big : SIZES.small;
    this.grain = grain;
    const middle = Math.floor(scene.scale.width / 2);
    const seatOf = (lines: readonly Line[], down: number): { readonly wants: number; readonly top: number; readonly width: number } => {
      const width = Math.max(...lines.map((line) => line.width));
      const height = lines.reduce((sum, line) => sum + line.height + grain * 4, -grain * 4);
      const wants = Math.round(scene.scale.height * down);
      return { wants, top: nameTop({ x: middle - width / 2, y: wants, width, height }, inTheWay, grain * 3), width };
    };
    const name = FAR_PLACE_NAMES[place];
    const whole = [setLine(name, font)];
    const one = seatOf(whole, DOWN);
    // On one line where there is room for it beside the corner, and on two where there is not.
    const fits = one.top === one.wants && one.width <= scene.scale.width - ROOM_BESIDE * 2;
    const lines = fits || !name.includes(' ') ? whole : onTwoLines(name, font);
    // One word is moved over beside the corner instead: under it, it would be on the player's head.
    const aside = fits || lines !== whole ? middle : Math.floor(Math.min(middle, Math.min(...inTheWay.map(({ x }) => x)) - grain * 3 - one.width / 2));
    const top = lines === whole ? one.wants : seatOf(lines, DOWN_ON_TWO).top;
    this.bits = bitsOf(lines, grain, NAMES_MADE_OF[place].inks);
    this.graphics = scene.add.graphics().setScrollFactor(0).setDepth(NAME_DEPTH).setPosition(aside, Math.round(top));
  }

  /** False once it has gone. */
  public update(deltaMs: number): boolean {
    this.ms += deltaMs;
    if (firstSightOver(this.place, this.ms)) {
      return false;
    }
    const stands = nameStands(this.place, this.ms);
    if (!stands || !this.drawnStanding) {
      this.draw();
      this.drawnStanding = stands;
    }
    return true;
  }

  public destroy(): void {
    this.graphics.destroy();
  }

  private draw(): void {
    const { graphics: g, grain, bits } = this;
    const { edge } = NAMES_MADE_OF[this.place];
    const rim = grain / 2;
    const now = bits.map((bit) => bitNow(this.place, this.ms, bit.along, bit.loose, this.still));
    g.clear();
    // Dark round and under every bit that has got there, so it reads over snow and sand alike.
    g.fillStyle(edge, 0.9);
    bits.forEach(({ x, y }, index) => {
      if (now[index]?.x === 0 && now[index].y === 0) {
        g.fillRect(x - rim, y - rim, grain + rim * 2, grain + rim * 3);
      }
    });
    bits.forEach(({ x, y, ink }, index) => {
      const bit = now[index];
      if (bit) {
        g.fillStyle(ink, bit.alpha).fillRect(x + bit.x, y + bit.y, grain, grain);
      }
    });
  }
}

/** The name with its last word under the rest. */
function onTwoLines(name: string, font: number): readonly Line[] {
  const words = name.split(' ');
  const last = words.pop()!;
  return [setLine(words.join(' '), font), setLine(last, font)];
}

/** Every pixel of the face in the name, from the middle of its top. */
function bitsOf(lines: readonly Line[], grain: number, inks: readonly number[]): readonly Bit[] {
  const rng = createSeededRng(7);
  const widest = Math.max(...lines.map(({ width }) => width));
  const bits: Bit[] = [];
  lines.forEach((line, row) => {
    const top = row * (line.height + grain * 4);
    const left = -Math.round(line.width / 2);
    for (const glyph of line.glyphs) {
      const { width, height, data } = glyph.ink;
      for (let y = 0; y < height; y += grain) {
        for (let x = 0; x < width; x += grain) {
          if (data[y * width + x]) {
            const down = Math.min(0.999, Math.max(0, (glyph.y + y) / line.height));
            bits.push({
              x: left + glyph.x + x,
              y: top + glyph.y + y,
              along: (left + glyph.x + x + widest / 2) / widest,
              loose: rng.next(),
              ink: inks[Math.floor(down * inks.length)],
            });
          }
        }
      }
    }
  });
  return bits;
}
