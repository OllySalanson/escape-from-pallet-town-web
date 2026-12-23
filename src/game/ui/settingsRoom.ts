import { HELD_BY, PICTURES, type SettingsRoom, type SettingsThing } from '../base/settingsRoomArt';
import { FINGERTIP } from '../base/roomMeasures';
import { LOUDEST_MUSIC } from '../settings/musicVolume';
import { kitRoomScreen } from './kitRoomView';
import { peopleMarkup, type RoomPeople } from './roomFigures';

/**
 * SETTINGS, as it is said and laid out (Olly, 22 Dec 2026): each thing there is
 * to change stood round you as a thing (`base/settingsRoomArt.ts` is where, and
 * what they look like), and along the foot what the one you are on is called,
 * with its switch. One press changes it, wherever it is pressed.
 *
 * The words and the shapes only, so they are tested without a browser;
 * `ui/SettingsRoomPage.ts` is the page.
 */

export interface SettingsState {
  readonly soundOn: boolean;
  readonly fullScreen: boolean;
  /** Whether the browser lets the page go full screen at all. */
  readonly fullScreenOffered: boolean;
  /** Whether the harbour's place labels say themselves as the player walks up (`settings/mapTooltips.ts`). */
  readonly mapTooltips: boolean;
  /** How loud the music is, 0 for off (`settings/musicVolume.ts`), or left out where there is no music to turn up. */
  readonly music?: number;
  /** Whether what is in the player's hands buzzes (`settings/rumbleSetting.ts`), and whether there is anything here that can. */
  readonly rumble?: boolean;
  readonly rumbleOffered?: boolean;
}

/** What each is called. Its picture says the rest. */
export const CALLED: Readonly<Record<SettingsThing, string>> = {
  sound: 'SOUND',
  names: 'NAMES ON THE MAP',
  screen: 'FULL SCREEN',
  music: 'MUSIC',
  rumble: 'RUMBLE',
  feedback: 'FEEDBACK',
};

/** What there is to change here: only what this browser and this phone can do. */
export function thingsHere({ music, fullScreenOffered, rumbleOffered }: SettingsState): SettingsThing[] {
  return [
    'names',
    ...(music === undefined ? [] : (['music'] as const)),
    'sound',
    ...(fullScreenOffered ? (['screen'] as const) : []),
    ...(rumbleOffered ? (['rumble'] as const) : []),
    'feedback',
  ];
}

/** Whether it is on: a letter box is neither. */
export function isOn(thing: SettingsThing, state: SettingsState): boolean {
  return {
    sound: state.soundOn,
    names: state.mapTooltips,
    screen: state.fullScreen,
    music: (state.music ?? 0) > 0,
    rumble: state.rumble === true,
    feedback: false,
  }[thing];
}

export const thingSelector = (thing: SettingsThing): string => `[data-thing="${thing}"]`;

function thingMarkup({ thing, at }: SettingsRoom['places'][number], looked: boolean, touch: boolean, unit: number): string {
  const [picture, held] = [PICTURES[thing], HELD_BY[thing]];
  const tip = touch ? Math.ceil(FINGERTIP / unit - 0.01) : 0;
  const [wide, tall] = [Math.max(held.wide, tip), Math.max(held.tall, tip)];
  const style = `--x:${at.x};--y:${at.y};--wide:${wide};--tall:${tall};--z:${Math.round(at.y)}`;
  // A switch says how it is set to somebody who cannot see it; the letter box is only pressed.
  const how = thing === 'feedback' ? '' : ' role="switch" aria-checked="false"';
  return `<button type="button" class="set-thing${looked ? ' is-looked-at' : ''}" data-thing="${thing}"${how} aria-label="${CALLED[thing]}" style="${style}"><canvas class="set-picture" width="${picture.wide}" height="${picture.tall}" style="--across:${picture.wide};--down:${picture.tall}"></canvas></button>`;
}

/** A level as blocks to count, a switch thrown one way or the other, or what the letter box is for. */
function setTo(thing: SettingsThing, state: SettingsState): string {
  if (thing === 'feedback') {
    return '<span class="set-word is-on">WRITE</span>';
  }
  const on = isOn(thing, state);
  const word = `<span class="set-word${on ? ' is-on' : ''}">${on ? 'ON' : 'OFF'}</span>`;
  if (thing === 'music' && on) {
    return `<span class="set-level">${Array.from({ length: LOUDEST_MUSIC }, (_block, at) => `<i${at < (state.music ?? 0) ? ' class="is-lit"' : ''}></i>`).join('')}</span>`;
  }
  return `<i class="set-switch${on ? ' is-on' : ''}"></i>${word}`;
}

/** Along the foot: what the one you are on is called, and its switch, which is one more place to press it. */
export function settingsFoot(thing: SettingsThing, state: SettingsState, touch: boolean): string {
  return `<button type="button" class="kit-said set-foot" data-press tabindex="-1" aria-hidden="true"><span class="kit-name">${CALLED[thing]}</span>${touch ? '' : '<kbd class="kit-cap">SPACE</kbd>'}${setTo(thing, state)}</button>`;
}

/** The whole of it: everything there is to change, the two of you in front of it, and the foot. */
export function settingsRoomMarkup(room: SettingsRoom, state: SettingsState, looked: SettingsThing, people: RoomPeople, touch: boolean): string {
  return kitRoomScreen(
    room,
    { touch, boards: [], light: room.light, foot: settingsFoot(looked, state, touch) },
    `<div class="kit-people">${room.places.map((place) => thingMarkup(place, place.thing === looked, touch, room.unit)).join('')}${peopleMarkup(people, room)}</div>`,
  );
}
