import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Drives the real ExtractionScene through a lost raid's result: the one card it
 * opens on (`run/lossMoment.ts`), the full account one key away, and the way
 * home - and that a second loss on the same reused scene object opens on its
 * own card rather than inheriting the first one's account.
 */

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: vi.fn(), startTheme: vi.fn(), stopTheme: vi.fn() },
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

/** What each bag tipped out was given: the room is a canvas, which nothing here has (`ui/tippedOutView.test.ts` holds what is on it). */
const tipped: { readonly shown: TippedOutShown }[] = [];
vi.mock('../ui/tippedOutRoom', () => ({
  TippedOutRoom: class {
    public constructor(_overlay: unknown, shown: TippedOutShown) {
      tipped.push({ shown });
    }
    public open(): void {}
    public close(): void {}
  },
}));

vi.mock('../analytics/playCounter', async (original) => ({ ...(await original<object>()), countPlay: vi.fn() }));

/** A plate is painted on a canvas, which nothing here has: whoever has one is `plates`. */
const plates = new Map<string, string>();
vi.mock('../ui/hunterPlateArt', () => ({ hunterPlateUrl: (_scene: unknown, who: string) => plates.get(who) ?? null, hunterSticker: () => null }));

import { countPlay } from '../analytics/playCounter';
import { baseGame } from '../base/baseGames.testkit';
import { Bag } from '../items';
import { BULBASAUR, CHARMANDER, Pokemon } from '../pokemon';
import { RunManager } from '../run/RunManager';
import { buildExtractionReport, type ExtractionReport } from '../run/extractionReport';
import { unreadResult } from '../run/resultKept';
import type { TippedOutShown } from '../run/tippedOut';
import { SaveManager } from '../save/SaveManager';
import { ExtractionScene, haulGap, matesOverlap, momentFitSteps, takeFitStep } from './ExtractionScene';
import { POKEMON_ICON_ORDER, POKEMON_ICON_SHEET } from '../pokemon/generated/pokemonIcons';
import { decodePng } from '../testing/pngPixels';

/**
 * Just enough DOM for the scene's own reads. The project runs its tests without
 * a browser environment, so the alternative to this is not testing the beats.
 */
class FakeElement {
  public dataset: Record<string, string> = {};
  public textContent = '';
  public disabled = false;
  public onclick: (() => void) | undefined;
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
    remove: (name: string) => this.classes.delete(name),
    toggle: (name: string, on: boolean) => (on ? this.classes.add(name) : this.classes.delete(name)),
    contains: (name: string) => this.classes.has(name),
  };
  public readonly continueButton = new FakeElement();
  /** The last of the haul's tiles, where the markup has any. */
  public readonly lastTile = new FakeElement();

  public set innerHTML(value: string) {
    this.html = value;
  }

  public get innerHTML(): string {
    return this.html;
  }

  public setAttribute(): void {}

  public querySelector(selector: string): FakeElement | null {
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

/** Longer than the result holds its way out, so a press after it is a real answer. */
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

function open(report: ExtractionReport): Harness {
  const { scene, start, advance } = createScene();
  scene.init({ report });
  scene.create();
  return { scene, root: overlayRoots[overlayRoots.length - 1], start, advance };
}

describe('a card nobody has put away', () => {
  // Closed on the card, or on the way up to it, the game opened at the harbour with the pack gone and nothing said (22 Dec 2026).
  it('is kept from when it is drawn until it is left, and a card come back to is not counted twice', () => {
    const values = new Map<string, string>();
    Object.assign(window, { localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value), removeItem: (key: string) => void values.delete(key) } });
    const game = baseGame();
    const side = { pokemon: [], items: {} };
    new SaveManager().save({ ...game, raidProgress: { ...game.raidProgress, raidLog: [{ at: '2026-12-22T10:00:00.000Z', mapId: 'greystone-vale', ending: 'fainted', took: side, home: side, lost: side }] } });
    const report = defeatReport();
    vi.mocked(countPlay).mockClear();

    open(report);
    expect(countPlay).toHaveBeenCalledTimes(1);
    const kept = unreadResult(new SaveManager());
    expect(kept).toEqual(report);

    const { scene, start, advance } = createScene();
    scene.init({ report: kept!, again: true });
    scene.create();
    expect(countPlay).toHaveBeenCalledTimes(1);
    advance(READ_MS);
    press('Enter');
    expect(start).toHaveBeenCalledWith('base', expect.objectContaining({ arrival: 'raid' }));
    expect(unreadResult(new SaveManager())).toBeNull();
  });
});

describe('the result screen on a defeat', () => {
  // The launch morning's MISSING 2 (11 Dec 2026): a lost raid was three pages
  // of line-up and a page of fourteen sentences. It is one card now.
  it('opens a lost raid on one card, on the wood floor, with the way home on it', () => {
    const { root } = open(defeatReport());

    expect(root.html).toContain('data-loss-stage');
    expect(root.classes.has('wood-floor')).toBe(true);
    expect(root.classes.has('is-moment')).toBe(true);
    expect(root.html).toContain('YOU WENT DOWN.');
    expect(root.html).toContain('data-continue>Back to the Arena</button>');
    expect(root.html).toContain('data-full-report');
    expect(root.html).not.toContain('extraction-verdict');
    expect(root.html).not.toContain('Back to the lab');
  });

  it('stands who came home beside THE CHEST, and draws what went where with the game\'s own art', () => {
    const { root } = open(defeatReport());

    // BULBASAUR, held by THE LOCKER, carried home beside the chest.
    expect(root.html).toContain('/assets/pokemon/front/1.png');
    expect(root.html).toContain('moment-mate is-fainted');
    // CHARMANDER and the two Potions fall out of the pack, gone.
    expect(root.html).toContain('loss-pile is-gone');
    expect(root.html).toContain('/assets/icons/potion.png');
    expect(root.html).toMatch(/aria-label="[^"]*Gone for good: Charmander, 2 Potions/);
  });

  // JOY thanked a new player for the MEDICINE BAG after a raid that was lost.
  // RESCUE had kept it, and nothing on the card said so (22 Dec 2026).
  it('stamps a mission HOME beside the way back when RESCUE brought its thing home, and says nothing of one otherwise', () => {
    const bag = { number: 2, title: "JOY'S MEDICINE BAG", itemId: 'medicine-bag' };
    const report = defeatReport();
    const kept = { ...report, secured: { ...report.secured, items: [{ itemId: 'medicine-bag', label: 'Medicine Bag', quantity: 1 }] }, missionsHome: [bag] };
    const html = open(kept).root.html;
    const way = html.slice(html.indexOf('class="moment-way"'), html.indexOf('data-full-report'));
    expect(way).toContain("JOY'S MEDICINE BAG</b>");
    expect(way).toContain('data-mission-stamp');
    expect(open(report).root.html).not.toContain('loss-mission');
  });

  // Two caught and one home was a surprise: PIDGEY stood in the team, SANDSHREW
  // was one cell among the things, and nothing said which was which (a
  // newcomer, 22 Dec 2026).
  it('puts the house over whoever came home, and stands a catch that did not by the bag where they fell', () => {
    const report = {
      ...defeatReport(),
      waiting: {
        pokemon: [{ name: 'Sandshrew', dexId: 27, level: 4, currentHp: 0, maxHp: 18 }],
        items: [{ itemId: 'money', label: 'Money', quantity: 48 }],
        at: { mapId: 'greystone-vale' as const, tile: { x: 120, y: 158 } },
      },
    };
    const { root } = open(report);

    const mates = root.html.match(/class="moment-mate/g)?.length ?? 0;
    expect(mates).toBeGreaterThan(0);
    // One house under the whole line of them, so none can run into the next.
    expect(root.html).toContain(`style="--mates: ${mates}" data-moment-team`);
    expect(root.html.match(/ loss-house"><i [^>]*><i [^>]*><img src="[^"]*\/home\.png"/g)).toHaveLength(1);
    const fell = root.html.slice(root.html.indexOf('class="loss-fell"'), root.html.indexOf('class="loss-where"'));
    expect(fell).toMatch(/class="loss-stands"[^>]*><span class="px-mon-icon[^>]*aria-label="Sandshrew"/);
    // Nobody is there twice: the row under them is the things alone.
    const row = fell.slice(fell.indexOf('loss-pile is-waits'));
    expect(row).toContain('/assets/icons/');
    expect(row).not.toContain('px-mon-icon');
    // And everything thrown out of the pack still has somewhere to land.
    const thrown = [...root.html.matchAll(/data-lands="(\d+)"/g)].map(([, at]) => at);
    expect([...root.html.matchAll(/data-land="(\d+)"/g)].map(([, at]) => at).sort()).toEqual([...thrown].sort());
  });

  it('opens a raid lost to the clock on the clock at nought, where a foe would stand', () => {
    const { root } = open(defeatReport(true, 'timer'));

    expect(root.html).toContain('is-clock-out');
    expect(root.html).toContain('THE CLOCK RAN OUT.');
    expect(root.html).toContain('/assets/icons/raid-clock.png');
    expect(root.html).toContain('0:00');
  });

  it('stands the foe beside what beat the player', () => {
    const report: ExtractionReport = {
      ...defeatReport(),
      beatenBy: 'BUBBLE hit you twice.',
      knockedOutBy: "Knocked out by SQUIRTLE's BUBBLE.",
      foe: { name: 'Squirtle', dexId: 7, level: 6, currentHp: 20, maxHp: 22 },
    };
    const { root } = open(report);

    expect(root.html).toMatch(/class="loss-foe"[^>]*aria-label="Squirtle, which beat you"><img src="[^"]*\/assets\/pokemon\/front\/7\.png"/);
    // Who it was on the card, and the count behind FULL REPORT.
    expect(root.html).toContain('Knocked out by');
    expect(root.html).not.toContain('BUBBLE hit you twice.');
  });

  it('says whose it was with the plate they had the first time they saw the player, and the line on its own for a hunter with none', () => {
    const report: ExtractionReport = {
      ...defeatReport(),
      knockedOutBy: "Knocked out by LORELEI's SHELLDER.",
      foe: { name: 'Shellder', dexId: 90, level: 6, currentHp: 20, maxHp: 22 },
      hunter: 'lorelei',
    };
    expect(open(report).root.html).not.toContain('loss-plate');

    plates.set('lorelei', 'data:plate');
    const { root } = open(report);
    plates.clear();
    expect(root.html).toMatch(/class="loss-beaten is-hunter"><img class="loss-plate" src="data:plate" alt="LORELEI" \/><span class="loss-foe"/);
    expect(root.html).toContain('Knocked out by');
    expect(root.html).not.toContain('What beat you?');
  });

  /** The player arrives pressing SPACE, as they read the faint off the battle screen. */
  it('holds the way home for a moment, so the press that closed the fight does not leave the card unseen', () => {
    const { start, advance } = open(defeatReport());

    press(' ');
    press('Enter');
    expect(start).not.toHaveBeenCalled();

    advance(READ_MS);
    press('Enter');

    expect(start).toHaveBeenCalledWith('base', { arrival: 'raid', room: 'raid-arena', raidMood: 'groan' });
  });

  it('never moves on by itself, however long it is left', () => {
    const { root, start, advance } = open(defeatReport());
    const card = root.html;

    advance(60_000);

    expect(root.html).toBe(card);
    expect(start).not.toHaveBeenCalled();
  });

  it('opens the whole account on L, its names kept whole', () => {
    const { root, advance } = open(defeatReport());

    readThrough(advance);
    expect(root.html).toContain('extraction-lost');
    expect(root.classes.has('is-moment')).toBe(false);
    expect(root.html).toContain('class="px-window extraction-verdict px-plate px-tone-risk"');
    // The verdict keeps a name whole on a line: `keepNamesWhole`.
    expect(root.html).toContain('RESCUE brought BULBASAUR home.');
    expect(root.html).toContain('<h2>Kept safe</h2>');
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

});

describe('the result screen on what was put down', () => {
  it('says what went on the ground for room, and does not call it spent (playtest 43 B6)', () => {
    const report: ExtractionReport = {
      ...defeatReport(),
      spent: [],
      dropped: [{ itemId: 'parts-crate', label: 'Parts Crate', quantity: 1 }],
    };
    const { root, advance } = open(report);
    readThrough(advance);

    expect(root.html).toContain('Put down to make room: a Parts Crate');
    expect(root.html).not.toMatch(/Used:[^<]*Parts Crate/);
  });

  it('says money put down as a sum, never a count', () => {
    const report: ExtractionReport = {
      ...defeatReport(),
      spent: [],
      dropped: [{ itemId: 'money', label: 'Pokédollars', quantity: 32 }],
    };
    const { root, advance } = open(report);
    readThrough(advance);
    expect(root.html).toContain('Put down to make room: ₽32');
  });
});

/** Walks the whole sequence the way a player who reads it does. */
/** Waits out the card's lock and opens the full account, with L, as a player does. */
function readThrough(advance: (ms: number) => void): void {
  advance(READ_MS);
  press('l');
}

describe('the result screen across raids', () => {
  /**
   * Phaser reuses one instance per scene key, so a second defeat is opened by
   * the object that already showed the first one's whole account. A card that
   * never came back would be the same class of bug as the flags that froze the
   * raid loop.
   */
  it('opens a second loss on its own card on the same scene object, after the first was read in full', () => {
    const { scene, root, advance } = open(defeatReport());
    readThrough(advance);
    expect(root.html).toContain('extraction-lost');

    scene.init({ report: defeatReport() });
    scene.create();
    const second = overlayRoots[overlayRoots.length - 1];

    expect(second.html).toContain('data-loss-stage');
    expect(second.html).not.toContain('extraction-verdict');
  });

  it('leaves an extraction untouched: a survived raid opens on its moment, and its haul is one key away', () => {
    const { root } = open(escapeReport());

    expect(root.html).not.toContain('data-loss-stage');
    expect(root.html).toContain('data-moment-headline');
    expect(root.html).toContain('data-full-report');
  });

  it('answers L on a raid that got out with its bag tipped out, and leaves on ENTER from there', () => {
    const { root, start, advance } = open(escapeReport());
    tipped.length = 0;

    readThrough(advance);
    expect(tipped).toHaveLength(1);
    expect(tipped[0].shown.team.map(({ name }) => name)).toEqual(['CHARMANDER']);
    expect(tipped[0].shown.raid.name).toBe('OUT WITH 5:00 LEFT');
    expect(root.classes.has('is-moment')).toBe(false);
    // Opened once, however often L is pressed.
    press('l');
    expect(tipped).toHaveLength(1);
    press('Enter');
    expect(start).toHaveBeenCalledWith('base', expect.objectContaining({ arrival: 'raid' }));
  });

  it('still answers a loss with the words of it', () => {
    tipped.length = 0;
    const { root, advance } = open(defeatReport());
    readThrough(advance);
    expect(tipped).toHaveLength(0);
    expect(root.html).toContain('extraction-lost');
  });

  /**
   * Olly, 26 Nov 2026, of the dark stage a raid opened on: "I do like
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

  });

  it('carries one that fainted on the way home grey, and stands the rest as they are', () => {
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
    // Grey and faded.
    const css = readFileSync('src/style.css', 'utf8');
    const rule = (selector: string) => css.slice(css.indexOf(selector)).split('}')[0];
    for (const declaration of ['filter: grayscale(1);', 'opacity: 0.6;']) {
      expect(rule(':where(.pixel-ui) .moment-mate.is-fainted img {')).toContain(declaration);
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

  it('is measured as soon as a lost raid\'s card is drawn, before its lock lifts', () => {
    const { root } = open(defeatReport());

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

describe('what a result\'s stage gives up when it is short of room', () => {
  const given = (loss: boolean, short: boolean): string[] => {
    const steps = momentFitSteps(loss);
    const taken: string[] = [];
    for (let step = takeFitStep(steps, short); step; step = takeFitStep(steps, short)) {
      taken.push(step);
    }
    return taken;
  };
  const smaller = given(false, true);

  it('lets a loss\'s empty rows go, then stands YOU WENT DOWN beside what beat them, before anything is drawn smaller (a newcomer at 375x667, 22 Dec 2026)', () => {
    expect(given(true, true)).toEqual(['is-closed-in', 'is-beside', 'is-small-line', ...smaller]);
  });

  it('moves neither on a stage that is only too narrow, nor on a win', () => {
    expect(given(true, false)).toEqual(smaller);
    expect(smaller).not.toContain('is-beside');
  });
});

describe('where a raid\'s result stands on its screen', () => {
  // A move taught, a stone used, a fossil woken and a chest opened are drawn over
  // the whole screen, and for two days they shared this card's class: it was
  // lifted out from between its title and its keys line, won or lost, and on a
  // small phone YOU WENT DOWN. was cut in half (24 Dec 2026).
  const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  it('keeps the stage in its place between the title and the keys line, whatever else is drawn', () => {
    const places = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selectors]) => selectors.split(',').some((selector) => /\.moment-stage(?:[.:][\w-]+(?:\([^)]*\))?)*$/.test(selector.trim())))
      .flatMap(([, selectors, body]) => [...body.matchAll(/(?:^|[;\s])(position|inset|height):\s*([^;]+);/g)].map(([, name, given]) => `${selectors.trim()}: ${name} ${given}`));
    expect(places).toEqual([':where(.pixel-ui) .moment-stage: position relative']);
  });

  it('and nothing drawn over the whole screen takes its name', () => {
    for (const file of ['ChestMoment', 'FossilMoment', 'evolveMoment', 'teachScreen']) {
      const source = readFileSync(new URL(`../ui/${file}.ts`, import.meta.url), 'utf8');
      expect(source, file).toContain('<main class="moment-whole"');
      expect(source, file).not.toMatch(/class="moment-stage[" ]/);
    }
  });
});

describe('the loss card\'s piles on a phone', () => {
  // The phones bug hunt (12 Dec 2026, F2): at 360 wide the PIDGEY waiting where
  // the player fell was drawn at half size, eight pixels high in its cell, beside
  // a Potion that filled its own. Read off the stylesheet in game pixels (`--u`).
  const css = readFileSync(new URL('../../style.css', import.meta.url), 'utf8');
  const ruleOf = (selector: string): string => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };
  const cell = Number(/--cell: calc\(var\(--u\) \* (\d+)\)/.exec(ruleOf(':where(.pixel-ui) .moment-stage.is-tighter .moment-home'))?.[1]);
  const item = ruleOf(':where(.pixel-ui) .moment-stage.is-tighter .moment-home-thing img');
  const mon = ruleOf(':where(.pixel-ui) .moment-stage.is-tighter .loss-cell .px-mon-icon');
  const margin = /margin: calc\(var\(--u\) \* -(\d+)\) calc\(var\(--u\) \* -(\d+)\) calc\(var\(--u\) \* -(\d+)\);/.exec(mon)?.slice(1).map(Number) ?? [];
  const clip = /clip-path: inset\(calc\(var\(--u\) \* (\d+)\) calc\(var\(--u\) \* (\d+)\) calc\(var\(--u\) \* (\d+)\)\);/.exec(mon)?.slice(1).map(Number) ?? [];

  it('marks what is kept and what is gone on a dark corner, never in the colour of the tile', () => {
    // The tick was pale green on a pale green tile, 1.4 to 1: to anybody who cannot tell the
    // green tile from the red one it is the only thing that says kept.
    const corner = ruleOf(':where(.pixel-ui) .loss-cell.is-in::before');
    expect(corner).toContain('background: var(--bar);');
    // Over the picture, and off the corner of the smallest tile, where it hid half of "+2".
    expect(corner).toContain('z-index: 1;');
    expect(ruleOf(':where(.pixel-ui) .moment-stage.is-tighter .loss-cell')).toContain('--hang: 2;');
    expect(ruleOf(':where(.pixel-ui) .loss-cell.is-in::after')).toContain('background: var(--bar-text);');
    expect(ruleOf(':where(.pixel-ui) .loss-pile.is-gone .loss-cell.is-in::after')).toContain('background: var(--red);');
    expect(ruleOf(':where(.pixel-ui) .moment-pack.is-lost::after')).toContain('background: var(--bar) var(--px-cross-red)');
    // "+2" more is written on the tile itself.
    expect(ruleOf(':where(.pixel-ui) .loss-pile .is-more > i')).toContain('color: var(--plate-ink);');
  });

  it('draws a Pokémon at the same size as the items in its pile: one game pixel to a pixel of its art', () => {
    // An item's 16-pixel icon is drawn 16 game pixels wide: a pixel to a pixel.
    expect(item).toContain('width: calc(var(--u) * 16);');
    expect(readFileSync(new URL('../../../public/assets/icons/potion.png', import.meta.url)).readUInt32BE(16)).toBe(16);
    // The Pokémon's frame is not shrunk (`--icon-u` unset is one game pixel), anywhere it lands in a cell.
    expect(mon).not.toContain('--icon-u');
    expect(css).not.toMatch(/\.loss-cell \.px-mon-icon \{[^}]*--icon-u/);
  });

  it('cuts the frame to exactly its cell, and keeps all of a PIDGEY in it, both frames', () => {
    const [top, side, bottom] = margin;
    expect(clip).toEqual([top, side, bottom]);
    expect(32 - top - bottom).toBe(cell);
    expect(32 - side * 2).toBe(cell);
    const sheet = decodePng(readFileSync(new URL(`../../../public/${POKEMON_ICON_SHEET.imagePath}`, import.meta.url)));
    const index = POKEMON_ICON_ORDER.indexOf('pidgey');
    let inked = 0;
    for (let frame = index * POKEMON_ICON_SHEET.framesPerSpecies; frame < (index + 1) * POKEMON_ICON_SHEET.framesPerSpecies; frame += 1) {
      const left = (frame % POKEMON_ICON_SHEET.columns) * 32;
      const high = Math.floor(frame / POKEMON_ICON_SHEET.columns) * 32;
      for (let y = 0; y < 32; y += 1) {
        for (let x = 0; x < 32; x += 1) {
          if (sheet.at(left + x, high + y)[3] === 0) continue;
          inked += 1;
          expect(y >= top && y < 32 - bottom && x >= side && x < 32 - side, `PIDGEY's pixel at ${x},${y}`).toBe(true);
        }
      }
    }
    expect(inked).toBeGreaterThan(0);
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
