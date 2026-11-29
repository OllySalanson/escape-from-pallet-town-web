import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  FLIGHT_WINDOW_MS,
  FlightRecorder,
  KEYFRAME_EVERY_MS,
  KEYFRAME_PATIENCE_MS,
  copyGameStorage,
  isRecordedStorageKey,
  packRecording,
  withoutStorage,
  type FlightRecording,
  type FlightSources,
} from './flightRecorder';

/** A page with a clock that moves only when told, one scene and a storage. */
function harness(scene: Record<string, unknown> = {}) {
  let now = 0;
  const storage: Record<string, string> = { 'escape-from-pallet-town.save.v1': '{"v":1}' };
  const written: number[] = [];
  const sources: FlightSources = {
    now: () => now,
    wallClock: () => 1_800_000_000_000 + now,
    scenes: () => [{ key: 'world', scene }],
    menus: () => '',
    storage: () => ({ ...storage }),
    beforeKeyframe: () => written.push(now),
    window: () => ({ width: 1280, height: 800, pixelRatio: 1 }),
  };
  const recorder = new FlightRecorder(sources);
  const frame = (ms = 16): void => {
    now += ms;
    recorder.frameStarted(ms);
    recorder.frameEnded();
  };
  const frames = (ms: number, each = 16): void => {
    for (let spent = 0; spent < ms; spent += each) frame(each);
  };
  const key = (kind: 'kd' | 'ku', code: string, typing = false): void =>
    recorder.key(kind, { code, key: code, keyCode: 37, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false }, typing);
  return { recorder, frame, frames, key, storage, written, advance: (ms: number) => (now += ms) };
}

const take = (recorder: FlightRecorder): FlightRecording => {
  const recording = recorder.take();
  expect(recording).not.toBeNull();
  return recording!;
};

describe('the flight recorder', () => {
  it('starts from a copy of the game as it stood, with the raid written down first', () => {
    const { recorder, frame, written } = harness();
    frame();
    const recording = take(recorder);
    expect(recording.storage).toEqual({ 'escape-from-pallet-town.save.v1': '{"v":1}' });
    expect(written).toEqual([16]);
    expect(recording.startScenes).toEqual(['world']);
  });

  it('keeps every key with the frame it landed in, so a key held is held as long', () => {
    const { recorder, frame, key } = harness();
    frame();
    key('kd', 'ArrowLeft');
    frame();
    frame();
    key('ku', 'ArrowLeft');
    const recording = take(recorder);
    expect(recording.frames).toEqual([16, 16]);
    expect(recording.inputs.map((input) => [input[0], input[1], input[2], input[3]])).toEqual([
      [0, 0, 'kd', 'ArrowLeft'],
      [2, 32, 'ku', 'ArrowLeft'],
    ]);
  });

  it('never keeps which key was typed into a field, only that one was', () => {
    const { recorder, frame, key } = harness();
    frame();
    key('kd', 'KeyA', true);
    key('ku', 'KeyA', true);
    expect(take(recorder).inputs).toEqual([[0, 0, 'typed']]);
  });

  it('keeps nothing while the feedback panel is up', () => {
    const { recorder, frame, key } = harness();
    frame();
    recorder.pause();
    key('kd', 'KeyW');
    frame();
    recorder.resume();
    expect(take(recorder).inputs).toEqual([]);
    expect(take(recorder).frames).toEqual([]);
  });

  it('keeps one mouse move a frame', () => {
    const { recorder, frame } = harness();
    frame();
    for (const x of [10, 20, 30]) recorder.pointer('pm', { clientX: x, clientY: 5, button: 0, buttons: 0 });
    frame();
    recorder.pointer('pm', { clientX: 40, clientY: 5, button: 0, buttons: 0 });
    expect(take(recorder).inputs.map((input) => input.slice(2))).toEqual([['pm', 30, 5], ['pm', 40, 5]]);
  });

  it('keeps a screen that showed for one frame as one frame', () => {
    let line = 'map 1,1 down';
    const { recorder, frame } = harness({ screenLine: () => line });
    frame();
    line = 'map 1,1 down searching Crate';
    frame();
    line = 'map 1,2 down walking';
    frame();
    expect(take(recorder).screens).toEqual([
      [0, 'world map 1,1 down'],
      [1, 'world map 1,1 down searching Crate'],
      [2, 'world map 1,2 down walking'],
    ]);
  });

  it('keeps what the game said happened in the frame it happened, though nothing showed', () => {
    const { recorder, frame } = harness();
    frame();
    frame();
    recorder.event('Search opened: Crate');
    recorder.event('Search shut: Crate');
    frame();
    expect(take(recorder).events).toEqual([[1, 16, 'Search opened: Crate'], [1, 16, 'Search shut: Crate']]);
  });

  it('carries every later keyframe, so a replay can start from one the game stood still at', () => {
    let steady = false;
    const { recorder, frames } = harness({ flightSteady: () => steady });
    frames(100, 100);
    steady = true;
    frames(KEYFRAME_EVERY_MS + 200, 100);
    const recording = take(recorder);
    expect(recording.startSteady).toBe(false);
    expect(recording.restarts?.map((restart) => restart.steady)).toEqual([true]);
    expect(recording.restarts?.[0].storage).toEqual({ 'escape-from-pallet-town.save.v1': '{"v":1}' });
  });

  it('hands over each piece of play as the next keyframe closes it, from one keyframe to the next', () => {
    const pieces: FlightRecording[] = [];
    let now = 0;
    const recorder = new FlightRecorder({
      now: () => now,
      wallClock: () => now,
      scenes: () => [],
      menus: () => '',
      storage: () => ({}),
      window: () => ({ width: 1, height: 1, pixelRatio: 1 }),
      session: () => 'session-1',
      onPiece: (piece) => pieces.push(piece),
    });
    for (let index = 0; index < 700; index += 1) {
      now += 100;
      recorder.frameStarted(100);
      recorder.frameEnded();
    }
    expect(pieces.map((piece) => [piece.session?.piece, piece.frames.length])).toEqual([[0, 300], [1, 300]]);
    expect(pieces[0].restarts).toEqual([]);
  });

  it('reaches back about two minutes and no further, from a keyframe', () => {
    const { recorder, frames, key } = harness();
    frames(1000);
    key('kd', 'KeyX');
    frames(FLIGHT_WINDOW_MS + 30_000, 100);
    const recording = take(recorder);
    expect(recording.durationMs).toBeLessThanOrEqual(FLIGHT_WINDOW_MS);
    expect(recording.durationMs).toBeGreaterThan(FLIGHT_WINDOW_MS - KEYFRAME_EVERY_MS - KEYFRAME_PATIENCE_MS);
    expect(recording.inputs).toEqual([]);
    expect(recording.frames.length).toBe(Math.round(recording.durationMs / 100));
  });

  it('waits for the player to stand still before copying the game, but not for ever', () => {
    let steady = false;
    const { frames, written } = harness({ flightSteady: () => steady });
    frames(100, 100);
    expect(written).toEqual([100]);
    frames(KEYFRAME_EVERY_MS + 1000, 100);
    expect(written).toEqual([100]);
    steady = true;
    frames(100, 100);
    expect(written.length).toBe(2);
    steady = false;
    frames(KEYFRAME_EVERY_MS + KEYFRAME_PATIENCE_MS + 200, 100);
    expect(written.length).toBe(3);
  });

  it('starts again from a mark, as a replay asks, and holds it however long the replay runs', () => {
    const { recorder, frames, key } = harness();
    frames(5000);
    key('kd', 'KeyX');
    frames(16);
    recorder.mark();
    key('kd', 'KeyY');
    frames(FLIGHT_WINDOW_MS * 2, 100);
    const recording = take(recorder);
    expect(recording.inputs.map((input) => input[3])).toEqual(['KeyY']);
    expect(recording.frames.length).toBe((FLIGHT_WINDOW_MS * 2) / 100);
  });
});

describe("what of the game's storage a recording copies", () => {
  it('copies the save and the raid, and nothing that is a sign-in, a counter, a pulse or another page', () => {
    expect(isRecordedStorageKey('escape-from-pallet-town.save.v1')).toBe(true);
    expect(isRecordedStorageKey('escape-from-pallet-town.save.v1.raid-resume')).toBe(true);
    for (const key of [
      'sb-ejdazksxwwiubudkkvaj-auth-token',
      'escape-from-pallet-town.play-counter.visitor',
      'escape-from-pallet-town.feedback.today',
      'escape-from-pallet-town.raid-pulse',
      'escape-from-pallet-town.maker.session',
      'escape-from-pallet-town.review.session',
      'escape-from-pallet-town.console.waiting',
      'some-other-site',
    ]) {
      expect(isRecordedStorageKey(key)).toBe(false);
    }
  });

  it('copies none at all past its limit', () => {
    const entries: Record<string, string> = { 'escape-from-pallet-town.save.v1': 'x'.repeat(3_000_000) };
    const storage = { length: 1, key: () => 'escape-from-pallet-town.save.v1', getItem: (key: string) => entries[key] ?? null };
    expect(copyGameStorage(storage)).toBeNull();
  });
});

describe('packing a recording', () => {
  const recording = (): FlightRecording => {
    const { recorder, frame } = harness();
    frame();
    for (let index = 0; index < 2000; index += 1) {
      recorder.pointer('pm', { clientX: Math.round(Math.random() * 1000), clientY: Math.round(Math.random() * 1000), button: 0, buttons: 0 });
      frame();
    }
    return take(recorder);
  };

  it('gzips the JSON', async () => {
    const packed = await packRecording(recording());
    expect(packed?.type).toBe('application/gzip');
    const unpacked = JSON.parse(gunzipSync(Buffer.from(await packed!.arrayBuffer())).toString('utf8')) as FlightRecording;
    expect(unpacked.version).toBe(1);
    expect(unpacked.storage).toEqual({ 'escape-from-pallet-town.save.v1': '{"v":1}' });
  });

  it('sheds the mouse moves rather than not going at all, and says so', async () => {
    const full = recording();
    const fullSize = (await packRecording(full))!.size;
    const packed = await packRecording(full, fullSize - 1);
    const unpacked = JSON.parse(gunzipSync(Buffer.from(await packed!.arrayBuffer())).toString('utf8')) as FlightRecording;
    expect(unpacked.shed).toEqual(['mouse moves']);
    expect(unpacked.inputs.some((input) => input[2] === 'pm')).toBe(false);
  });

  it('leaves the storage out where the save is left out', () => {
    expect(withoutStorage(recording()).storage).toBeNull();
  });
});
