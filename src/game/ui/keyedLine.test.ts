import type Phaser from 'phaser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetTouchPlay, setTouchPlay } from '../input/touchPlay';
import { addKeyedLine } from './keyedLine';

/**
 * A scene that measures text as one pixel a letter and eight high, and keeps
 * what was drawn; given `narrow` letters, those measure one and the rest five,
 * as the face draws 1 narrower than 2.
 */
function measuringScene(narrow = ''): Phaser.Scene {
  const text = (x: number, y: number, words: string) => {
    const object = {
      x,
      y,
      text: words,
      width: [...words].reduce((sum, letter) => sum + (narrow === '' ? 1 : narrow.includes(letter) ? 1 : 5), 0),
      height: 8,
      destroy() {},
      setPosition(nx: number, ny: number) {
        object.x = nx;
        object.y = ny;
        return object;
      },
    };
    return object;
  };
  const container = (x: number, y: number) => {
    const object = {
      x,
      y,
      width: 0,
      height: 0,
      list: [] as unknown[],
      gone: [] as (() => void)[],
      input: undefined as { hitAreaCallback(area: unknown, x: number, y: number): boolean } | undefined,
      heard: {} as Record<string, (pointer: unknown, x: number, y: number, event: { stopPropagation(): void }) => void>,
      get displayOriginX() {
        return object.width / 2;
      },
      get displayOriginY() {
        return object.height / 2;
      },
      setInteractive(input: { hitAreaCallback(area: unknown, x: number, y: number): boolean }) {
        object.input = input;
        return object;
      },
      on(event: string, run: (pointer: unknown, x: number, y: number, event: { stopPropagation(): void }) => void) {
        object.heard[event] = run;
        return object;
      },
      add(child: unknown) {
        object.list.push(child);
        return object;
      },
      removeAll() {
        object.list = [];
        return object;
      },
      once(event: string, run: () => void) {
        if (event === 'destroy') {
          object.gone.push(run);
        }
        return object;
      },
      destroy() {
        for (const run of object.gone) run();
      },
      setSize(width: number, height: number) {
        object.width = width;
        object.height = height;
        return object;
      },
    };
    return object;
  };
  const graphics = () => {
    const object = { rects: [] as number[][], fillStyle: () => object, fillRect: (...rect: number[]) => (object.rects.push(rect), object) };
    return object;
  };
  // Drawn twice over: a fingertip of 44 CSS pixels is 22 of the game's.
  return { add: { text, container, graphics }, scale: { height: 100 }, game: { canvas: { getBoundingClientRect: () => ({ height: 200 }) } } } as unknown as Phaser.Scene;
}

/** What the stand-in container lets a test ask of a tap. */
interface TappedStandIn {
  readonly displayOriginX: number;
  readonly displayOriginY: number;
  readonly input?: { hitAreaCallback(area: unknown, x: number, y: number): boolean };
  readonly heard: Record<string, (pointer: unknown, x: number, y: number, event: { stopPropagation(): void }) => void>;
}

const STYLE = { fontFamily: 'x', fontSize: '8px', color: '#000', capFill: 0, capInk: '#fff' };

describe('a line naming its keys', () => {
  afterEach(() => resetTouchPlay());

  /**
   * The phone hunt, 5 Dec 2026: on the touch pad the line was one text, and its
   * container was never sized, so it was none high. POKéMON JUMP's plate stacks
   * its lines by their heights, and on a phone its "[who plays]" stood under
   * the plate, through the bar running down to the start.
   */
  it('is as big on the touch pad as the words it draws, as it is with keycaps', () => {
    setTouchPlay(true);
    const touch = addKeyedLine(measuringScene(), 0, 0, '[OK] jump', STYLE, [0.5, 0]);
    expect(touch.container.width).toBe(touch.width);
    expect(touch.container.height).toBe(touch.height);
    expect(touch.height).toBeGreaterThan(0);

    setTouchPlay(false);
    const keys = addKeyedLine(measuringScene(), 0, 0, '[SPACE] jump', STYLE, [0.5, 0]);
    expect(keys.container.width).toBe(keys.width);
    expect(keys.container.height).toBe(keys.height);
  });

  // The missions first-hour playtest, 6 Dec 2026: the harbour's first hint,
  // WALK UP TO A POKÉ BALL AND PRESS SPACE, stood its plate wider past SPACE's
  // cap than before its first word, because the gap for words after a cap was
  // counted when none came.
  it('ends at its last cap when nothing comes after it, and keeps the gap before words that do', () => {
    setTouchPlay(false);
    // 'PRESS' is five and its gap four, and the cap its five letters and two pixels each side.
    expect(addKeyedLine(measuringScene(), 0, 0, 'PRESS [SPACE]', STYLE).width).toBe(5 + 4 + 5 + 4);
    // Words after the cap stand as far from it as the words before it do.
    expect(addKeyedLine(measuringScene(), 0, 0, 'PRESS [SPACE] NOW', STYLE).width).toBe(5 + 4 + 5 + 4 + 4 + 3);
  });

  // The phone hunt, 6 Dec 2026: POKéMON JUMP was up when a touch started touch
  // play, the pad's words were written into caps sized for the keys' words,
  // and "BACK" ran out of a cap sized for "ESC" into "stop".
  it('is drawn again the other way when touch play starts or stops under it', () => {
    setTouchPlay(false);
    const line = addKeyedLine(measuringScene(), 0, 0, '[SPACE] jump · [ESC] stop', STYLE, [0.5, 0]);
    const parts = () => (line.container as unknown as { list: { text?: string }[] }).list.filter((part) => part.text !== undefined).map((part) => part.text);
    expect(parts()).toEqual(['SPACE', 'jump', '·', 'ESC', 'stop']);
    const capped = line.width;

    setTouchPlay(true);
    expect(parts()).toEqual(['OK', 'jump', '·', 'BACK', 'stop']);
    expect(line.width).toBe(capped - 'SPACE'.length + 'OK'.length - 'ESC'.length + 'BACK'.length);
    expect(line.container.width).toBe(line.width);

    setTouchPlay(false);
    expect(parts()).toEqual(['SPACE', 'jump', '·', 'ESC', 'stop']);
    expect(line.width).toBe(capped);

    // Gone from the scene, it is never drawn again.
    (line.container as unknown as { destroy(): void }).destroy();
    setTouchPlay(true);
    expect(parts()).toEqual(['SPACE', 'jump', '·', 'ESC', 'stop']);
  });

  // Olly, 22 Dec 2026, of the lettering on every screen: a cap stood off its
  // own words and the dot leaned on them, "SPACE  jump·ESC".
  it('spaces a line evenly, whatever it was typed with: words close to their own cap, the dot halfway between two keys', () => {
    setTouchPlay(false);
    const drawn = (line: string): { text: string; from: number; to: number }[] =>
      (addKeyedLine(measuringScene(), 0, 0, line, STYLE).container as unknown as { list: { text?: string; x: number; width: number }[] }).list
        .filter((part) => part.text !== undefined)
        .map((part) => ({ text: part.text!, from: part.x, to: part.x + part.width }));
    const [space, jump, dot, esc, stop] = drawn('[SPACE] jump · [ESC] stop');
    // A cap's two pixels of paper stand between its letters and its edge.
    const close = jump.from - space.to - 2;
    expect(stop.from - esc.to - 2).toBe(close);
    expect(dot.from - jump.to).toBe(esc.from - 2 - dot.to);
    expect(dot.from - jump.to).toBeGreaterThan(close);
    // Two keys with no dot between them stand further apart still.
    const [, turn, x] = drawn('[R] turn   [X] put away');
    expect(x.from - 2 - turn.to).toBeGreaterThan(dot.from - jump.to);
  });

  it("caps the pad's own buttons, and says a letter key by the word on its button", () => {
    setTouchPlay(true);
    const said = (line: string) => (addKeyedLine(measuringScene(), 0, 0, line, STYLE).container as unknown as { list: { text?: string }[] }).list.flatMap((part) => part.text ?? []);
    expect(said('[ARROWS] choose · [SPACE] select')).toEqual(['D-PAD', 'choose', '·', 'OK', 'select']);
    expect(said('[SPACE] again · [TAB] who plays · [ESC] leave')).toEqual(['OK', 'again', '·', 'WHO PLAYS', '·', 'BACK', 'leave']);
    expect(said('[ESC] back')).toEqual(['BACK']);
    expect(said('[Q][E] box')).toEqual(['< BOX >']);
  });

  // THE COIN TELESCOPE's bar, 5 Dec 2026: words with no outline are no taller
  // than a cap's letters, and the cap's letters stood a pixel below them.
  it('stands a cap\'s letters level with the words beside them when the words have no outline', () => {
    setTouchPlay(false);
    const line = addKeyedLine(measuringScene(), 0, 0, '[ESC] back', STYLE);
    const texts = (line.container as unknown as { list: { text?: string; y: number }[] }).list.filter((part) => part.text !== undefined);
    const key = texts.find((part) => part.text === 'ESC');
    const words = texts.find((part) => part.text?.includes('back'));
    // Compared with ===: the words stand at -0, a cap's letters at +0, and toBe tells them apart.
    expect(key !== undefined && words !== undefined && key.y === words.y).toBe(true);
  });

  // The non-gamer pass, 6 Dec 2026: MEOWTH'S HOARD's "1 BOLTHOLE KEY" stood
  // six screen pixels left of "2 WATER CUSHION" under it.
  it('stands the words after any number key at one place, whichever digit it is', () => {
    const scene = measuringScene('1');
    const wordsAt = (line: string): number => {
      const drawn = addKeyedLine(scene, 0, 0, line, STYLE).container as unknown as { list: { text?: string; x: number }[] };
      return drawn.list.find((part) => part.text === 'THING')!.x;
    };
    expect(wordsAt('[1] THING')).toBe(wordsAt('[2] THING'));
    expect(wordsAt('[1] THING')).toBe(wordsAt('[4] THING'));
    // The narrow digit stands in the middle of its cap, not at its left edge.
    const one = addKeyedLine(scene, 0, 0, '[1] THING', STYLE).container as unknown as { list: { text?: string; x: number; rects?: number[][] }[] };
    const cap = one.list.find((part) => part.rects)!.rects![0];
    const digit = one.list.find((part) => part.text === '1')!;
    expect(digit.x - cap[0]).toBeGreaterThan(2);
  });
});

/**
 * The new-phone testers, 22 Dec 2026: `[OK] LOOK DOWN` at THE RAID ARENA's rail
 * looks like a button, and a tap on it went through to the floor and walked the
 * player nine steps away, four times out of four.
 */
describe('a tap on a key a line draws', () => {
  let sent: string[] = [];
  beforeEach(() => {
    sent = [];
    vi.stubGlobal('KeyboardEvent', class { public constructor(type: string, init: object) { Object.assign(this, { type }, init); } });
    vi.stubGlobal('document', { activeElement: null, body: { dispatchEvent: (event: { type: string; code: string }) => sent.push(`${event.type} ${event.code}`) } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    resetTouchPlay();
  });

  /** Taps `across`, `down` from the line's own top left, as Phaser hands a point on a container over, and says whether what is behind heard it too. */
  const tap = (line: ReturnType<typeof addKeyedLine>, across: number, down = 4): { readonly keys: string[]; readonly fellThrough: boolean } => {
    const on = line.container as unknown as TappedStandIn;
    const [x, y] = [across + on.displayOriginX, down + on.displayOriginY];
    sent = [];
    let fellThrough = true;
    if (on.input?.hitAreaCallback(undefined, x, y)) {
      on.heard.pointerdown(undefined, x, y, { stopPropagation: () => (fellThrough = false) });
    }
    return { keys: sent, fellThrough };
  };
  const pressed = (code: string) => ({ keys: [`keydown ${code}`, `keyup ${code}`], fellThrough: false });

  it.each([true, false])('presses it, on its cap and on its words, and the floor behind never hears (touch: %s)', (touch) => {
    setTouchPlay(touch);
    const line = addKeyedLine(measuringScene(), 0, 0, '[SPACE] LOOK DOWN', STYLE);
    for (const across of [1, 6, line.width - 1]) {
      expect(tap(line, across)).toEqual(pressed('Space'));
    }
    expect(tap(line, line.width + 20)).toEqual({ keys: [], fellThrough: true });
  });

  it.each([true, false])('presses the one tapped of several (touch: %s)', (touch) => {
    setTouchPlay(touch);
    const line = addKeyedLine(measuringScene(), 0, 0, '[SPACE] again · [TAB] who plays · [ESC] leave', STYLE);
    expect(tap(line, 2)).toEqual(pressed('Space'));
    expect(tap(line, line.width / 2)).toEqual(pressed('Tab'));
    expect(tap(line, line.width - 2)).toEqual(pressed('Escape'));
  });

  it.each([true, false])('leaves alone words that are no one key\'s (touch: %s)', (touch) => {
    setTouchPlay(touch);
    const asked = addKeyedLine(measuringScene(), 0, 0, 'Choose a POKéMON  [ESC] cancel', STYLE);
    expect(tap(asked, 3)).toEqual({ keys: [], fellThrough: true });
    expect(tap(asked, asked.width - 2)).toEqual(pressed('Escape'));
    const walk = addKeyedLine(measuringScene(), 0, 0, '[ARROWS] WALK', STYLE);
    expect(tap(walk, 3)).toEqual({ keys: [], fellThrough: true });
    // A line that is one key and ends on it says to press it from its first word.
    expect(tap(addKeyedLine(measuringScene(), 0, 0, 'PRESS [SPACE]', STYLE), 1)).toEqual(pressed('Space'));
  });

  it('answers a whole fingertip where nothing else is near, and only its own plate anywhere else', () => {
    setTouchPlay(true);
    const roomy = addKeyedLine(measuringScene(), 0, 0, '[SPACE] LOOK DOWN', { ...STYLE, fingertip: true });
    const close = addKeyedLine(measuringScene(), 0, 0, '[SPACE] LOOK DOWN', STYLE);
    expect([-7, 15].map((down) => tap(roomy, 4, down).fellThrough)).toEqual([false, false]);
    expect([-7, 15].map((down) => tap(close, 4, down).fellThrough)).toEqual([true, true]);
    setTouchPlay(false);
    expect(tap(roomy, 4, -7).fellThrough).toBe(true);
  });

  it('is left to whoever answers its taps already', () => {
    const row = addKeyedLine(measuringScene(), 0, 0, '[1] REPEL', { ...STYLE, ownTaps: true });
    expect(tap(row, 3)).toEqual({ keys: [], fellThrough: true });
  });
});
