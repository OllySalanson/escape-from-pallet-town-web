import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Geom: {
      Rectangle: class {
        public readonly x: number;
        public readonly y: number;
        public readonly width: number;
        public readonly height: number;
        public constructor(x: number, y: number, width: number, height: number) {
          this.x = x;
          this.y = y;
          this.width = width;
          this.height = height;
        }
        public static Contains(): boolean {
          return true;
        }
      },
    },
    GameObjects: {
      Container: class {
        public x: number;
        public y: number;
        public constructor(scene: unknown, x: number, y: number) {
          this.scene = scene;
          this.x = x;
          this.y = y;
        }
        public readonly list: unknown[] = [];
        public depth = 0;
        public scene: unknown;
        public destroyed = 0;
        public add(child: unknown): this {
          this.list.push(child);
          return this;
        }
        public setDepth(depth: number): this {
          this.depth = depth;
          return this;
        }
        public destroy(): void {
          this.destroyed += 1;
        }
        public setScrollFactor(): this {
          return this;
        }
      },
    },
  },
}));

const page = vi.hoisted(() => ({ moves: false }));
vi.mock('./canvasDip', async (original) => ({ ...(await original<object>()), canvasDips: () => page.moves }));

import { trainerChallengePrompt } from '../world/trainerEngagement';
import { setTouchPlay } from '../input/touchPlay';
import { ChoicePrompt, TOUCH_ANSWER_ROW, lastPromptAnswer } from './ChoicePrompt';

/** A text that keeps what it says, which is all the prompt draws its cursor with. */
class FakeText {
  public text: string;
  public x: number;
  public y: number;
  public color = '';
  public hitArea: { x: number; y: number; width: number; height: number } | null = null;
  public constructor(text: string, x: number, y: number) {
    this.text = text;
    this.x = x;
    this.y = y;
  }
  /** Seven pixels a letter: near enough Orange Kid at dialogue size. */
  public get width(): number {
    return this.text.length * 7;
  }
  public setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }
  public setText(text: string): this {
    this.text = text;
    return this;
  }
  /** The width a question's text wraps at (its style's `wordWrap`), seven pixels a letter, as Phaser wraps: at spaces only. */
  public wrapWidth = Number.POSITIVE_INFINITY;
  public getWrappedText(text = this.text): string[] {
    return text.split('\n').flatMap((line) => {
      const rows: string[] = [];
      let row = '';
      for (const word of line.split(' ')) {
        const next = row ? `${row} ${word}` : word;
        if (row && next.length * 7 > this.wrapWidth) {
          rows.push(row);
          row = word;
        } else {
          row = next;
        }
      }
      rows.push(row);
      return rows;
    });
  }
  public setColor(color: string): this {
    this.color = color;
    return this;
  }
  public scrollFactor = 1;
  public setScrollFactor(factor: number): this {
    this.scrollFactor = factor;
    return this;
  }
  public setInteractive(config: { hitArea: FakeText['hitArea'] }): this {
    this.hitArea = config.hitArea;
    return this;
  }
  public visible = true;
  public setVisible(visible: boolean): this {
    this.visible = visible;
    return this;
  }
  public disableInteractive(): this {
    this.hitArea = null;
    return this;
  }
  public readonly handlers = new Map<string, () => void>();
  public on(event: string, handler: () => void): this {
    this.handlers.set(event, handler);
    return this;
  }
}

const anything = (): unknown => new Proxy(() => anything(), { get: () => anything });

function ask(options: readonly string[], selected: number, y = 200, lines: readonly string[] = ['A question?'], width = 300) {
  const texts: FakeText[] = [];
  const scene = {
    add: {
      graphics: anything,
      text: (x: number, y: number, label: string, style?: { wordWrap?: { width: number } }) => {
        const text = new FakeText(label, x, y);
        text.wrapWidth = style?.wordWrap?.width ?? Number.POSITIVE_INFINITY;
        texts.push(text);
        return text;
      },
      existing: () => undefined,
    },
  };
  const chosen: number[] = [];
  const prompt = new ChoicePrompt(scene as never, {
    x: 0,
    y,
    width,
    height: 60,
    lines,
    options,
    selected,
    onChoose: (index) => chosen.push(index),
  });
  return {
    texts,
    prompt,
    chosen,
    scene: scene as never,
    highlighted: () => [prompt.highlighted],
  };
}

describe('a choice in the world', () => {
  it('stays on BACK AWAY when the key points at it, so a trainer is never challenged by a press towards the safe answer', () => {
    const challenge = trainerChallengePrompt('LASS ADA');
    const { prompt, chosen, highlighted } = ask(challenge.options, challenge.selected);
    expect(highlighted()).toEqual([challenge.options[challenge.selected]]);

    // Right and Down point at BACK AWAY, which is already the last option.
    expect(prompt.moveSelection(1)).toBe(false);
    prompt.confirm();
    expect(challenge.options[chosen[0]]).toBe(challenge.options[challenge.selected]);
    expect(highlighted()).toEqual([challenge.options[challenge.selected]]);
  });

  it('rests on the end a key points at, however often it is pressed, as FireRed’s YES/NO box does', () => {
    const { prompt, highlighted } = ask(['YES', 'NO'], 1);

    expect(prompt.moveSelection(-1)).toBe(true);
    expect(highlighted()).toEqual(['YES']);
    // A second Left (or Up) after it is still YES - it used to toggle back to NO.
    expect(prompt.moveSelection(-1)).toBe(false);
    expect(highlighted()).toEqual(['YES']);
    expect(prompt.selected).toBe(0);

    expect(prompt.moveSelection(1)).toBe(true);
    expect(prompt.moveSelection(1)).toBe(false);
    expect(highlighted()).toEqual(['NO']);
  });

  it('walks a longer list one option a press and stops at either end', () => {
    const { prompt } = ask(['B1F', '1F', '2F', 'EXIT'], 1);
    prompt.moveSelection(1);
    prompt.moveSelection(1);
    prompt.moveSelection(1);
    expect(prompt.selected).toBe(3);
    for (let press = 0; press < 6; press += 1) prompt.moveSelection(-1);
    expect(prompt.selected).toBe(0);
  });
});

describe('a question on a phone (speechBox.ts)', () => {
  /** The box of a small phone, over a screen 282 tall. */
  const askBig = (lines: readonly string[], y = 198) => {
    const texts: FakeText[] = [];
    const scene = {
      scale: { height: 282 },
      add: {
        graphics: anything,
        text: (x: number, top: number, label: string, style?: { fontSize?: string; wordWrap?: { width: number } }) => {
          const text = new FakeText(label, x, top);
          text.wrapWidth = style?.wordWrap?.width ?? Number.POSITIVE_INFINITY;
          sizes.push(style?.fontSize ?? '');
          texts.push(text);
          return text;
        },
        existing: () => undefined,
      },
    };
    const sizes: string[] = [];
    const prompt = new ChoicePrompt(scene as never, {
      x: 4,
      y,
      width: 366,
      height: 80,
      padding: 8,
      paddingHorizontal: 10,
      fontSize: '25px',
      lines,
      options: ['YES', 'NOT NOW'],
      onChoose: () => undefined,
    });
    return { prompt, sizes, texts };
  };

  it('is asked and answered big, each answer a fingertip tall', () => {
    const { prompt, sizes, texts } = askBig(['A question?']);
    expect(new Set(sizes)).toEqual(new Set(['25px']));
    const [, yes, no] = texts;
    expect(no.y - yes.y).toBeGreaterThanOrEqual(TOUCH_ANSWER_ROW);
    expect(prompt.rects[0]).toMatchObject({ y: 198, height: 80 });
  });

  it('grows for a question of three rows and keeps its foot where it was, or its head at the top of the screen', () => {
    // Seven pixels a letter, 346 a row: 49 letters.
    const long = `${'word '.repeat(24)}end?`;
    const [low] = askBig([long]).prompt.rects;
    expect(low.height).toBeGreaterThan(80);
    expect(low.y + low.height).toBe(278);
    const [high] = askBig([long], 4).prompt.rects;
    expect(high.y).toBe(4);
  });
});

describe('a picture for each answer', () => {
  /** "TAKE EEVEE" and "NOT NOW", each with what it comes to. */
  const pictures = () => {
    const held: { readonly things: unknown[]; visible: boolean }[] = [];
    const scene = {
      add: {
        graphics: anything,
        text: (x: number, y: number, label: string) => new FakeText(label, x, y),
        container: (_x: number, _y: number, things: unknown[]) => {
          const one = { things, visible: true, setVisible: (visible: boolean) => ((one.visible = visible), one) };
          held.push(one);
          return one;
        },
        existing: () => undefined,
      },
    };
    const prompt = new ChoicePrompt(scene as never, {
      x: 0,
      y: 200,
      width: 300,
      height: 60,
      lines: [],
      options: ['TAKE EEVEE', 'NOT NOW'],
      picture: ['SAFE: EEVEE', 'AT HOME: EEVEE'].map((says) => ({ says, draw: () => [says as never] })),
      onChoose: () => undefined,
    });
    return { prompt, held, seen: () => held.filter(({ visible }) => visible).map(({ things }) => things) };
  };

  it('is seen, and said, while the cursor is on that answer and no longer', () => {
    const { prompt, held, seen } = pictures();
    expect(held).toHaveLength(2);
    expect(seen()).toEqual([['SAFE: EEVEE']]);
    expect(prompt.question).toEqual(['SAFE: EEVEE']);
    prompt.moveSelection(1);
    expect(seen()).toEqual([['AT HOME: EEVEE']]);
    expect(prompt.question).toEqual(['AT HOME: EEVEE']);
    prompt.moveSelection(-1);
    expect(seen()).toEqual([['SAFE: EEVEE']]);
  });
});

describe('the question over the answers', () => {
  // The first session's look, 9 Dec 2026: Joy's question at 1280x720 read
  // "Shall I heal CHARMANDER? It takes 0:35 off your next / raid.", its last
  // word alone under a full row, where the dialogue box keeps it company.
  const joy = 'Shall I heal CHARMANDER? It takes 0:35 off your next raid.';

  it('never ends on a word alone: the word before it is carried down to keep it company', () => {
    // 380 pixels to wrap in at seven a letter: "... off your next" fills the row, "raid." would stand alone.
    const { texts } = ask(['YES', 'NOT NOW'], 0, 200, [joy], 400);
    expect(texts[0].getWrappedText(joy).at(-1)).toBe('raid.');
    expect(texts[0].text).toBe('Shall I heal CHARMANDER? It takes 0:35 off your\nnext raid.');
  });

  it('is left as it is when it ends on more than a word', () => {
    // 350 to wrap in: "next raid." goes down together.
    const { texts } = ask(['YES', 'NOT NOW'], 0, 200, [joy], 370);
    expect(texts[0].getWrappedText(joy).at(-1)).toBe('next raid.');
    expect(texts[0].text).toBe(joy);
    expect(ask(['YES', 'NO'], 0).texts[0].text).toBe('A question?');
  });
});

describe('the answer it was given (the phone hunt, 9 Dec 2026)', () => {
  it('is the one a tap confirmed, though the cursor stood on another the frame before', () => {
    const { texts, scene, chosen } = ask(['YES', 'NOT NOW'], 0);
    expect(lastPromptAnswer(scene)).toBeNull();
    // A tap on NOT NOW moves the cursor and confirms in the one press.
    texts[texts.length - 1].handlers.get('pointerdown')!();
    expect(chosen).toEqual([1]);
    expect(lastPromptAnswer(scene)).toEqual({ n: 1, label: 'NOT NOW', options: ['YES', 'NOT NOW'] });
  });

  it('counts each answer in the scene, so the same answer twice is two answers', () => {
    const { prompt, scene } = ask(['YES', 'NO'], 1);
    prompt.confirm();
    prompt.confirm();
    expect(lastPromptAnswer(scene)).toMatchObject({ n: 2, label: 'NO' });
  });
});

describe('a question under a camera that has scrolled', () => {
  it('has answers a pointer finds where they are drawn: a hit is tested against each one\'s own scroll factor', () => {
    const { texts } = ask(['YES', 'NOT NOW'], 0);
    expect(texts.slice(-2).map((text) => text.scrollFactor)).toEqual([0, 0]);
  });
});

describe('the answer window', () => {
  it('stands on top of the question box, so a question of two lines never has an answer printed over it', () => {
    const { texts } = ask(['YES', 'NOT NOW'], 0);
    const answers = texts.slice(-2);
    // The question box is y 0 to 60; every answer is above it.
    expect(answers.every((text) => text.y < 0)).toBe(true);
    // One under another, as FireRed's YES/NO is.
    expect(answers[0].x).toBe(answers[1].x);
    expect(answers[1].y).toBeGreaterThan(answers[0].y);
  });

  it('stands at the right end of the box, as wide as its longest answer', () => {
    const { texts } = ask(['YES', 'NOT NOW'], 0);
    const longest = texts[texts.length - 1];
    expect(longest.x + longest.width).toBeLessThanOrEqual(300);
    expect(longest.x).toBeGreaterThan(150);
  });

  it('stands each answer a fingertip tall while the pad is up, and FireRed\'s 16 otherwise (the phone hunt, 9 Dec 2026)', () => {
    const rows = () => {
      const { texts } = ask(['YES', 'NOT NOW'], 0);
      const [yes, notNow] = texts.slice(-2);
      return { pitch: notNow.y - yes.y, hit: yes.hitArea!.height };
    };
    expect(rows()).toEqual({ pitch: 16, hit: 16 });
    setTouchPlay(true);
    try {
      // On a phone a game pixel is a CSS pixel: 16 touching rows answered the other way a few pixels off.
      expect(rows()).toEqual({ pitch: TOUCH_ANSWER_ROW, hit: TOUCH_ANSWER_ROW });
      const { texts } = ask(['YES', 'NOT NOW'], 0);
      // Still on top of the question box, one under another.
      expect(texts.slice(-2).every((text) => text.y < 0)).toBe(true);
    } finally {
      setTouchPlay(false);
    }
  });

  it('answers a press anywhere on the row, not only on the letters', () => {
    const { texts } = ask(['YES', 'NOT NOW'], 0);
    const yes = texts[texts.length - 2];
    expect(yes.hitArea!.width).toBeGreaterThan(yes.width);
    expect(yes.hitArea!.height).toBeGreaterThanOrEqual(16);
    expect(yes.hitArea!.x).toBeLessThan(0);
  });

  it('writes every answer in full ink, so the one the cursor is not on never reads as one that cannot be chosen', () => {
    const { texts, prompt } = ask(['YES', 'NOT NOW'], 1);
    const [yes, notNow] = texts.slice(-2);
    expect(yes.color).toBe(notNow.color);
    prompt.moveSelection(-1);
    expect(prompt.highlighted).toBe('YES');
  });

  it('shares one frame line with the question box beneath it', () => {
    const { prompt } = ask(['YES', 'NOT NOW'], 0);
    // The answer window's bottom line is the box's top line, y 200.
    const bounds = prompt.bounds;
    expect(bounds.y + bounds.height).toBe(260);
    expect(bounds.y).toBeLessThan(200);
  });

  it('hangs its answers under a question seated at the top of the screen, never off it', () => {
    // Seated clear of somebody standing below (the race judge asking which stone):
    // there is no room above, so the answers share the box's bottom line instead.
    const { prompt } = ask(['THUNDER', 'FIRE', 'WATER', 'LEAF', 'MOON'], 0, 4);
    const bounds = prompt.bounds;
    expect(bounds.y).toBe(4);
    expect(bounds.y + bounds.height).toBeGreaterThan(4 + 60);
  });

  /**
   * The first look down into THE RAID ARENA's pit: the pit is the picture, and
   * JUMP IN is the one thing to press (`BaseScene.lookDown`). With nothing
   * asked there is no paper, and nothing but the answers stands on the screen.
   */
  it('stands alone in the box\'s right-hand corner when nothing is asked', () => {
    const { prompt, texts } = ask(['JUMP IN'], 0, 200, []);
    expect(texts.map(({ text }) => text)).toEqual(['JUMP IN']);
    const [answers, ...more] = prompt.rects;
    expect(more).toEqual([]);
    expect(answers.y + answers.height).toBe(260);
    expect(answers.x + answers.width).toBe(300);
    expect(prompt.bounds).toEqual(answers);
  });

  it('says where its box and its answers are apart, so a chip beside the answers is not stood aside for nothing', () => {
    const { prompt } = ask(['FLOOR 1', 'FLOOR 2', 'FLOOR 3', 'EXIT'], 0);
    const [box, answers] = prompt.rects;
    expect(box).toMatchObject({ x: 0, y: 200, width: 300, height: 60 });
    expect(answers.y + answers.height).toBe(201);
    expect(answers.width).toBeLessThan(300);
  });
});

describe('an answer given', () => {
  /** A question that takes itself down as it is answered, as every one in the game does. */
  const answered = (moves: boolean) => {
    page.moves = moves;
    const waiting: (() => void)[] = [];
    const asked = ask(['YES', 'NO'], 0);
    const prompt = asked.prompt as unknown as { y: number; depth: number; destroyed: number; destroy(fromScene?: boolean): void; confirm(): void; onChoose: () => void };
    (asked.scene as unknown as { time: unknown }).time = { delayedCall: (_ms: number, run: () => void) => waiting.push(run) };
    prompt.onChoose = () => prompt.destroy();
    return { ...asked, prompt, waiting, later: () => waiting.splice(0).forEach((run) => run()) };
  };

  it('stands one beat a pixel down under what is said next, dead to a press, and is gone', () => {
    const { prompt, texts, later } = answered(true);
    const seat = { y: prompt.y, depth: prompt.depth };
    prompt.confirm();
    expect(prompt.destroyed).toBe(0);
    expect(prompt.y).toBe(seat.y + 1);
    expect(prompt.depth).toBeLessThan(seat.depth);
    // The question goes at once; the two answers stay to be seen, and take nothing.
    expect(texts.map((text) => text.visible)).toEqual([false, true, true]);
    expect(texts.slice(1).map((text) => text.hitArea)).toEqual([null, null]);
    later();
    expect(prompt.destroyed).toBe(1);
  });

  it('is gone at once when it is backed out of, when its scene ends, and where nothing moves', () => {
    const backedOut = answered(true);
    backedOut.prompt.destroy();
    expect(backedOut.prompt.destroyed).toBe(1);
    const shut = answered(true);
    shut.prompt.onChoose = () => shut.prompt.destroy(true);
    shut.prompt.confirm();
    expect(shut.prompt.destroyed).toBe(1);
    const still = answered(false);
    still.prompt.confirm();
    expect([still.prompt.destroyed, still.waiting.length]).toEqual([1, 0]);
  });
});
