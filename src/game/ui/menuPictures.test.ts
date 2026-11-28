import { readFile } from 'node:fs/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { publicAssetUrl } from '../publicAssetUrl';
import { ICON_NAMES, iconUrl } from './icons';
import { pokemonCargo } from '../pokemon/pokemonCargo';
import { Pokemon } from '../pokemon/Pokemon';
import { getSpeciesById } from '../pokemon/species';
import { isPictureHeld, keepPicturesLoaded, menuPictureUrls, STAND_IN_ATTRIBUTE, standInUntilDrawn } from './menuPictures';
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

  it('holds every picture the stylesheet draws from', async () => {
    const css = await readFile(new URL('../../style.css', import.meta.url), 'utf8');
    const drawn = [...css.matchAll(/url\('\/(assets\/[^']+\.png)'\)/g)].map((match) => publicAssetUrl(match[1]));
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
