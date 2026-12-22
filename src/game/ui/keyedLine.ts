import type Phaser from 'phaser';
import { codeForKeycap, sendKey } from '../input/syntheticKeys';
import { onTouchPlayChange, touchPlay } from '../input/touchPlay';
import { touchWording } from '../input/touchWords';
import { onAButton } from './fireRedCaps';
import { keyStretches, keyedPieces, type KeyStretch } from './keycaps';
import { BIG_SPEECH } from './speechBox';

/**
 * A line naming its keys - `[SPACE] FISH`, `[SPACE] jump · [ESC] stop` - drawn
 * on the canvas with each key as a keycap, as the controls bar and every DOM
 * screen draw one (`ui/keycaps.ts`; the cynic's menu teardown, row 9). It was
 * drawn as typed, square brackets and all.
 *
 * On the touch pad the caps are the pad's own buttons, by the pad's words for
 * them (`input/touchWords.ts`: SPACE is OK, and "[B] PACK" is one cap, PACK).
 * It was one text there until 22 Dec 2026, square brackets and all, "[OK] jump ·
 * [BACK] stop", the one place left that wrote a key as a typist would.
 *
 * A line drawn before touch play starts, or stops, is drawn again the other
 * way: its caps were sized for the keys' words, the pad's words were written
 * into them, and over POKéMON JUMP "BACK" ran out of a cap sized for "ESC"
 * and into "stop" (the phone hunt, 6 Dec 2026).
 *
 * A key drawn looks like a button, so it is one: a tap or a click on a key or
 * the words after it presses that key, and goes no further. `[OK] LOOK DOWN`,
 * tapped at THE RAID ARENA's rail, let the tap through to the floor behind it
 * and walked the player nine steps away (the new-phone testers, 22 Dec 2026).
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
  /** Nothing else is tapped just above or below it, so on a phone it answers a whole fingertip. */
  readonly fingertip?: boolean;
  /** Whoever draws the line answers a tap on it themselves: a cache's row a mouse drags away, THE MAP's telescope. */
  readonly ownTaps?: boolean;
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
/** Clear pixels between two caps, between a cap and its words, either side of the dot between two keys, and between two keys with no dot. */
const CAP_GAP = 2;
const WORD_GAP = 4;
const DOT_GAP = 5;
const GROUP_GAP = 12;
/** Pixels round a line that still press it: the plate it stands on. */
const TAP_REACH = 3;
/** How tall a finger needs a target, in CSS pixels. */
const FINGERTIP_CSS_PX = 44;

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

/** Where a key's stretch of the line is drawn, across the container, and the key it presses. */
interface TappedKey {
  readonly code: string;
  readonly from: number;
  readonly to: number;
}

/** A line as it was drawn: its size, its top in the container, and the keys on it. */
interface DrawnLine {
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly keys: readonly TappedKey[];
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
  if (!style.ownTaps && keyStretches(line).some(({ key }) => key !== undefined && codeForKeycap(key) !== undefined)) {
    answerTaps(scene, container, style, () => size);
  }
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

/**
 * Presses the key a tap lands on, as the pad does (`input/syntheticKeys.ts`),
 * and keeps the tap from whatever is behind the line. Tap nothing that is a
 * key - `[ARROWS]`, the words before one - and the tap is not the line's.
 */
function answerTaps(scene: Phaser.Scene, container: Phaser.GameObjects.Container, style: KeyedLineStyle, drawn: () => DrawnLine): void {
  // Phaser measures a point on a container from the container's own corner, half its size back from where it stands.
  const keyAt = (x: number, y: number): TappedKey | undefined => {
    const { height, top, keys } = drawn();
    const across = x - container.displayOriginX;
    const down = y - container.displayOriginY - top;
    const reach = style.fingertip ? Math.max(TAP_REACH, Math.ceil((fingertip(scene) - height) / 2)) : TAP_REACH;
    if (down < -reach || down > height + reach) {
      return undefined;
    }
    return keys.find(({ from, to }) => across >= from && across < to) ?? keys.find(({ from, to }) => across >= from - TAP_REACH && across < to + TAP_REACH);
  };
  container.setInteractive({ hitArea: {}, hitAreaCallback: (_area: unknown, x: number, y: number) => keyAt(x, y) !== undefined, useHandCursor: true });
  // The pointer moving over it is not moving over what is behind it, whose own cursor it would be given.
  container.on('pointermove', (_pointer: unknown, _x: number, _y: number, event: { stopPropagation(): void }) => event.stopPropagation());
  container.on('pointerdown', (_pointer: unknown, x: number, y: number, event: { stopPropagation(): void }) => {
    const key = keyAt(x, y);
    if (key) {
      event.stopPropagation();
      sendKey(document, key.code, 'keydown');
      sendKey(document, key.code, 'keyup');
    }
  });
}

/** A fingertip in the game's pixels, as big as the browser draws them; nothing with a mouse, which needs no such room. */
function fingertip(scene: Phaser.Scene): number {
  const drawnAt = touchPlay() ? scene.game.canvas.getBoundingClientRect().height / scene.scale.height : 0;
  return drawnAt > 0 ? FINGERTIP_CSS_PX / drawnAt : 0;
}

/** The keys of a line whose caps are not one to a key: each as much of it as its own words are of the words. */
function keysSharedOut(stretches: readonly KeyStretch[], width: number, left: number): TappedKey[] {
  const letters = Math.max(1, stretches.reduce((sum, { said }) => sum + said.length, 0));
  let across = left;
  return stretches.flatMap(({ key, said }) => {
    const from = across;
    across += (width * said.length) / letters;
    const code = key === undefined ? undefined : codeForKeycap(key);
    return code === undefined ? [] : [{ code, from, to: across }];
  });
}

/** What is drawn along a line - a key's cap, or words - and how far from what is before it. */
interface LineToken {
  readonly cap: boolean;
  readonly said: string;
  readonly gap: number;
}

/**
 * A line as what is drawn along it, evenly: a key and what it does stand
 * close, and one key's words stand as far from the dot after them as the dot
 * does from the next cap. The spaces typed in the line were all the gaps there
 * were, so a cap stood off its own words and the dot leaned on them, "SPACE
 * jump·ESC" (Olly, 22 Dec 2026, of the lettering on every screen).
 */
function tokensOf(line: string): LineToken[] {
  const tokens: LineToken[] = [];
  let gap = 0;
  const put = (cap: boolean, said: string, least: number): void => {
    tokens.push({ cap, said, gap: tokens.length > 0 ? Math.max(gap, least) : 0 });
    gap = 0;
  };
  for (const piece of keyedPieces(line)) {
    if ('key' in piece) {
      put(true, piece.key, CAP_GAP);
      continue;
    }
    piece.words.split(/(\s+·\s+|\s{2,})/).forEach((words, index) => {
      if (index % 2 === 1) {
        if (words.includes('·')) {
          put(false, '·', DOT_GAP);
          gap = DOT_GAP;
        } else {
          gap = GROUP_GAP;
        }
      } else if (words.trim() === '') {
        gap = Math.max(gap, words === '' ? 0 : WORD_GAP);
      } else {
        put(false, words.trim(), words.startsWith(' ') ? WORD_GAP : tokens.at(-1)?.cap ? CAP_GAP : 0);
        gap = words.endsWith(' ') ? WORD_GAP : 0;
      }
    });
  }
  return tokens;
}

/** Draws the line into `container`, as touch play stands now, and sizes the container to it. */
function drawKeyedLine(
  scene: Phaser.Scene,
  container: Phaser.GameObjects.Container,
  line: string,
  style: KeyedLineStyle,
  origin: readonly [number, number],
): DrawnLine {
  const textStyle = {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    color: style.color,
    ...(style.stroke ? { stroke: style.stroke.color, strokeThickness: style.stroke.thickness } : {}),
  };
  // The outline round a line's words is in their width: its share of the gaps comes off them.
  const bleed = Math.floor((style.stroke?.thickness ?? 0) / 2);
  // Letters twice as big stand twice as far from their cap's edge and from each other's words.
  const scale = style.fontSize === BIG_SPEECH ? 2 : 1;
  const pad = CAP_PAD * scale;
  const parts: { readonly object: Phaser.GameObjects.Text; readonly cap?: Phaser.GameObjects.Graphics; readonly inner?: number; readonly at: number }[] = [];
  let across = 0;
  let height = 0;
  const capsAt: number[] = [];
  const said = touchPlay() ? touchWording(line) : line;
  for (const token of tokensOf(said)) {
    across += token.gap * scale;
    if (token.cap) {
      capsAt.push(across);
      const text = scene.add.text(0, 0, onAButton(token.said), { fontFamily: style.fontFamily, fontSize: style.fontSize, color: style.capInk });
      const cap = scene.add.graphics();
      // A number key's cap is one width whatever the digit, so a numbered list's words line up.
      const inner = /^\d$/.test(token.said) ? Math.max(Math.ceil(text.width), digitWidth(scene, style)) : Math.ceil(text.width);
      parts.push({ object: text, cap, inner, at: across });
      across += inner + pad * 2;
      height = Math.max(height, Math.ceil(text.height));
    } else {
      const text = scene.add.text(0, 0, token.said, textStyle);
      const outside = parts.length > 0 ? bleed : 0;
      parts.push({ object: text, at: across - outside });
      across += Math.ceil(text.width) - outside - bleed;
      height = Math.max(height, Math.ceil(text.height));
    }
  }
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
      part.cap.fillRect(left + part.at, capTop, inner + pad * 2, capHeight);
      container.add(part.cap);
      // Its letters in the cap's middle: a line with no outline is no taller
      // than a cap's letters, so the cap is clamped to the line and a pixel's
      // drop stood its letters a pixel below the words beside it (the visual
      // hunt, 5 Dec 2026, on THE COIN TELESCOPE's bar).
      part.object.setPosition(left + part.at + pad + Math.floor((inner - Math.ceil(part.object.width)) / 2), capTop + Math.round((capHeight - Math.ceil(part.object.height)) / 2));
    } else {
      part.object.setPosition(left + part.at, top);
    }
    container.add(part.object);
  }
  container.setSize(across, height);
  // Each key from its cap to the next one's, and a line that is one key's all through from its start.
  const stretches = keyStretches(line);
  const named = stretches.filter(({ key }) => key !== undefined);
  if (named.length !== capsAt.length) {
    // The pad says two keys as one ("[Q][E] BOX" is < BOX >), or one as none ("DROP ONE [X]").
    return { width: across, height, top, keys: keysSharedOut(stretches, across, left) };
  }
  const keys = named.flatMap(({ key = '' }, index) => {
    const code = codeForKeycap(key);
    const from = stretches.length === 1 ? 0 : capsAt[index];
    return code === undefined ? [] : [{ code, from: left + from, to: left + (capsAt[index + 1] ?? across) }];
  });
  return { width: across, height, top, keys };
}
