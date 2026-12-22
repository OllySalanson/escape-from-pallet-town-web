import { AudioManager, type AudioTheme, type MusicStyle } from '../../src/game/audio/AudioManager';
import type { PlayOptions } from '../../src/game/audio/AudioManager';
import * as musicBox from '../../src/game/audio/music/musicBox';
import type { TuneState } from '../../src/game/audio/music/score';
import type { SoundEffectName } from '../../src/game/audio/soundEffects';

/** What a played game asked of its sound (`tools/playtest/feel/steppedPage.mjs`). */
interface Asked {
  readonly ms: number;
  readonly pressed?: true;
  readonly play?: SoundEffectName;
  readonly options?: PlayOptions;
  readonly cries?: readonly number[];
  readonly theme?: AudioTheme | null;
  readonly state?: TuneState;
  readonly dead?: true;
}

const RATE = 44100;
/** The block a browser works sound out in: nothing can be stopped at any other moment. */
const QUANTUM = 128;
const TICK_S = 0.1;

/**
 * A played game heard: the game's own `AudioManager` and everything under it,
 * given a clock that runs as fast as it can be worked out, and asked for the
 * same things at the same moments. So what is heard is what the game sounds
 * like, ducking and layers and all, and nothing here knows how a note is made.
 */
async function render({ ms, asked }: { readonly ms: number; readonly asked: readonly Asked[] }, style: MusicStyle | 'off') {
  const offline = new OfflineAudioContext(2, Math.ceil((ms / 1000) * RATE), RATE);
  const context = new Proxy(offline, {
    get(target, key) {
      if (key === 'state') return 'running';
      if (key === 'resume') return async () => undefined;
      const value: unknown = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  }) as unknown as AudioContext;
  const audio = new AudioManager(() => context, undefined, null, { style, load: () => Promise.resolve(musicBox) });
  await audio.activate();
  await audio.loadCries(asked.flatMap(({ cries, options }) => [...(cries ?? []), ...(options?.species === undefined ? [] : [options.species])]));

  const moments = new Map<number, Asked[]>();
  const at = (seconds: number): number => Math.max(1, Math.round((seconds * RATE) / QUANTUM));
  for (let tick = 0; tick < ms / 1000; tick += TICK_S) moments.set(at(tick), []);
  for (const each of asked) {
    const moment = at(each.ms / 1000);
    moments.set(moment, [...(moments.get(moment) ?? []), each]);
  }
  let pressed = false;
  let waiting: Asked | null = null;
  const timeline: { s: number; playing: string | null; level: number }[] = [];
  const hear = async (each: Asked): Promise<void> => {
    if (each.pressed) {
      pressed = true;
      if (waiting?.theme) await audio.startTheme(waiting.theme, waiting.state);
    } else if (each.play) {
      audio.play(each.play, each.options);
    } else if (each.theme === null) {
      waiting = null;
      audio.stopTheme(each.dead);
    } else if (each.theme !== undefined) {
      waiting = each;
      if (pressed) await audio.startTheme(each.theme, each.state);
    } else if (each.state) {
      audio.setThemeState(each.state);
    }
  };
  const last = Math.floor(offline.length / QUANTUM);
  let wrong: unknown;
  for (const [moment, all] of moments) {
    if (moment >= last) continue;
    void offline.suspend((moment * QUANTUM) / RATE).then(async () => {
      try {
        for (const each of all) await hear(each);
      } catch (error) {
        wrong ??= error;
      }
      const player = audio['player'];
      player?.pump();
      const now = { s: Number(offline.currentTime.toFixed(2)), playing: player?.playing ?? null, level: Number(audio.musicLevel.toFixed(2)) };
      if (timeline.at(-1)?.playing !== now.playing) timeline.push(now);
      await offline.resume();
    });
  }
  const heard = await offline.startRendering();
  if (wrong) throw wrong;
  const [left, right] = [heard.getChannelData(0), heard.getChannelData(1)];
  let peak = 0;
  for (let frame = 0; frame < left.length; frame += 1) peak = Math.max(peak, Math.abs(left[frame]), Math.abs(right[frame]));
  Object.assign(window, { heard: { left, right } });
  return { frames: left.length, rate: RATE, peak, timeline };
}

/** Some of what was heard, as the numbers a .wav holds, in base64. */
function piece(from: number, count: number, gain: number): string {
  const { left, right } = (window as unknown as { heard: { left: Float32Array; right: Float32Array } }).heard;
  const to = Math.min(left.length, from + count);
  const samples = new Int16Array((to - from) * 2);
  for (let frame = from; frame < to; frame += 1) {
    samples[(frame - from) * 2] = Math.round(Math.max(-1, Math.min(1, left[frame] * gain)) * 32767);
    samples[(frame - from) * 2 + 1] = Math.round(Math.max(-1, Math.min(1, right[frame] * gain)) * 32767);
  }
  const bytes = new Uint8Array(samples.buffer);
  let text = '';
  for (let start = 0; start < bytes.length; start += 0x8000) text += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  return btoa(text);
}

Object.assign(window, { soundtrack: { render, piece } });
