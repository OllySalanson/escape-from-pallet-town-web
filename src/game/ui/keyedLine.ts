import type Phaser from 'phaser';
import { onTouchPlayChange, touchPlay } from '../input/touchPlay';
import { keyedPieces } from './keycaps';

/**
 * A line naming its keys - `[SPACE] FISH`, `[SPACE] jump · [ESC] stop` - drawn
 * on the canvas with each key as a keycap, as the controls bar and every DOM
 * screen draw one (`ui/keycaps.ts`; the cynic's menu teardown, row 9). It was
 * drawn as typed, square brackets and all.
 *
 * On the touch pad the line is one text, as it always was, so the pad's own
 * words for its keys (`input/touchWords.ts`, "[B] PACK" is "[PACK]") still
 * reach it: a cap there would name a key the pad has no button for.
 *
 * A line drawn before touch play starts, or stops, is drawn again the other
 * way: its caps were sized for the keys' words, the pad's words were written
 * into them, and over POKéMON JUMP "BACK" ran out of a cap sized for "ESC"
 * and into "stop" (the phone hunt, 6 Dec 2026).
 */
export interface KeyedLineStyle {
  readonly fontFamily: string;
  readonly fontSize: string;
  /** The words' ink. */
  readonly color: string;
  /** The cap's fill and its letters. */
  readonly capFill: number;
  readonly capInk: string;
  /** An outline round the words, for a line stood straight on the game rather than on a window. */
  readonly stroke?: { readonly color: string; readonly thickness: number };
}

/** The line over a minigame, as its words were drawn: white, outlined in ink, its keys ink caps. */
export const OVER_GAME_KEYS: Omit<KeyedLineStyle, 'fontFamily' | 'fontSize'> = {
  color: '#f8f8f8',
  stroke: { color: '#202030', thickness: 3 },
  capFill: 0x202030,
  capInk: '#f8f8f8',
};

/** Pixels each side of a key's letters inside its cap. */
const CAP_PAD = 2;
/** Clear pixels after a cap, before the words. */
const CAP_GAP = 2;

/** The widest digit in each face and size a scene has drawn a number key in. */
const digitWidths = new WeakMap<Phaser.Scene, Map<string, number>>();

/**
 * How wide a number key's letters stand in its cap: the widest digit's width,
 * whichever digit it is. The face draws 1 narrower than 2 to 9, and a cap sized
 * to its own digit stood MEOWTH'S HOARD's "1 BOLTHOLE KEY" six screen pixels
 * left of "2 WATER CUSHION" under it (the non-gamer pass, 6 Dec 2026).
 */
function digitWidth(scene: Phaser.Scene, style: KeyedLineStyle): number {
  const measured = digitWidths.get(scene) ?? new Map<string, number>();
  digitWidths.set(scene, measured);
  const face = `${style.fontFamily}|${style.fontSize}`;
  const known = measured.get(face);
  if (known !== undefined) {
    return known;
  }
  let widest = 0;
  for (const digit of '0123456789') {
    const text = scene.add.text(0, 0, digit, { fontFamily: style.fontFamily, fontSize: style.fontSize });
    widest = Math.max(widest, Math.ceil(text.width));
    text.destroy();
  }
  measured.set(face, widest);
  return widest;
}

export interface KeyedLine {
  readonly container: Phaser.GameObjects.Container;
  readonly width: number;
  readonly height: number;
}

/** Draws `line` with its top-left at `x`, `y`, less `origin` of its own size, as a text's origin places it. */
export function addKeyedLine(
  scene: Phaser.Scene,
  x: number,
  y: number,
  line: string,
  style: KeyedLineStyle,
  origin: readonly [number, number] = [0, 0],
): KeyedLine {
  const container = scene.add.container(x, y);
  let size = drawKeyedLine(scene, container, line, style, origin);
  const stop = onTouchPlayChange(() => {
    container.removeAll(true);
    size = drawKeyedLine(scene, container, line, style, origin);
  });
  container.once('destroy', stop);
  return {
    container,
    get width() {
      return size.width;
    },
    get height() {
      return size.height;
    },
  };
}

/** Draws the line into `container`, as touch play stands now, and sizes the container to it. */
function drawKeyedLine(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  line: string,
  style: KeyedLineStyle,
  origin: readonly [number, number],
): { readonly width: number; readonly height: number } {
  const textStyle = {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    color: style.color,
    ...(style.stroke ? { stroke: style.stroke.color, strokeThickness: style.stroke.thickness } : {}),
  };
  if (touchPlay()) {
    const text = scene.add.text(0, 0, line, textStyle);
    text.setPosition(-Math.round(origin[0] * text.width), -Math.round(origin[1] * text.height));
    container.add(text);
    // Sized as the keycapped line is: a minigame's plate reads its lines'
    // heights to stack them, and a container never sized is none high, so on a
    // phone "[who plays]" was drawn under the plate, through its countdown bar
    // (the phone hunt, 5 Dec 2026).
    const width = Math.ceil(text.width);
    const height = Math.ceil(text.height);
    container.setSize(width, height);
    return { width, height };
  }
  const parts: { readonly object: Phaser.GameObjects.Text; readonly cap?: Phaser.GameObjects.Graphics; readonly inner?: number; readonly at: number }[] = [];
  let across = 0;
  let height = 0;
  let trailingGap = 0;
  for (const piece of keyedPieces(line)) {
    if ('key' in piece) {
      const text = scene.add.text(0, 0, piece.key, { fontFamily: style.fontFamily, fontSize: style.fontSize, color: style.capInk });
      const cap = scene.add.graphics();
      // A number key's cap is one width whatever the digit, so a numbered list's words line up.
      const inner = /^\d$/.test(piece.key) ? Math.max(Math.ceil(text.width), digitWidth(scene, style)) : Math.ceil(text.width);
      parts.push({ object: text, cap, inner, at: across });
      // And a gap after it: the face's own space is two pixels, and the word after a cap ran into it.
      across += inner + CAP_PAD * 2 + CAP_GAP;
      trailingGap = CAP_GAP;
      height = Math.max(height, Math.ceil(text.height));
    } else {
      const text = scene.add.text(0, 0, piece.words, textStyle);
      parts.push({ object: text, at: across });
      across += Math.ceil(text.width);
      height = Math.max(height, Math.ceil(text.height));
      trailingGap = 0;
    }
  }
  // The gap is for the words after a cap: a line that ends on one ends there,
  // or a plate sized to it stood wider past its last cap than before its first
  // word (the harbour's PRESS SPACE, missions first-hour playtest, 6 Dec 2026).
  across -= trailingGap;
  const left = -Math.round(origin[0] * across);
  const top = -Math.round(origin[1] * height);
  for (const part of parts) {
    if (part.cap) {
      // The cap as tall as its own letters and a pixel each way, in the middle
      // of the line: over the game the words are outlined, which makes them
      // taller than a cap's letters, and a cap the whole line's height stood
      // its letters at its top edge (the cynic's row 25, over POKéMON JUMP).
      const capHeight = Math.min(height, Math.ceil(part.object.height) + 2);
      const capTop = top + Math.round((height - capHeight) / 2);
      part.cap.fillStyle(style.capFill, 1);
      const inner = part.inner ?? Math.ceil(part.object.width);
      part.cap.fillRect(left + part.at, capTop, inner + CAP_PAD * 2, capHeight);
      container.add(part.cap);
      // Its letters in the cap's middle: a line with no outline is no taller
      // than a cap's letters, so the cap is clamped to the line and a pixel's
      // drop stood its letters a pixel below the words beside it (the visual
      // hunt, 5 Dec 2026, on THE COIN TELESCOPE's bar).
      part.object.setPosition(left + part.at + CAP_PAD + Math.floor((inner - Math.ceil(part.object.width)) / 2), capTop + Math.round((capHeight - Math.ceil(part.object.height)) / 2));
    } else {
      part.object.setPosition(left + part.at, top);
    }
    container.add(part.object);
  }
  container.setSize(across, height);
  return { width: across, height };
}
