import { prefersReducedMotion } from '../ui/reducedMotion';

/**
 * Whether the phone or the controller in the player's hands buzzes with the
 * game (`feel/rumble.ts`) and with the touch pad's own keys (`ui/touchPad.ts`).
 * On unless turned off in SETTINGS (`scenes/ControlsScene.ts`), and kept as the
 * mute is: a per-browser convenience, never part of the save. A player whose
 * phone asks for less motion starts with it off, and can turn it on.
 */
export const RUMBLE_STORAGE_KEY = 'escape-from-pallet-town.rumble';

export interface RumbleStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStore(): RumbleStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Whether to buzz: as the player chose, or on where they have not and have not asked for less motion. */
export function rumbleOn(store: RumbleStore | null = browserStore(), still: boolean = prefersReducedMotion()): boolean {
  try {
    const chosen = store?.getItem(RUMBLE_STORAGE_KEY);
    return chosen === 'on' || (chosen !== 'off' && !still);
  } catch {
    return !still;
  }
}

/** Turns it on or off for this browser. Says whether the choice was kept. */
export function setRumble(on: boolean, store: RumbleStore | null = browserStore()): boolean {
  try {
    if (!store) return false;
    store.setItem(RUMBLE_STORAGE_KEY, on ? 'on' : 'off');
    return true;
  } catch {
    return false;
  }
}
