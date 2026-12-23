import { describe, expect, it } from 'vitest';
import { settingsRoom, type SettingsThing } from '../base/settingsRoomArt';
import type { FigureSheet } from './roomFigures';
import { CALLED, isOn, settingsFoot, settingsRoomMarkup, thingsHere, type SettingsState } from './settingsRoom';

const STATE: SettingsState = { soundOn: true, fullScreen: false, fullScreenOffered: true, mapTooltips: false };
const SHEET: FigureSheet = { url: 'you.png', columns: 4, width: 16, height: 32, sheetHeight: 128, frame: () => 0 };
const words = (markup: string): string => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const page = (state: SettingsState, looked: SettingsThing = 'sound', touch = false): string =>
  settingsRoomMarkup(settingsRoom({ width: 1280, height: 720, ratio: 1, world: 3, touch, things: thingsHere(state) }), state, looked, { you: SHEET, partner: SHEET }, touch);

describe('what there is to change', () => {
  it('is only what this browser can do: no telly where it cannot fill the screen, nothing to shake where nothing shakes', () => {
    expect(thingsHere(STATE)).toEqual(['names', 'sound', 'screen', 'feedback']);
    expect(thingsHere({ ...STATE, fullScreenOffered: false })).not.toContain('screen');
    expect(thingsHere({ ...STATE, rumbleOffered: true, rumble: true })).toContain('rumble');
    // The music's own volume, once there is any music.
    expect(thingsHere({ ...STATE, music: 3 })).toContain('music');
  });

  it('is on or off as the game has it', () => {
    expect(isOn('sound', STATE)).toBe(true);
    expect(isOn('names', STATE)).toBe(false);
    expect(isOn('screen', { ...STATE, fullScreen: true })).toBe(true);
    expect(isOn('rumble', { ...STATE, rumbleOffered: true, rumble: true })).toBe(true);
    expect([0, 1, 5].map((music) => isOn('music', { ...STATE, music }))).toEqual([false, true, true]);
  });
});

describe('SETTINGS', () => {
  it('stands each of them there as something to press, with the two of you, and says one of them only', () => {
    const markup = page(STATE);
    for (const thing of thingsHere(STATE)) {
      expect(markup).toContain(`data-thing="${thing}"`);
    }
    expect(markup).toContain('kit-you');
    expect(markup).toContain('kit-partner');
    expect(words(markup)).toBe('SOUND SPACE ON');
  });

  it('says to somebody who cannot see it what each is called, and which are switches', () => {
    const markup = page(STATE);
    expect(markup).toMatch(/data-thing="sound" role="switch" aria-checked="false" aria-label="SOUND"/);
    expect(markup).toMatch(/data-thing="feedback" aria-label="FEEDBACK"/);
  });

  it('has the whole of the foot for one more place to press it, and names no key to a finger', () => {
    expect(settingsFoot('sound', STATE, true)).toMatch(/^<button[^>]*data-press/);
    expect(words(settingsFoot('sound', STATE, true))).toBe('SOUND ON');
    expect(words(settingsFoot('names', STATE, true))).toBe('NAMES ON THE MAP OFF');
    expect(words(settingsFoot('feedback', STATE, false))).toBe('FEEDBACK SPACE WRITE');
  });

  it('shows how loud the music is in blocks to count, and says OFF as the others do', () => {
    expect(settingsFoot('music', { ...STATE, music: 3 }, false).match(/class="is-lit"/g)).toHaveLength(3);
    expect(words(settingsFoot('music', { ...STATE, music: 0 }, true))).toBe('MUSIC OFF');
  });

  it('calls each by a name, in capitals, and explains none of them', () => {
    for (const name of Object.values(CALLED)) {
      expect(name).toBe(name.toUpperCase());
      expect(name.length).toBeLessThan(17);
    }
  });
});
