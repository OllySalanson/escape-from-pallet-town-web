import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Drives the real ExtractionScene through a lost raid's defeat sequence.
 *
 * The sequence sits between a defeat and the accounting the player needs, so the
 * things worth proving are the ones that could trap somebody: that a defeat
 * reaches it, that it never moves on without the player, that any key does move
 * it on from the very first frame, that the result screen is still what the
 * player is left holding, and that a second defeat on the same reused scene
 * object plays rather than inheriting the first one's finished state.
 */

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: vi.fn() },
}));

const overlayRoots: FakeRoot[] = [];
/** What was on screen each time the overlay measured it (`MenuOverlay.layout`). */
const laidOut: string[] = [];
vi.mock('../ui/MenuOverlay', () => ({
  MenuOverlay: class {
    public readonly root = new FakeRoot();
    private readonly onKeyDown: (event: KeyboardEvent) => void;
    /**
     * The real overlay claims the keyboard for the screen it draws, so the stand-in
     * has to as well: the result screen's keys now arrive through its overlay
     * rather than through a listener the scene attaches itself.
     */
    public constructor(_scene: unknown, _className: string, onKeyDown: (event: KeyboardEvent) => void) {
      overlayRoots.push(this.root);
      this.onKeyDown = onKeyDown;
      window.addEventListener('keydown', this.onKeyDown);
    }
    public focus(): void {}
    public layout(): void {
      laidOut.push(this.root.html);
    }
    /** The real one moves the cursor on an arrow key; nothing here is one. */
    public moveCursor(key: string): boolean {
      return key.startsWith('Arrow');
    }
    public destroy(): void {
      window.removeEventListener('keydown', this.onKeyDown);
    }
  },
  hpBar: () => '',
  pokemonAvatar: () => '',
}));

import { Bag } from '../items';
import { BULBASAUR, CHARMANDER, Pokemon } from '../pokemon';
import { RunManager } from '../run/RunManager';
import { buildExtractionReport, type ExtractionReport } from '../run/extractionReport';
import { ExtractionScene, haulGap, matesOverlap } from './ExtractionScene';

/**
 * Just enough DOM for the scene's own reads. The project runs its tests without
 * a browser environment, so the alternative to this is not testing the beats.
 */
class FakeElement {
  public dataset: Record<string, string> = {};
  public textContent = '';
  public readonly style: { visibility?: string } = {};
  public disabled = false;
  public onclick: (() => void) | undefined;
  public onpointerdown: (() => void) | undefined;
  public readonly offsetWidth = 0;
  public parentElement: FakeElement | undefined;
  public readonly classes = new Set<string>();
  public readonly classList = {
    add: (name: string) => this.classes.add(name),
    remove: (name: string) => this.classes.delete(name),
  };
  public isConnected = true;
  private readonly children = new Map<string, FakeElement>();
  private readonly listeners = new Map<string, (() => void)[]>();

  public addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  /** Fires what the browser would: the listeners for an event, each once. */
  public fire(type: string): void {
    const waiting = this.listeners.get(type) ?? [];
    this.listeners.delete(type);
    waiting.forEach((listener) => listener());
  }

  public child(selector: string): FakeElement {
    const existing = this.children.get(selector);
    if (existing) {
      return existing;
    }
    const created = new FakeElement();
    created.parentElement = this;
    this.children.set(selector, created);
    return created;
  }

  public querySelector(selector: string): FakeElement | null {
    return this.children.get(selector) ?? null;
  }
}

class FakeRoot {
  public html = '';
  public readonly classes = new Set<string>();
  public readonly classList = {
    add: (name: string) => this.classes.add(name),
    toggle: (name: string, on: boolean) => (on ? this.classes.add(name) : this.classes.delete(name)),
  };
  public readonly stage = new FakeElement();
  public readonly continueButton = new FakeElement();
  /** The last of the haul's tiles, where the markup has any. */
  public readonly lastTile = new FakeElement();

  public constructor() {
    this.stage.child('[data-defeat-headline]');
    this.stage.child('[data-defeat-detail]');
    this.stage.child('[data-defeat-prompt]');
  }

  public set innerHTML(value: string) {
    this.html = value;
    // A fresh render is a fresh stage, exactly as it is in the browser.
    this.stage.dataset = {};
  }

  public get innerHTML(): string {
    return this.html;
  }

  public setAttribute(): void {}

  public querySelector(selector: string): FakeElement | null {
    if (selector === '[data-defeat]') {
      return this.html.includes('data-defeat ') ? this.stage : null;
    }
    if (selector === '[data-continue]') {
      return this.html.includes('data-continue') ? this.continueButton : null;
    }
    return null;
  }

  public querySelectorAll(selector: string): FakeElement[] {
    return selector === '.result-tile' && this.html.includes('result-tile ') ? [this.lastTile] : [];
  }
}

interface Timer {
  readonly at: number;
  readonly callback: () => void;
  cancelled: boolean;
  remove(): void;
}

let keyListeners: ((event: KeyboardEvent) => void)[] = [];

beforeEach(() => {
  keyListeners = [];
  overlayRoots.length = 0;
  laidOut.length = 0;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      addEventListener: (type: string, listener: (event: KeyboardEvent) => void) => {
        if (type === 'keydown') {
          keyListeners.push(listener);
        }
      },
      removeEventListener: (_type: string, listener: (event: KeyboardEvent) => void) => {
        keyListeners = keyListeners.filter((entry) => entry !== listener);
      },
    },
  });
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'window');
});

function press(key: string, repeat = false): void {
  for (const listener of [...keyListeners]) {
    listener({ key, repeat, preventDefault: () => {} } as KeyboardEvent);
  }
}

/** Longer than a beat holds before it listens, so a press after it is a real answer. */
const READ_MS = 1_000;

interface Harness {
  readonly scene: ExtractionScene;
  readonly root: FakeRoot;
  readonly start: ReturnType<typeof vi.fn>;
  readonly advance: (ms: number) => void;
}

function createScene(): { scene: ExtractionScene; start: ReturnType<typeof vi.fn>; advance: (ms: number) => void } {
  const scene = Object.create(ExtractionScene.prototype) as ExtractionScene;
  const start = vi.fn();
  const timers: Timer[] = [];
  let now = 0;
  const advance = (ms: number): void => {
    const until = now + ms;
    for (;;) {
      const due = timers
        .filter((timer) => !timer.cancelled && timer.at <= until)
        .sort((a, b) => a.at - b.at)[0];
      if (!due) {
        break;
      }
      due.cancelled = true;
      now = due.at;
      due.callback();
    }
    now = until;
  };

  Object.assign(scene as unknown as Record<string, unknown>, {
    cameras: {
      main: {
        fadeIn: vi.fn(),
        fadeOut: vi.fn(),
        // Fades resolve immediately so a hand-off is observable rather than
        // stranded in a callback nothing ever fires.
        once: (_event: string, callback: () => void) => callback(),
      },
    },
    scene: { start, manager: { keys: { base: {}, extraction: {} } } },
    events: { once: vi.fn(), off: vi.fn() },
    time: {
      get now(): number {
        return now;
      },
      delayedCall: (delayMs: number, callback: () => void): Timer => {
        const timer: Timer = {
          at: now + delayMs,
          callback,
          cancelled: false,
          remove: () => {
            timer.cancelled = true;
          },
        };
        timers.push(timer);
        return timer;
      },
    },
  });
  return { scene, start, advance };
}

const DURATION_MS = 300_000;

function defeatReport(secureSecond = true, cause: 'defeated' | 'timer' = 'defeated'): ExtractionReport {
  const party = [new Pokemon(CHARMANDER, 12), new Pokemon(BULBASAUR, 9)];
  const manager = new RunManager();
  const secureSlot = secureSecond ? { pokemon: [party[1]] } : {};
  manager.startRun(
    { party, items: [{ itemId: 'potion', quantity: 2 }] },
    { mapId: 'floodplain-relay', durationMs: DURATION_MS },
    secureSlot,
  );
  manager.tick(90_000);
  if (cause === 'defeated') {
    for (const member of party) {
      member.takeDamage(member.maxHp);
    }
  }
  const result = manager.resolveWipe(secureSlot);
  return buildExtractionReport({
    outcome: 'WIPED',
    cause,
    snapshot: manager.snapshot(),
    durationMs: DURATION_MS,
    lost: { pokemon: result.lostPokemon, items: result.lostItems },
    carriedOut: new Bag().toJSON(),
    lastStand: party[0],
    saved: true,
  });
}

function escapeReport(): ExtractionReport {
  const manager = new RunManager();
  manager.startRun(
    { party: [new Pokemon(CHARMANDER, 12)], items: [] },
    { mapId: 'floodplain-relay', durationMs: DURATION_MS },
  );
  const result = manager.resolveEscape();
  return buildExtractionReport({
    outcome: 'ESCAPED',
    snapshot: manager.snapshot(),
    durationMs: DURATION_MS,
    banked: { pokemon: result.bankedPokemon, items: result.bankedItems },
    saved: true,
  });
}

/** `full` opens a raid that got out on its full report rather than its moment (`run/resultMoment.ts`). */
function open(report: ExtractionReport, full = false): Harness {
  const { scene, start, advance } = createScene();
  scene.init({ report });
  (scene as unknown as { fullReport: boolean }).fullReport = full;
  scene.create();
  return { scene, root: overlayRoots[overlayRoots.length - 1], start, advance };
}

describe('the result screen on a defeat', () => {
  it('accounts for a lost raid on the wood floor, never on a sheet of white', () => {
    const { root, advance } = open(defeatReport());
    readThrough(advance);

    expect(root.html).toContain('extraction-lost');
    expect(root.classes.has('wood-floor')).toBe(true);
    expect(root.classes.has('is-moment')).toBe(false);
    expect(root.html).toContain('class="px-window extraction-verdict px-plate px-tone-risk"');
  });

  it('opens on the fallen party rather than straight on the ledger', () => {
    const { root } = open(defeatReport());

    expect(root.html).toContain('defeat-stage');
    expect(root.html).toContain('Charmander');
    expect(root.html).toContain('/assets/pokemon/front/4.png');
    // The gamble, drawn: one figure taken off the body, one held by the slot.
    expect(root.html).toContain('data-fate="taken"');
    expect(root.html).toContain('data-fate="held"');
    // Supplies at stake are drawn with the game's own item art, never a glyph.
    expect(root.html).toContain('/assets/icons/potion.png');
    expect(root.html).not.toContain('data-continue');
  });

  it('opens a raid lost to the clock on the clock ringing out over the party still standing', () => {
    const { root, advance } = open(defeatReport(true, 'timer'));
    const headline = root.stage.child('[data-defeat-headline]');

    expect(root.html).toContain('data-cause="timer"');
    expect(root.html).toContain('/assets/icons/raid-clock.png');
    expect(root.html).toContain('Out of time');
    advance(READ_MS);
    expect(root.stage.dataset.beat).toBe('clock');
    expect(headline.textContent).toBe('THE CLOCK RAN OUT.');

    press(' ');
    expect(root.stage.dataset.beat).toBe('clock taken');
    expect(headline.textContent).toBe('THE RAID KEPT THEM.');
  });

  it('plays its beats in order on the key it advertises, keeping each one as it reaches the next', () => {
    const { root, advance } = open(defeatReport());
    const headline = root.stage.child('[data-defeat-headline]');

    advance(READ_MS);
    expect(root.stage.dataset.beat).toBe('fall');
    expect(headline.textContent).toBe('CHARMANDER FAINTED.');

    press(' ');
    expect(root.stage.dataset.beat).toBe('fall taken');
    expect(headline.textContent).toBe('THEY STRIPPED YOU.');

    advance(READ_MS);
    press(' ');
    expect(root.stage.dataset.beat).toBe('fall taken held');
    expect(headline.textContent).toBe('THE LOCKER HELD.');
  });

  /** The captain's whole complaint: it moved on while he was still reading. */
  it('never advances on its own, however long it is left alone', () => {
    const { root, advance } = open(defeatReport());

    advance(60_000);

    expect(root.html).toContain('defeat-stage');
    expect(root.html).not.toContain('data-continue');
    expect(root.stage.dataset.beat).toBe('fall');
    expect(root.stage.child('[data-defeat-prompt]').textContent).toBe('PRESS SPACE');
  });

  it('holds the last beat until the player asks for the accounting', () => {
    const { root, start, advance } = open(defeatReport());

    advance(READ_MS);
    press(' ');
    advance(READ_MS);
    press(' ');
    expect(root.stage.child('[data-defeat-prompt]').textContent).toBe(
      'PRESS SPACE FOR THE RESULT',
    );
    advance(60_000);
    expect(root.html).toContain('defeat-stage');

    press(' ');
    expect(root.html).toContain('extraction-lost');
    expect(root.html).toContain('data-continue');
    // The verdict keeps a name whole on a line: THE LOCKER, with no-break spaces.
    expect(root.html).toContain('THE\u00a0LOCKER brought BULBASAUR home.');
    expect(root.html).toContain('<h2>Kept safe</h2>');
    // A raid ends on the harbour's quay, beside Bill, not inside Oak's Lab, so
    // the one way out says where it puts the player down.
    expect(root.html).toContain('data-continue>Back to the Arena</button>');
    expect(root.html).not.toContain('Back to the lab');

    advance(400);
    press('Enter');

    expect(start).toHaveBeenCalledWith('base', { arrival: 'raid', room: 'raid-arena', raidMood: 'groan' });
  });
});

describe('the result screen counts what it lists', () => {
  it('counts a lost pack among the entries gone for good, because it is drawn GONE under that heading', () => {
    const report: ExtractionReport = {
      ...defeatReport(),
      pack: { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'lost' },
    };
    // Charmander and the two Potions are the ledger; the pack is the third row
    // drawn GONE in the same window.
    expect(report.ledger.pokemon.length + report.ledger.items.length).toBe(2);
    const { root, advance } = open(report);
    readThrough(advance);

    expect(root.html).toContain('<h2>Gone for good</h2><small>3</small>');
  });

  it('does not count a pack that came home among what was banked', () => {
    const report: ExtractionReport = {
      ...escapeReport(),
      pack: { itemId: 'raid-pack', name: 'Raid Pack', squares: 18, fate: 'kept' },
    };
    // Charmander came home: one entry, and the pack is not a second.
    expect(report.ledger.pokemon.length + report.ledger.items.length).toBe(1);
    const { root } = open(report, true);

    expect(root.html).toContain('<h2>Brought home</h2><small>1</small>');
  });
});

describe('the result screen on what was put down', () => {
  it('says what went on the ground for room, and does not call it spent (playtest 43 B6)', () => {
    const report: ExtractionReport = {
      ...escapeReport(),
      spent: [],
      dropped: [{ itemId: 'parts-crate', label: 'Parts Crate', quantity: 1 }],
    };
    const { root } = open(report, true);

    expect(root.html).toContain('Put down to make room: a Parts Crate');
    expect(root.html).not.toMatch(/Used:[^<]*Parts Crate/);
  });

  it('says money put down as a sum, never a count', () => {
    const report: ExtractionReport = {
      ...escapeReport(),
      spent: [],
      dropped: [{ itemId: 'money', label: 'Pokédollars', quantity: 32 }],
    };
    expect(open(report, true).root.html).toContain('Put down to make room: ₽32');
  });
});

describe('the result screen on what a contract paid', () => {
  it('tags the contract reward as a reward, not as something banked from the field (playtest 43 B6)', () => {
    const manager = new RunManager();
    manager.startRun(
      { party: [new Pokemon(CHARMANDER, 12)], items: [] },
      { mapId: 'floodplain-relay', durationMs: DURATION_MS },
    );
    manager.registerFoundItem('cable-coil', 1);
    const result = manager.resolveEscape();
    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: DURATION_MS,
      banked: {
        pokemon: result.bankedPokemon,
        items: [...result.bankedItems, { itemId: 'super-potion', quantity: 1 }],
      },
      contractPaid: { pokemon: [], items: [{ itemId: 'super-potion', quantity: 1 }] },
      contract: { description: 'Recover the field kit', complete: true, reward: 'A Super Potion.' },
      carriedOut: { 'cable-coil': 1 },
      saved: true,
    });
    const { root } = open(report, true);
    // The haul is tiles, each saying what became of it in its colour, its mark
    // and its words for a reader; the contract row, which leads the pane once
    // banked, only mentions the Super Potion.
    const tileOf = (label: string) =>
      root.html.match(new RegExp(`<div class="px-item-tile result-tile is-(\\w+)" role="img" aria-label="${label} [^"]*"`))?.[1];

    expect(tileOf('Super Potion')).toBe('reward');
    expect(root.html).toContain('aria-label="Super Potion ×1, reward"');
    expect(tileOf('Cable Coil')).toBe('banked');
  });

  it('counts a kind found in the field and also paid by the contract as the two rows it is drawn as', () => {
    const manager = new RunManager();
    manager.startRun(
      { party: [new Pokemon(CHARMANDER, 12)], items: [] },
      { mapId: 'route-1', durationMs: DURATION_MS },
    );
    manager.registerFoundItem('great-ball', 1);
    const result = manager.resolveEscape();
    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: DURATION_MS,
      banked: {
        pokemon: result.bankedPokemon,
        items: [{ itemId: 'great-ball', quantity: 3 }],
      },
      contractPaid: { pokemon: [], items: [{ itemId: 'great-ball', quantity: 2 }] },
      contract: { description: 'Read all three survey stakes', complete: true, reward: 'Two Great Balls.' },
      carriedOut: { 'great-ball': 1 },
      saved: true,
    });
    const { root } = open(report, true);

    // Charmander, the Great Ball found (BANKED) and the two paid (REWARD) are
    // three rows under the heading; the ledger merged the balls into one entry,
    // and "2 entries" over three rows read as the screen miscounting.
    expect(root.html).toContain('<h2>Brought home</h2><small>3</small>');
  });
});

/** Walks the whole sequence the way a player who reads it does. */
function readThrough(advance: (ms: number) => void): void {
  for (let beat = 0; beat < 3; beat += 1) {
    advance(READ_MS);
    press(' ');
  }
}

describe('moving the defeat sequence on', () => {
  /**
   * The player arrives here pressing SPACE - it is how they read the faint off
   * the battle screen - and two presses of that rhythm used to carry them to the
   * final beat without having seen one.
   */
  it('swallows the presses carried in from the battle, so no beat is skipped unseen', () => {
    const { root, advance } = open(defeatReport());

    press(' ');
    advance(150);
    press(' ');
    advance(150);
    press(' ');
    advance(150);
    press(' ');

    expect(root.html).toContain('defeat-stage');
    expect(root.stage.dataset.beat).toBe('fall');
  });

  it('is not moved on by a key held down, however long it is held', () => {
    const { root, advance } = open(defeatReport());

    for (let held = 0; held < 100; held += 1) {
      advance(33);
      press(' ', true);
    }

    expect(root.stage.dataset.beat).toBe('fall');
  });

  it('says PRESS SPACE only once the beat is listening', () => {
    const { root, advance } = open(defeatReport());
    const promptLine = root.stage.child('[data-defeat-prompt]').parentElement!;

    advance(300);
    expect(promptLine.style.visibility).toBe('hidden');

    advance(READ_MS);
    expect(promptLine.style.visibility).toBe('');
  });

  it('reaches the result screen in three presses', () => {
    const { root, advance } = open(defeatReport());

    readThrough(advance);

    expect(root.html).toContain('data-continue');
    expect(root.html).not.toContain('defeat-stage');
  });

  it('advances on a click anywhere on the stage', () => {
    const { root, advance } = open(defeatReport());

    advance(READ_MS);
    root.stage.onpointerdown?.();
    expect(root.stage.dataset.beat).toBe('fall taken');
  });

  it('leaves nothing behind it to rewrite the result screen', () => {
    const { root, advance } = open(defeatReport());

    readThrough(advance);
    const afterSequence = root.html;
    advance(10_000);

    expect(root.html).toBe(afterSequence);
  });

  it('is not moved on by a modifier on its own', () => {
    const { root, advance } = open(defeatReport());

    advance(READ_MS);
    press('Shift');

    expect(root.html).toContain('defeat-stage');
    expect(root.stage.dataset.beat).toBe('fall');
  });

  /**
   * The last press of the sequence must not carry through the ledger as well,
   * so the result screen's own short lock still stands behind it.
   */
  it('still holds the way out of the result screen behind it', () => {
    const { root, start, advance } = open(defeatReport());

    readThrough(advance);
    expect(root.html).toContain('data-continue');

    press(' ');
    expect(start).not.toHaveBeenCalled();

    advance(1_000);
    press(' ');

    expect(start).toHaveBeenCalledWith('base', { arrival: 'raid', room: 'raid-arena', raidMood: 'groan' });
  });
});

describe('the defeat sequence across raids', () => {
  /**
   * Phaser reuses one instance per scene key, so a second defeat is played by
   * the object that already finished the first. A sequence that never replayed
   * would be the same class of bug as the flags that froze the raid loop.
   */
  it('plays again on the same scene object after an earlier defeat has finished', () => {
    const { scene, root, advance } = open(defeatReport());
    readThrough(advance);
    expect(root.html).toContain('data-continue');

    scene.init({ report: defeatReport() });
    scene.create();
    const second = overlayRoots[overlayRoots.length - 1];

    expect(second.html).toContain('defeat-stage');

    // Through the lead-in rather than a press: the harness leaves the finished
    // raid's overlay listening, so one press would reach both of them.
    advance(300);
    expect(second.stage.dataset.beat).toBe('fall');
  });

  it('leaves an extraction untouched: a survived raid opens on its moment, and its haul is one key away', () => {
    const { root } = open(escapeReport());

    expect(root.html).not.toContain('defeat-stage');
    expect(root.html).toContain('data-moment-headline');
    expect(root.html).toContain('data-full-report');
    expect(open(escapeReport(), true).root.html).toContain('extraction-won');
  });

  /**
   * The captain, 26 Nov 2026, of the dark stage a raid opened on: "I do like
   * that animation ... We still need to improve on the overall screen". The
   * moment is a scene: the team that walked out stands on it, and what the raid
   * found goes from the pack to the chest at home.
   */
  it("stands the team on the moment's stage beside the pack and the chest, in the world's pixel on the wood floor's colours", () => {
    const manager = new RunManager();
    manager.startRun({ party: [new Pokemon(CHARMANDER, 12)], items: [], packItemId: 'raid-pack' }, { mapId: 'floodplain-relay', durationMs: DURATION_MS });
    manager.registerFoundItem('lamp-oil', 2);
    const result = manager.resolveEscape();
    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: DURATION_MS,
      banked: { pokemon: result.bankedPokemon, items: result.bankedItems },
      saved: true,
    });
    const { root } = open(report);

    // Who walked out, by their own picture, seated by FireRed's own rows.
    expect(root.html).toMatch(/class="moment-mate" style="--at: 0; --drop: \d+; --head: \d+" role="img" aria-label="Charmander, level 12"/);
    expect(root.html).toContain('/assets/pokemon/front/4.png');
    // The pack it was carried in and the chest at home, and the find going from one to the other.
    expect(root.html).toContain('class="moment-pack"><img src="/assets/icons/raid-pack.png"');
    expect(root.html).toContain('class="moment-chest"');
    expect(root.html).toMatch(/class="moment-flight" data-stow-thing style="--at: 0"><i><img src="\/assets\/icons\/lamp-oil.png"/);
    expect(root.html).toContain('<span class="moment-plus" style="--at: 0">+2</span>');
    expect(root.html).toContain('out of your pack and into THE CHEST');
    // No white bar under it: the way on stands on the stage.
    expect(root.html).not.toContain('confirm-bar');
    expect(root.html).toContain('class="moment-actions"');
    // In the menus' one pixel, as every screen is (the cynic's row 3), with its own short help strip.
    expect([...root.classes]).toEqual(expect.arrayContaining(['pixel-ui', 'is-moment', 'wood-floor']));
    expect(root.classes.has('px-world')).toBe(false);

    // The full report stands on the wood floor too, with what happened said on
    // a plate of paper, as every sentence on that floor is.
    const full = open(report, true).root;
    expect(full.classes.has('is-moment')).toBe(false);
    expect(full.classes.has('wood-floor')).toBe(true);
    expect(full.html).toContain('class="px-window extraction-verdict px-plate px-tone-primary"');
  });

  it('carries one that fainted on the way home grey, as YOUR TEAM draws it, and stands the rest as they are', () => {
    // The second session's look, 9 Dec 2026: CHARMANDER fainted in mission 4's
    // last fight and stood on the stage in full colour while Oak said it needed JOY.
    const fainted = new Pokemon(CHARMANDER, 12);
    const standing = new Pokemon(BULBASAUR, 10);
    const manager = new RunManager();
    manager.startRun({ party: [fainted, standing], items: [], packItemId: 'raid-pack' }, { mapId: 'floodplain-relay', durationMs: DURATION_MS });
    fainted.currentHp = 0;
    const result = manager.resolveEscape();
    const report = buildExtractionReport({
      outcome: 'ESCAPED',
      snapshot: manager.snapshot(),
      durationMs: DURATION_MS,
      banked: { pokemon: result.bankedPokemon, items: result.bankedItems },
      saved: true,
    });
    const { html } = open(report).root;

    expect(html).toMatch(/class="moment-mate is-fainted" style="--at: 0; [^"]*" role="img" aria-label="Charmander, level 12, fainted"/);
    expect(html).toMatch(/class="moment-mate" style="--at: 1; [^"]*" role="img" aria-label="Bulbasaur, level 10"/);
    // Grey and faded, by the same two properties as a fainted one in YOUR TEAM.
    const css = readFileSync('src/style.css', 'utf8');
    const rule = (selector: string) => css.slice(css.indexOf(selector)).split('}')[0];
    for (const declaration of ['filter: grayscale(1);', 'opacity: 0.6;']) {
      expect(rule(':where(.pixel-ui) .moment-mate.is-fainted img {')).toContain(declaration);
      expect(rule(':where(.pixel-ui) .team-stand.is-fainted .px-portrait img {')).toContain(declaration);
    }
  });

  it('closes a long team up by whole game pixels, and never stands one wholly behind another', () => {
    // Three stand side by side in the room a 1280x800 window has beside the pack and the chest.
    expect(matesOverlap(236, 3)).toBe(0);
    expect(matesOverlap(236, 1)).toBe(0);
    // Four are seven pixels too many each; six stand at a pitch of 34.
    expect(matesOverlap(236, 4)).toBe(7);
    expect(matesOverlap(236, 6)).toBe(30);
    // A whole number whatever the room, so nobody lands between two pixels.
    for (const room of [150.5, 199.33, 236.67, 320]) {
      for (const mates of [2, 3, 4, 5, 6]) {
        const overlap = matesOverlap(room, mates);
        expect(Number.isInteger(overlap)).toBe(true);
        // In the room, unless that would hide one behind the next: 24 of every frame stays in view.
        expect(overlap).toBeLessThanOrEqual(40);
        if (overlap < 40) expect(64 + (mates - 1) * (64 - overlap)).toBeLessThanOrEqual(room);
      }
    }
  });

  it("gives the haul's gap up to a team too long for the room, and keeps it whole otherwise", () => {
    // Three, and six with room for six closed up: the pack and the chest stand 40 apart.
    expect(haulGap(236, 3)).toBe(40);
    expect(haulGap(184, 6)).toBe(40);
    // Six on a 360-wide phone, 10 short closed up: the gap gives the 10.
    expect(haulGap(174, 6)).toBe(30);
    expect(haulGap(173.5, 6)).toBe(29);
    // Never closer than 8, however short the room.
    expect(haulGap(100, 6)).toBe(8);
    expect(haulGap(0, 0)).toBe(40);
  });

  it('draws no chest for a raid the browser could not save: nothing went into it', () => {
    const manager = new RunManager();
    manager.startRun({ party: [new Pokemon(CHARMANDER, 12)], items: [] }, { mapId: 'floodplain-relay', durationMs: DURATION_MS });
    manager.registerFoundItem('lamp-oil', 1);
    const result = manager.resolveEscape();
    const { root } = open(
      buildExtractionReport({ outcome: 'ESCAPED', snapshot: manager.snapshot(), durationMs: DURATION_MS, banked: { pokemon: result.bankedPokemon, items: result.bankedItems }, saved: false }),
    );

    expect(root.html).toContain('moment-haul is-unsaved');
    expect(root.html).not.toContain('moment-chest');
    expect(root.html).not.toContain('data-stow-thing');
    // What went wrong is said over the buttons, where the bar said it.
    expect(root.html).toContain('moment-warning');
  });
});

describe('the result screen as it arrives', () => {
  /**
   * Its way out is locked for most of a second, and the cursor - which is what
   * used to measure the screen - only lands once it opens. Until then the ledger
   * was drawn unmeasured: a contract, its experience, its haul and its pack
   * overflowed the pane and the last row was sliced through its letters with no
   * MORE strip over it, then jumped as the lock lifted.
   */
  it('is measured as soon as it is drawn, before the lock lifts', () => {
    const { root } = open(escapeReport());

    expect(root.continueButton.disabled).toBe(true);
    expect(laidOut.at(-1)).toBe(root.html);
    expect(laidOut.at(-1)).toContain('data-continue');
  });

  it('is measured as soon as the accounting follows a defeat, before its lock lifts', () => {
    const { root, advance } = open(defeatReport());
    readThrough(advance);

    expect(root.continueButton.disabled).toBe(true);
    expect(laidOut.at(-1)).toBe(root.html);
  });

  /**
   * The haul's tiles rise four game pixels into place. A pane measured while
   * they were still low drew its MORE strip that far under where they came to
   * rest, and the tops of the first tiles under the fold showed above it.
   */
  it('is measured again once the last of its tiles has risen into place', () => {
    const { root, advance } = open(defeatReport());
    readThrough(advance);
    expect(root.html).toContain('result-tile ');
    const measured = laidOut.length;

    root.lastTile.fire('animationend');

    expect(laidOut.length).toBe(measured + 1);
    expect(laidOut.at(-1)).toBe(root.html);
  });
});

describe('the result screen on what was lost', () => {
  it('dulls a lost thing\'s picture but keeps its colour, so a POTION and an ANTIDOTE are still two things (the fresh-player playtest, 2 Dec 2026)', () => {
    const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    const rule = /\.pixel-ui \.result-tile\.is-lost > \.item-icon \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/filter: saturate\(0\.\d+\)/);
    expect(rule).not.toMatch(/grayscale\(1\)/);
  });
});

describe('the stage a raid that got out opens on, standing in the place', () => {
  it('stands the line-up on a band of its own, so nothing of the place stands among the team (the fresh-player playtest, 2 Dec 2026)', () => {
    const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    const band = /\.moment-stage\.is-in-place \.moment-scene::before \{([^}]*)\}/.exec(css)?.[1] ?? '';
    // Behind everything on the stage, past both its edges (the stage clips it), and darker than the stage's own dimming.
    expect(band).toContain('z-index: -2;');
    expect(band).toMatch(/left: calc\(var\(--u\) \* -400\);\s*right: calc\(var\(--u\) \* -400\);/);
    const stage = /\.moment-stage\.is-in-place \{\s*background: rgb\(18 16 17 \/ (\d+)%\);/.exec(css);
    const core = /--band: rgb\(18 16 17 \/ (\d+)%\);/.exec(band);
    expect(Number(core?.[1])).toBeGreaterThan(Number(stage?.[1]));
  });

  it('keeps the band two units clear of the line over it and the row under it, at either gap the stage keeps (the first session\'s look, 9 Dec 2026)', () => {
    const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
    const units = (pattern: RegExp): number => Number(pattern.exec(css)?.[1] ?? Number.NaN);
    const band = /\.moment-stage\.is-in-place \.moment-scene::before \{([^}]*)\}/.exec(css)?.[1] ?? '';
    const over = Number(/top: calc\(var\(--u\) \* -(\d+)\);/.exec(band)?.[1]);
    const under = Number(/bottom: calc\(var\(--u\) \* -(\d+)\);/.exec(band)?.[1]);
    const gaps = {
      wide: units(/:where\(\.pixel-ui\) \.moment-stage \{[^}]*?gap: calc\(var\(--u\) \* (\d+)\);/),
      tight: units(/\.moment-stage\.is-tight,\s*:where\(\.pixel-ui\) \.moment-stage\.is-tight \.moment-stats \{\s*gap: calc\(var\(--u\) \* (\d+)\);/),
    };
    const scene = {
      wide: units(/\.moment-stage\.is-in-place \.moment-scene \{[^}]*?margin-top: calc\(var\(--u\) \* (\d+)\);/),
      tight: units(/\.moment-stage\.is-in-place\.is-tight \.moment-scene \{\s*margin-top: calc\(var\(--u\) \* (\d+)\);/),
    };
    const stats = {
      wide: units(/\.moment-stage\.is-in-place \.moment-stats \{\s*margin-top: calc\(var\(--u\) \* (\d+)\);/),
      tight: units(/\.moment-stage\.is-in-place\.is-tight \.moment-stats \{\s*margin-top: calc\(var\(--u\) \* (\d+)\);/),
    };
    for (const fit of ['wide', 'tight'] as const) {
      expect(gaps[fit] + scene[fit] - over, `over the band, ${fit}`).toBe(2);
      expect(gaps[fit] + stats[fit] - under, `under the band, ${fit}`).toBe(2);
    }
  });
});
