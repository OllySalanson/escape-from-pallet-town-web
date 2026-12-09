import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
  },
}));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn() } }));

import type { DefeatBeat } from '../run/defeatSequence';
import { DEFEAT_FIT_STEPS, fitDefeatStage } from './ExtractionScene';

/**
 * On a phone held upright nine figures stood three to a row, taller than the
 * stage: the first row's pictures were cut off above it and the caption's
 * PRESS OK below it (the phone hunt, 9 Dec 2026). The stage now gives up room a
 * step at a time until its line-up and caption fit, and these stand-ins say
 * how tall each part stands at each step, as a browser would lay it out.
 */
const STAGE = { top: 0, bottom: 374, padding: 8 };

interface Part {
  readonly position: string;
  getBoundingClientRect(): { top: number; bottom: number; height: number };
}

class Text {
  public textContent = '';
  public readonly parentElement: { getBoundingClientRect(): { height: number } } | null;
  public constructor(parentElement: { getBoundingClientRect(): { height: number } } | null = null) {
    this.parentElement = parentElement;
  }
}

function stageOf(
  fieldHeight: (steps: ReadonlySet<string>) => number,
  captionHeight: (headline: string, steps: ReadonlySet<string>) => number,
) {
  const steps = new Set<string>();
  const properties = new Map<string, string>();
  const caption = { getBoundingClientRect: (): { height: number } => ({ height: captionHeight(headline.textContent, steps) }) };
  const headline: Text = new Text(caption);
  const detail = new Text();
  const prompt = new Text();
  const roomHeight = () => {
    const need = Number.parseFloat(properties.get('--defeat-caption-need') ?? '0');
    return steps.has('is-snug') ? need : 134;
  };
  const field: Part = {
    position: 'relative',
    getBoundingClientRect: () => {
      const top = STAGE.padding;
      return { top, bottom: top + fieldHeight(steps), height: fieldHeight(steps) };
    },
  };
  const room: Part = {
    position: 'relative',
    getBoundingClientRect: () => {
      const top = STAGE.padding + fieldHeight(steps) + 8;
      return { top, bottom: top + roomHeight(), height: roomHeight() };
    },
  };
  // Laid over the whole stage, and past it: never one of the parts that must fit.
  const flash: Part = { position: 'absolute', getBoundingClientRect: () => ({ top: -50, bottom: 900, height: 950 }) };
  const stage = {
    children: [flash, field, room],
    classList: {
      add: (name: string) => steps.add(name),
      remove: (...names: string[]) => names.forEach((name) => steps.delete(name)),
    },
    style: { setProperty: (name: string, value: string) => properties.set(name, value) },
    getBoundingClientRect: () => ({ top: STAGE.top, bottom: STAGE.bottom, height: STAGE.bottom - STAGE.top }),
    querySelector: (selector: string) =>
      ({ '[data-defeat-headline]': headline, '[data-defeat-detail]': detail, '[data-defeat-prompt]': prompt })[selector] ?? null,
    __part: 'stage',
  };
  vi.stubGlobal('getComputedStyle', (element: { position?: string; __part?: string }) =>
    element.__part === 'stage'
      ? { paddingTop: `${STAGE.padding}px`, paddingBottom: `${STAGE.padding}px`, position: 'absolute' }
      : { paddingTop: '0px', paddingBottom: '0px', position: element.position ?? 'static' },
  );
  return { stage: stage as unknown as HTMLElement, steps, properties, headline, detail, prompt };
}

const beats: DefeatBeat[] = [
  { id: 'fall', headline: 'CHARMANDER FAINTED.', detail: 'The only one you brought.', prompt: 'PRESS SPACE' },
  { id: 'taken', headline: 'THE RAID KEPT IT ALL.', detail: 'Everything in the pack.', prompt: 'PRESS SPACE' },
  { id: 'held', headline: 'YOUR PARTNER CAME HOME.', detail: 'CHARMANDER is your partner.', prompt: 'PRESS SPACE FOR THE RESULT' },
];
/** Each beat's caption as tall as its words make it: the partner's the tallest. */
const captionOf = (headline: string): number => ({ 'CHARMANDER FAINTED.': 94, 'THE RAID KEPT IT ALL.': 111, 'YOUR PARTNER CAME HOME.': 128 })[headline] ?? 60;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the defeat's stage on a window too short for its line-up", () => {
  it('takes no step where the line-up and its caption already fit', () => {
    const { stage, steps } = stageOf(() => 150, captionOf);
    fitDefeatStage(stage, beats);
    expect([...steps]).toEqual([]);
  });

  it('gives up room a step at a time, in order, and stops at the first that fits', () => {
    // Three rows of three, then two rows once five stand in one.
    const heights: Record<string, number> = { '': 368, 'is-snug': 368, 'is-snug is-five': 240, 'is-snug is-five is-low': 216 };
    const { stage, steps } = stageOf((on) => heights[DEFEAT_FIT_STEPS.filter((step) => on.has(step)).join(' ')] ?? 150, captionOf);
    fitDefeatStage(stage, beats);
    expect([...steps]).toEqual(['is-snug', 'is-five', 'is-low']);
  });

  it('takes every step for a line-up that is still too tall, rather than leaving it as it was', () => {
    const { stage, steps } = stageOf(() => 500, captionOf);
    fitDefeatStage(stage, beats);
    expect([...steps]).toEqual([...DEFEAT_FIT_STEPS]);
  });

  it('starts from nothing taken each time, so a window grown back gets its room back', () => {
    const tall = { value: 368 };
    const { stage, steps } = stageOf(() => tall.value, captionOf);
    fitDefeatStage(stage, beats);
    expect(steps.size).toBeGreaterThan(0);
    tall.value = 150;
    fitDefeatStage(stage, beats);
    expect([...steps]).toEqual([]);
  });

  it("measures the caption's room again at every step, since a step can give its words fewer lines", () => {
    // A phone on its side: two rows at the least they take, and a caption that
    // fits only once its frame closes round its words.
    const { stage, steps, properties } = stageOf(
      (on) => (on.has('is-small') ? 150 : 300),
      (headline, on) => captionOf(headline) - (on.has('is-trim') ? 12 : 0),
    );
    STAGE.bottom = 298;
    try {
      fitDefeatStage(stage, beats);
    } finally {
      STAGE.bottom = 374;
    }
    expect([...steps]).toEqual([...DEFEAT_FIT_STEPS]);
    expect(properties.get('--defeat-caption-need')).toBe('116px');
  });

  it('has a rule in the stylesheet for every step it takes', () => {
    const stylesheet = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    for (const step of DEFEAT_FIT_STEPS) {
      // Bare, or for one kind of loss: the clock stands aside only where there is one.
      expect(stylesheet).toMatch(new RegExp(`\\.defeat-stage(\\[data-cause='\\w+'\\])?\\.${step} \\{`));
    }
  });

  it("keeps the caption's room for the tallest of its own beats' words, and puts back the words on screen", () => {
    const { stage, properties, headline, detail, prompt } = stageOf(() => 150, captionOf);
    headline.textContent = 'CHARMANDER FAINTED.';
    detail.textContent = 'The only one you brought.';
    prompt.textContent = 'PRESS SPACE';
    fitDefeatStage(stage, beats);
    expect(properties.get('--defeat-caption-need')).toBe('128px');
    expect([headline.textContent, detail.textContent, prompt.textContent]).toEqual(['CHARMANDER FAINTED.', 'The only one you brought.', 'PRESS SPACE']);
  });
});
