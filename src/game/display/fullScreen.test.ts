import { describe, expect, it, vi } from 'vitest';
import {
  FULL_SCREEN_CHOICE_KEY,
  choosePhoneFullScreen,
  fullScreenOffered,
  fullScreenOnFirstTouch,
  isFullScreen,
  isFullScreenKey,
  onFullScreenChange,
  phoneFullScreen,
  toggleFullScreen,
  watchFullScreenKey,
  type FirstTouchWindow,
  type FullScreenDocument,
  type PhoneWindow,
} from './fullScreen';

/** A document as a browser hands it over: standard, Safari's prefixed, or an iPhone's (neither). */
function page(kind: 'standard' | 'webkit' | 'none', enabled = true) {
  const listeners = new Map<string, Set<() => void>>();
  const state = { element: null as Element | null };
  const element = {} as Element;
  const document: FullScreenDocument & { fire(type: string): void } = {
    get fullscreenElement() {
      return kind === 'standard' ? state.element : undefined;
    },
    get webkitFullscreenElement() {
      return kind === 'webkit' ? state.element : undefined;
    },
    ...(kind === 'standard' ? { fullscreenEnabled: enabled } : {}),
    ...(kind === 'webkit' ? { webkitFullscreenEnabled: enabled } : {}),
    documentElement: {
      ...(kind === 'standard' ? { requestFullscreen: vi.fn(() => { state.element = element; return Promise.resolve(); }) } : {}),
      ...(kind === 'webkit' ? { webkitRequestFullscreen: vi.fn(() => { state.element = element; }) } : {}),
    },
    ...(kind === 'standard' ? { exitFullscreen: vi.fn(() => { state.element = null; return Promise.resolve(); }) } : {}),
    ...(kind === 'webkit' ? { webkitExitFullscreen: vi.fn(() => { state.element = null; }) } : {}),
    addEventListener: (type, listener) => void (listeners.get(type) ?? listeners.set(type, new Set()).get(type))!.add(listener),
    removeEventListener: (type, listener) => void listeners.get(type)?.delete(listener),
    fire: (type) => listeners.get(type)?.forEach((listener) => listener()),
  };
  return document;
}

const key = (over: Partial<KeyboardEvent> = {}) => ({ key: 'Enter', altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, ...over });

describe('full screen', () => {
  it('is offered where the browser has it, standard or Safari\'s, and not on an iPhone', () => {
    expect(fullScreenOffered(page('standard'))).toBe(true);
    expect(fullScreenOffered(page('webkit'))).toBe(true);
    expect(fullScreenOffered(page('none'))).toBe(false);
    expect(fullScreenOffered(page('standard', false))).toBe(false);
  });

  it('goes in and comes back out, with either set of names', async () => {
    for (const kind of ['standard', 'webkit'] as const) {
      const document = page(kind);
      await toggleFullScreen(document);
      expect(isFullScreen(document)).toBe(true);
      await toggleFullScreen(document);
      expect(isFullScreen(document)).toBe(false);
    }
  });

  it('asks the phone to hide its navigation bar too', async () => {
    const document = page('standard');
    const request = vi.fn(() => Promise.resolve());
    (document.documentElement as { requestFullscreen: typeof request }).requestFullscreen = request;
    await toggleFullScreen(document);
    expect(request).toHaveBeenCalledWith({ navigationUI: 'hide' });
  });

  it('leaves the game where it was when the browser refuses', async () => {
    const document = page('standard');
    (document.documentElement as { requestFullscreen: () => Promise<void> }).requestFullscreen = () => Promise.reject(new TypeError('Permissions check failed'));
    await expect(toggleFullScreen(document)).resolves.toBeUndefined();
    expect(isFullScreen(document)).toBe(false);
  });

  it('hears it change either way, and stops hearing when asked', () => {
    const document = page('webkit');
    const heard = vi.fn();
    const stop = onFullScreenChange(document, heard);
    document.fire('fullscreenchange');
    document.fire('webkitfullscreenchange');
    stop();
    document.fire('fullscreenchange');
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('is ALT ENTER, and only that', () => {
    expect(isFullScreenKey(key())).toBe(true);
    expect(isFullScreenKey(key({ altKey: false }))).toBe(false);
    expect(isFullScreenKey(key({ ctrlKey: true }))).toBe(false);
    expect(isFullScreenKey(key({ shiftKey: true }))).toBe(false);
    expect(isFullScreenKey(key({ repeat: true }))).toBe(false);
    expect(isFullScreenKey(key({ key: 'a' }))).toBe(false);
  });

  it('takes ALT ENTER before anything else hears it, and leaves it alone where there is no full screen', async () => {
    for (const [kind, taken] of [['standard', true], ['none', false]] as const) {
      const document = page(kind);
      let listener: ((event: KeyboardEvent) => void) | undefined;
      const window = { addEventListener: (_: string, l: (event: KeyboardEvent) => void, capture: boolean) => { expect(capture).toBe(true); listener = l; }, removeEventListener: vi.fn() } as unknown as Window;
      watchFullScreenKey(window, document);
      const preventDefault = vi.fn();
      const event = { ...key(), preventDefault, stopImmediatePropagation: vi.fn() } as unknown as KeyboardEvent;
      listener?.(event);
      await Promise.resolve();
      expect(preventDefault).toHaveBeenCalledTimes(taken ? 1 : 0);
      expect(isFullScreen(document)).toBe(taken);
    }
  });
});

/** A phone's window: Android's Chrome, an iPhone's Safari, or the game opened from the home screen. */
function phone(kind: 'android' | 'iphone' | 'app'): PhoneWindow {
  return {
    navigator: kind === 'android' ? {} : { standalone: kind === 'app' },
    matchMedia: () => ({ matches: kind === 'app' }),
  };
}

function storage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), items };
}

/** A window that hears one kind of lift and hands it to whoever listens. */
function touchWindow() {
  const listeners = new Set<(event: PointerEvent) => void>();
  const window: FirstTouchWindow & { lift(pointerType: string, target?: unknown): void; listening(): number } = {
    addEventListener: (_type, listener) => void listeners.add(listener),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
    lift: (pointerType, target = null) => [...listeners].forEach((listener) => listener({ pointerType, target } as unknown as PointerEvent)),
    listening: () => listeners.size,
  };
  return window;
}

describe('full screen on a phone', () => {
  it('is a button where the browser has it, a home-screen card on an iPhone, and nothing opened from the home screen', () => {
    expect(phoneFullScreen(page('standard'), phone('android'))).toBe('off');
    expect(phoneFullScreen(page('none'), phone('iphone'))).toBe('home-screen');
    expect(phoneFullScreen(page('none'), phone('app'))).toBe('none');
    expect(phoneFullScreen(page('standard'), phone('app'))).toBe('none');
    // A browser with neither, that is not Safari: nothing to offer.
    expect(phoneFullScreen(page('none'), phone('android'))).toBe('none');
    expect(phoneFullScreen(page('none'), {})).toBe('none');
  });

  it('is on while the page is full screen, which a browser also calls the fullscreen display mode', async () => {
    const document = page('standard');
    await toggleFullScreen(document);
    expect(phoneFullScreen(document, { navigator: {}, matchMedia: () => ({ matches: true }) })).toBe('on');
  });

  it('puts the page full screen at the first touch, and never again that page', async () => {
    const document = page('standard');
    const window = touchWindow();
    fullScreenOnFirstTouch(window, document, () => true, storage(), phone('android'));
    window.lift('touch');
    await Promise.resolve();
    expect(isFullScreen(document)).toBe(true);
    expect(window.listening()).toBe(0);
    await toggleFullScreen(document);
    window.lift('touch');
    await Promise.resolve();
    expect(isFullScreen(document)).toBe(false);
  });

  it('waits for a touch: a mouse or a pen lift is not one', async () => {
    const document = page('standard');
    const window = touchWindow();
    fullScreenOnFirstTouch(window, document, () => true, storage(), phone('android'));
    window.lift('mouse');
    window.lift('pen');
    await Promise.resolve();
    expect(isFullScreen(document)).toBe(false);
    expect(window.listening()).toBe(1);
  });

  it('leaves the page alone where the player chose the window, off the pad, on the button itself, or on an iPhone', async () => {
    const cases: readonly [() => boolean, ReturnType<typeof storage>, PhoneWindow, FullScreenDocument, unknown][] = [
      [() => true, storage({ [FULL_SCREEN_CHOICE_KEY]: 'window' }), phone('android'), page('standard'), null],
      [() => false, storage(), phone('android'), page('standard'), null],
      [() => true, storage(), phone('android'), page('standard'), { closest: (selector: string) => (selector.includes('full-screen') ? {} : null) }],
      [() => true, storage(), phone('iphone'), page('none'), null],
      [() => true, storage(), phone('app'), page('standard'), null],
    ];
    for (const [playedByTouch, kept, phoneWindow, document, target] of cases) {
      const window = touchWindow();
      fullScreenOnFirstTouch(window, document, playedByTouch, kept, phoneWindow);
      window.lift('touch', target);
      await Promise.resolve();
      expect(isFullScreen(document)).toBe(false);
      // Asked once a page, whatever the answer.
      expect(window.listening()).toBe(0);
    }
  });

  it('remembers which way the pad\'s button was last pressed', async () => {
    const document = page('standard');
    const kept = storage();
    await choosePhoneFullScreen(document, kept);
    expect(isFullScreen(document)).toBe(true);
    expect(kept.items.get(FULL_SCREEN_CHOICE_KEY)).toBe('full');
    await choosePhoneFullScreen(document, kept);
    expect(isFullScreen(document)).toBe(false);
    expect(kept.items.get(FULL_SCREEN_CHOICE_KEY)).toBe('window');
    // Storage that refuses still lets the button work.
    const refusing = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    await choosePhoneFullScreen(document, refusing);
    expect(isFullScreen(document)).toBe(true);
  });
});
