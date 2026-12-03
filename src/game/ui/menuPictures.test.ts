import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { publicAssetUrl, publicFileUrl } from '../publicAssetUrl';
import { ICON_NAMES, iconUrl } from './icons';
import { forgetUnpacked, holdUnpacked, unpackedUrl } from '../assets/unpackedFiles';
import { pokemonCargo } from '../pokemon/pokemonCargo';
import { Pokemon } from '../pokemon/Pokemon';
import { getSpeciesById } from '../pokemon/species';
import { askAgainForFailedPictures, isPictureHeld, keepPicturesLoaded, menuPictureUrls, PICTURE_RETRY_MS, STAND_IN_ATTRIBUTE, standInUntilDrawn } from './menuPictures';
import { pixelGrid } from './pixelUi';

/** An `Image` that records what it was asked to load and decodes at once. */
class FakeImage {
  static made: string[] = [];
  decoding = '';
  private url = '';
  set src(url: string) {
    this.url = url;
    FakeImage.made.push(url);
  }
  get src(): string {
    return this.url;
  }
  decode(): Promise<void> {
    return this.url.includes('missing') ? Promise.reject(new Error('gone')) : Promise.resolve();
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeImage.made = [];
});

describe('the pictures the menus draw, held from boot', () => {
  it('loads each picture once and keeps it, however often it is asked for', async () => {
    vi.stubGlobal('Image', FakeImage);
    await keepPicturesLoaded(['a/one.png', 'a/two.png']);
    await keepPicturesLoaded(['a/one.png', 'a/three.png']);
    expect(FakeImage.made).toEqual(['a/one.png', 'a/two.png', 'a/three.png']);
    expect(isPictureHeld('a/two.png')).toBe(true);
  });

  it('never fails boot over a picture that will not load', async () => {
    vi.stubGlobal('Image', FakeImage);
    await expect(keepPicturesLoaded(['a/missing.png'])).resolves.toBeUndefined();
  });

  it('holds every icon and each species as a menu stands it', () => {
    const urls = menuPictureUrls([1, 25]);
    for (const name of ICON_NAMES) expect(urls).toContain(iconUrl(name));
    expect(urls).toContain(publicAssetUrl('assets/pokemon/front/25.png'));
  });

  it('holds an unpacked picture where menus ask for it, and a stylesheet picture at its own address', () => {
    holdUnpacked(new Map([['assets/icons/padlock.png', new Uint8Array([1])], ['assets/pokemon/front/25.png', new Uint8Array([2])]]));
    try {
      const urls = menuPictureUrls([25]);
      expect(urls).toContain(unpackedUrl('assets/pokemon/front/25.png'));
      expect(urls).toContain(unpackedUrl('assets/icons/padlock.png'));
      expect(urls).toContain(publicFileUrl('assets/icons/padlock.png'));
      expect(urls).not.toContain(publicFileUrl('assets/pokemon/front/25.png'));
    } finally {
      forgetUnpacked();
    }
  });

  it('holds every picture the stylesheet draws from', async () => {
    const css = await readFile(new URL('../../style.css', import.meta.url), 'utf8');
    const drawn = [...css.matchAll(/url\('\/(assets\/[^']+\.png)'\)/g)].map((match) => publicFileUrl(match[1]));
    expect(drawn.length).toBeGreaterThan(0);
    const urls = menuPictureUrls([]);
    for (const url of drawn) expect(urls, `${url} is drawn by a menu and not held`).toContain(url);
  });
});

/** The parts of a DOM the stand-in reads: a block, the picture in it, and an observer that is called by hand. */
class FakeBlock {
  readonly classes = new Set<string>();
  readonly classList = { add: (name: string) => this.classes.add(name), remove: (name: string) => this.classes.delete(name) };
}
class FakePicture {
  readonly nodeType = 1;
  readonly tagName = 'IMG';
  private listener: (() => void) | undefined;
  readonly parentElement: FakeBlock;
  complete: boolean;
  naturalWidth: number;
  constructor(parentElement: FakeBlock, complete: boolean, naturalWidth: number) {
    this.parentElement = parentElement;
    this.complete = complete;
    this.naturalWidth = naturalWidth;
  }
  hasAttribute(name: string): boolean {
    return name === STAND_IN_ATTRIBUTE;
  }
  querySelectorAll(): readonly never[] {
    return [];
  }
  addEventListener(_type: string, listener: () => void): void {
    this.listener = listener;
  }
  decode(): Promise<void> {
    return Promise.resolve();
  }
  arrive(): void {
    this.complete = true;
    this.naturalWidth = 64;
    this.listener?.();
  }
}
class FakeObserver {
  static last: FakeObserver | undefined;
  readonly callback: (records: readonly { addedNodes: readonly unknown[] }[]) => void;
  constructor(callback: (records: readonly { addedNodes: readonly unknown[] }[]) => void) {
    this.callback = callback;
    FakeObserver.last = this;
  }
  observe(): void {}
  disconnect(): void {}
  add(node: unknown): void {
    this.callback([{ addedNodes: [node] }]);
  }
}

/** An `<img>` whose download can fail, and the root a failed download is caught on. */
class FailingPicture {
  readonly tagName = 'IMG';
  isConnected = true;
  complete = true;
  naturalWidth = 0;
  asked = 0;
  private url: string;
  constructor(url: string) {
    this.url = url;
  }
  getAttribute(): string {
    return this.url;
  }
  setAttribute(_name: string, value: string): void {
    this.url = value;
    this.asked += 1;
  }
}
class FakeRoot {
  readonly listeners = new Map<string, { listener: (event: Event) => void; capture: boolean }>();
  addEventListener(type: string, listener: (event: Event) => void, capture?: boolean): void {
    this.listeners.set(type, { listener, capture: capture === true });
  }
  removeEventListener(type: string): void {
    this.listeners.delete(type);
  }
  fire(type: string, target?: unknown): void {
    this.listeners.get(type)?.listener({ target } as unknown as Event);
  }
}

describe("a menu's picture that failed to download", () => {
  // The captain at the rack, 25 Nov 2026: one Poke Ball packed, the pack's
  // squares empty, until he took the ball out and put it back.
  it('is asked for again, and again, each wait longer, until it comes', () => {
    vi.useFakeTimers();
    try {
      const root = new FakeRoot();
      askAgainForFailedPictures(root);
      expect(root.listeners.get('error')?.capture).toBe(true);
      const ball = new FailingPicture('assets/icons/poke-ball.png');
      root.fire('error', ball);
      vi.advanceTimersByTime(PICTURE_RETRY_MS[0] - 1);
      expect(ball.asked).toBe(0);
      vi.advanceTimersByTime(1);
      expect(ball.asked).toBe(1);
      root.fire('error', ball);
      vi.advanceTimersByTime(PICTURE_RETRY_MS[1]);
      expect(ball.asked).toBe(2);
      // It comes: nothing more is asked.
      root.fire('error', ball);
      ball.naturalWidth = 16;
      vi.advanceTimersByTime(PICTURE_RETRY_MS[PICTURE_RETRY_MS.length - 1]);
      expect(ball.asked).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps asking at the longest wait for as long as it is on screen, and stops once it is not', () => {
    vi.useFakeTimers();
    try {
      const root = new FakeRoot();
      askAgainForFailedPictures(root);
      const ball = new FailingPicture('assets/icons/poke-ball.png');
      const longest = PICTURE_RETRY_MS[PICTURE_RETRY_MS.length - 1];
      for (let tried = 0; tried < PICTURE_RETRY_MS.length + 3; tried += 1) {
        root.fire('error', ball);
        vi.advanceTimersByTime(longest);
      }
      expect(ball.asked).toBe(PICTURE_RETRY_MS.length + 3);
      root.fire('error', ball);
      ball.isConnected = false;
      vi.advanceTimersByTime(longest);
      expect(ball.asked).toBe(PICTURE_RETRY_MS.length + 3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('is asked for at once when the browser is back online', () => {
    vi.useFakeTimers();
    try {
      const root = new FakeRoot();
      const online = new FakeRoot();
      askAgainForFailedPictures(root, online);
      const ball = new FailingPicture('assets/icons/poke-ball.png');
      root.fire('error', ball);
      online.fire('online');
      expect(ball.asked).toBe(1);
      // The wait it was in is over: it is not asked twice.
      vi.advanceTimersByTime(PICTURE_RETRY_MS[0]);
      expect(ball.asked).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves alone an error that is not a picture', () => {
    vi.useFakeTimers();
    try {
      const root = new FakeRoot();
      askAgainForFailedPictures(root);
      const script = Object.assign(new FailingPicture('a.js'), { tagName: 'SCRIPT' });
      root.fire('error', script);
      vi.advanceTimersByTime(PICTURE_RETRY_MS[0]);
      expect(script.asked).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("a carried Pokemon's squares, never empty", () => {
  // The captain, 28 Nov 2026: a Doduo just caught, and its squares in the PACK
  // stood empty for three or four seconds before its picture came.
  it('shows the stand-in while the sprite is not drawn, and takes it down once it is', async () => {
    vi.stubGlobal('MutationObserver', FakeObserver);
    standInUntilDrawn({} as Node);
    const block = new FakeBlock();
    const picture = new FakePicture(block, false, 0);
    FakeObserver.last?.add(picture);
    expect(block.classes.has('is-drawing')).toBe(true);
    picture.arrive();
    await Promise.resolve();
    await Promise.resolve();
    expect(block.classes.has('is-drawing')).toBe(false);
  });

  it('shows no stand-in, not even for a frame, when the sprite is drawn already', () => {
    vi.stubGlobal('MutationObserver', FakeObserver);
    standInUntilDrawn({} as Node);
    const block = new FakeBlock();
    FakeObserver.last?.add(new FakePicture(block, true, 64));
    expect(block.classes.has('is-drawing')).toBe(false);
  });

  it('keeps the stand-in up for a sprite that never comes', () => {
    vi.stubGlobal('MutationObserver', FakeObserver);
    standInUntilDrawn({} as Node);
    const block = new FakeBlock();
    // A broken picture is complete with no width: the browser has given up on it.
    FakeObserver.last?.add(new FakePicture(block, true, 0));
    expect(block.classes.has('is-drawing')).toBe(true);
  });

  it("draws a carried Pokemon's party icon beside its sprite, and marks the sprite as having one", () => {
    const doduo = new Pokemon(getSpeciesById('doduo')!, 5);
    const cargo = pokemonCargo('carried-0', doduo);
    const markup = pixelGrid({ size: { width: 6, height: 3 }, placements: [], cargo: [{ ...cargo, x: 0, y: 0, rotated: false }], overflow: [], cargoOverflow: [], cellsUsed: 4, cellsTotal: 18 }, () => '');
    expect(markup).toContain('px-cargo-stand-in');
    expect(markup).toMatch(new RegExp(`<img src="${cargo.art}" alt="" ${STAND_IN_ATTRIBUTE} />`));
    expect(markup).toContain(`--icon-col:${cargo.iconCell?.column};--icon-row:${cargo.iconCell?.row}`);
  });
});
