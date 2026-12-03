import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  GAME_STORAGE_PREFIX as RECORDER_PREFIX,
  LEFT_OUT_STORAGE as RECORDER_LEFT_OUT,
} from '../../src/game/feedback/flightRecorder';
import { MAX_RECORDING_UNPACKED } from '../feedback/collector';
import {
  GAME_STORAGE_PREFIX,
  LEFT_OUT_STORAGE,
  MAX_RECORDING_BYTES,
  readRecordingBytes,
  storageToSeed,
} from './replayRecording.mjs';

/**
 * A flight recording is a stranger's file played on the owner's machine
 * (security review of 3 Dec 2026, F14): it may unpack only so far, and put
 * back only the game's own storage.
 */
describe('reading a recording to replay', () => {
  it('keeps the same rule as the recorder that made it and the collector that fetched it', () => {
    expect(GAME_STORAGE_PREFIX).toBe(RECORDER_PREFIX);
    expect(LEFT_OUT_STORAGE).toEqual(RECORDER_LEFT_OUT);
    expect(MAX_RECORDING_BYTES).toBe(MAX_RECORDING_UNPACKED);
  });

  it('reads a recording, gzipped or not', () => {
    const recording = { version: 1, frames: [], inputs: [] };
    expect(readRecordingBytes(Buffer.from(JSON.stringify(recording)))).toEqual(recording);
    expect(readRecordingBytes(gzipSync(JSON.stringify(recording)))).toEqual(recording);
    expect(() => readRecordingBytes(Buffer.from(JSON.stringify({ version: 2 })))).toThrow(/version 2/);
  });

  it('refuses one that would unpack past the cap, before it is all in memory', () => {
    // A few dozen kilobytes that unpack to 40 MB.
    const bomb = gzipSync(Buffer.alloc(40 * 1024 * 1024, 0x20));
    expect(bomb.length).toBeLessThan(MAX_RECORDING_BYTES / 100);
    expect(() => readRecordingBytes(bomb)).toThrow();
    expect(() => readRecordingBytes(Buffer.alloc(MAX_RECORDING_BYTES + 1, 0x20))).toThrow(/past the/);
  });

  it('puts back only the game keys the recorder copies, and only as text', () => {
    const seeded = storageToSeed({
      'escape-from-pallet-town.save.v1': '{"version":7}',
      'escape-from-pallet-town.player.name.taken': 'ASH',
      'escape-from-pallet-town.maker.session': '{"access_token":"stolen"}',
      'escape-from-pallet-town.console.board.pallet-blocks': '[]',
      'escape-from-pallet-town.raid-pulse': '{}',
      'some-other-site.token': 'x',
      'escape-from-pallet-town.muted': 1,
    });
    expect(seeded).toEqual({
      'escape-from-pallet-town.save.v1': '{"version":7}',
      'escape-from-pallet-town.player.name.taken': 'ASH',
    });
    expect(storageToSeed(null)).toEqual({});
    expect(storageToSeed(['escape-from-pallet-town.save.v1'])).toEqual({});
  });
});
