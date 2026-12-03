import { publicAssetUrl, publicFileUrl } from '../publicAssetUrl';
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
 * and its `Image` kept, which is what keeps it held. An icon or a species the
 * boot took from a pack (`assets/assetPacks.ts`) is held at its unpacked
 * `blob:` address, which is the address `publicAssetUrl` gives every menu, so
 * it never touches the network at all.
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

/**
 * How long a menu's picture that failed to download waits before it is asked
 * for again, then again: each wait longer than the last, the last repeated for
 * as long as the picture is on screen.
 */
export const PICTURE_RETRY_MS: readonly number[] = [1000, 2000, 4000, 8000];

/** The parts of an `<img>` the retry reads and sets. */
interface RetriedPicture {
  readonly tagName: string;
  readonly isConnected: boolean;
  readonly complete: boolean;
  readonly naturalWidth: number;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

/**
 * Asks again for every picture under `root` that failed to download, until it
 * comes or leaves the screen, and asks for all of them at once when the
 * browser says it is back online.
 *
 * A browser gives up on an `<img>` whose download failed and never asks again,
 * so the picture is blank for as long as that markup stands: the captain's
 * rack, 25 Nov 2026 - home from a raid, the rack said one Poke Ball was packed
 * and the pack's squares showed nothing until he took the ball out and put it
 * back, which drew the square afresh and asked again. A held copy
 * (`keepPicturesLoaded`) is no answer to a line that was down as the game
 * booted, because the held copy failed too, so it is asked for again with the
 * picture. `tools/playtest/rackPicture.mjs` plays the rack with the ball's
 * picture refused until the rack is open.
 */
export function askAgainForFailedPictures(root: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>, online?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>): () => void {
  const tries = new WeakMap<RetriedPicture, number>();
  const waiting = new Map<RetriedPicture, ReturnType<typeof setTimeout>>();
  const drawn = (picture: RetriedPicture): boolean => picture.complete && picture.naturalWidth > 0;
  const askAgain = (picture: RetriedPicture): void => {
    clearTimeout(waiting.get(picture));
    waiting.delete(picture);
    const url = picture.getAttribute('src');
    if (!picture.isConnected || drawn(picture) || !url) {
      return;
    }
    holdAgain(url);
    // Setting `src`, even to what it was, is what makes the browser load it again.
    picture.setAttribute('src', url);
  };
  const failed = (event: Event): void => {
    const picture = event.target as RetriedPicture | null;
    if (!picture || picture.tagName !== 'IMG' || !picture.isConnected) {
      return;
    }
    const tried = tries.get(picture) ?? 0;
    tries.set(picture, tried + 1);
    clearTimeout(waiting.get(picture));
    waiting.set(
      picture,
      setTimeout(() => askAgain(picture), PICTURE_RETRY_MS[Math.min(tried, PICTURE_RETRY_MS.length - 1)]),
    );
  };
  const backOnline = (): void => [...waiting.keys()].forEach(askAgain);
  // A failed download is an `error` that does not bubble, so it is caught on the way down.
  root.addEventListener('error', failed, true);
  online?.addEventListener('online', backOnline);
  return () => {
    root.removeEventListener('error', failed, true);
    online?.removeEventListener('online', backOnline);
    waiting.forEach((timer) => clearTimeout(timer));
    waiting.clear();
  };
}

/** A held picture that failed is asked for again too, so the next screen to draw it is drawn at once. */
function holdAgain(url: string): void {
  const image = held.get(url);
  if (image && image.complete && image.naturalWidth === 0) {
    image.src = url;
  }
}

/** Whether a picture is held, for tests. */
export function isPictureHeld(url: string): boolean {
  return held.has(url);
}

/**
 * The sheets the stylesheet draws from by their own address (party icons, the
 * player's figure, the shiny star, the padlock, a way out, the battle's
 * ground, THE CHEST at the head of storage). Held at that address, never an
 * unpacked copy (`assets/assetPacks.ts`), because the address is what the
 * stylesheet asks for.
 */
export const STYLESHEET_PICTURES: readonly string[] = [
  'assets/pokemon-icons.png',
  'assets/character.png',
  'assets/battle/shiny-star.png',
  'assets/battle/platform.png',
  'assets/battle/field-bands.png',
  'assets/storage-chest.png',
  'assets/favour-pin.png',
  'assets/icons/padlock.png',
  'assets/icons/extraction-open.png',
];

/**
 * Every picture a menu can draw: the icons, each species as it stands in a
 * menu, and the sheets the stylesheet draws from.
 */
export function menuPictureUrls(dexIds: Iterable<number>): readonly string[] {
  return [
    ...ICON_NAMES.map((name) => iconUrl(name)),
    ...[...dexIds].map((dexId) => publicAssetUrl(pokemonSpritePath('front', dexId))),
    ...STYLESHEET_PICTURES.map((path) => publicFileUrl(path)),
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
