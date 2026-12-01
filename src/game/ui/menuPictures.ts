import { publicAssetUrl } from '../publicAssetUrl';
import { pokemonSpritePath } from '../pokemon/pokemonSprites';
import { ICON_NAMES, iconUrl } from './icons';

/**
 * The pictures the DOM menus draw, kept loaded for the life of the page so a
 * menu's first open is drawn at once.
 *
 * The captain, 26 Nov 2026: "I've just gone into Bill's cottage and looked at
 * the menu here, and it took a while for everything to load again" - and the
 * second time, everything was there. Phaser's loader had already fetched every
 * icon at boot, but into its own textures, which an `<img>` cannot use: the
 * first `<img>` for each file went back to the browser's disk cache, and once
 * Pages' ten minutes had passed, to the network, one request a picture. Bill's
 * shelf is 187 pictures; measured on a build served as Pages serves it, 185 of
 * them were still blank as it opened and the last came 0.6s later
 * (`tools/playtest/menuSprites.mjs`, `docs/screens/menu-sprites/`).
 *
 * A browser draws an `<img>` at once when the same document already holds that
 * file loaded, and it never asks the network again for a file the document
 * holds. So each picture is loaded once here, as the game boots - straight
 * after Phaser has fetched them all, so from the cache and not the network -
 * and its `Image` kept, which is what keeps it held.
 */
const held = new Map<string, HTMLImageElement>();

/** Loads each picture once and keeps it; resolves when all of them are drawable (or have failed). */
export function keepPicturesLoaded(urls: Iterable<string>): Promise<void> {
  if (typeof Image === 'undefined') {
    return Promise.resolve();
  }
  const waits: Promise<unknown>[] = [];
  for (const url of urls) {
    const known = held.get(url);
    if (known) {
      waits.push(known.decode().catch(() => undefined));
      continue;
    }
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    held.set(url, image);
    waits.push(image.decode().catch(() => undefined));
  }
  return Promise.all(waits).then(() => undefined);
}

/** Whether a picture is held, for tests. */
export function isPictureHeld(url: string): boolean {
  return held.has(url);
}

/**
 * Every picture a menu can draw: the icons, each species as it stands in a
 * menu, and the sheets the stylesheet draws from (party icons, the player's
 * figure, the shiny star, the padlock, the battle's ground, THE CHEST at the
 * head of storage).
 */
export function menuPictureUrls(dexIds: Iterable<number>): readonly string[] {
  return [
    ...ICON_NAMES.map((name) => iconUrl(name)),
    ...[...dexIds].map((dexId) => publicAssetUrl(pokemonSpritePath('front', dexId))),
    ...['assets/pokemon-icons.png', 'assets/character.png', 'assets/battle/shiny-star.png', 'assets/battle/platform.png', 'assets/battle/field-bands.png', 'assets/storage-chest.png', 'assets/favour-pin.png'].map(
      (path) => publicAssetUrl(path),
    ),
  ];
}

/**
 * Resolves once every `<img>` under `root` is drawable, or after `timeoutMs`,
 * whichever is first: a screen that animates its pictures in starts the
 * animation on pictures that are there, never on blank boxes.
 */
export function whenPicturesDrawn(root: ParentNode, timeoutMs: number): Promise<void> {
  const images = [...root.querySelectorAll('img')].filter((image) => !(image.complete && image.naturalWidth > 0));
  if (images.length === 0) {
    return Promise.resolve();
  }
  return Promise.race([
    Promise.all(images.map((image) => image.decode().catch(() => undefined))).then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * Marks a picture that has a stand-in drawn beside it: until the picture is
 * drawn its parent is `is-drawing`, which shows the stand-in in its place.
 */
export const STAND_IN_ATTRIBUTE = 'data-stand-in';

/**
 * Keeps a stand-in up for every marked picture put under `root` that is not
 * drawn yet, from now on, and takes it down once the picture is decoded. A
 * picture that never arrives keeps its stand-in, so its squares are never
 * empty.
 *
 * The pictures a menu draws are held from boot (`keepPicturesLoaded`), and on
 * the machines here that is enough: a Pokemon just caught is drawn in the
 * frame its pack opens. The captain's raid, 28 Nov 2026, was not: a Doduo's
 * squares stood empty for three or four seconds the first time the pack showed
 * it. However a browser comes to have let go of a picture - it is free to,
 * a held copy is only a hint - this is what stands between that and an empty
 * square. It runs in a mutation observer, which the browser calls before it
 * draws the markup that was added, so a picture that is ready shows no stand-in
 * even for one frame.
 */
export function standInUntilDrawn(root: Node): () => void {
  if (typeof MutationObserver === 'undefined') {
    return () => undefined;
  }
  const watch = (image: HTMLImageElement): void => {
    const block = image.parentElement;
    if (!block || (image.complete && image.naturalWidth > 0)) {
      return;
    }
    block.classList.add('is-drawing');
    image.addEventListener(
      'load',
      () => {
        void image
          .decode()
          .catch(() => undefined)
          .then(() => block.classList.remove('is-drawing'));
      },
      { once: true },
    );
  };
  const scan = (node: Node): void => {
    if (node.nodeType !== 1) {
      return;
    }
    const element = node as Element;
    if (element.tagName === 'IMG' && element.hasAttribute(STAND_IN_ATTRIBUTE)) {
      watch(element as HTMLImageElement);
    }
    element.querySelectorAll<HTMLImageElement>(`img[${STAND_IN_ATTRIBUTE}]`).forEach(watch);
  };
  const observer = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach(scan)));
  observer.observe(root, { childList: true, subtree: true });
  return () => observer.disconnect();
}
