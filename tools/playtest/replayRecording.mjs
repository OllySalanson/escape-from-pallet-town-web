// What `replay.mjs` takes from a flight recording it is handed, and what it
// refuses. A recording comes from a stranger - any player can press FEEDBACK -
// and it is played on the owner's own machine, so it is read as untrusted
// (security review of 3 Dec 2026, F14): it may unpack to no more than the
// collector lets one unpack to, and it may put back only the storage the
// game's own flight recorder copies into one, so it cannot write anything
// else into the page it is replayed on.
import { gunzipSync } from 'node:zlib';

/** The most a recording may unpack to: the collector's own cap (`MAX_RECORDING_UNPACKED` in `tools/feedback/collector.ts`). */
export const MAX_RECORDING_BYTES = 32 * 1024 * 1024;

/** The game's own storage keys (`GAME_STORAGE_PREFIX` in `src/game/feedback/flightRecorder.ts`). */
export const GAME_STORAGE_PREFIX = 'escape-from-pallet-town.';

/**
 * The game's keys a recording never holds (`LEFT_OUT_STORAGE` in
 * `flightRecorder.ts`, kept in step by `replayRecording.test.ts`): a sign-in,
 * a counter id, the feedback pack's count, a pulse, the map maker's drafts and
 * the console's scores. One of these in a recording was not put there by the
 * recorder.
 */
export const LEFT_OUT_STORAGE = [
  'escape-from-pallet-town.play-counter.',
  'escape-from-pallet-town.feedback',
  'escape-from-pallet-town.review.',
  'escape-from-pallet-town.maker.',
  'escape-from-pallet-town.raid-pulse',
  'escape-from-pallet-town.bout-pulse',
  'escape-from-pallet-town.boot-reload',
  'escape-from-pallet-town.console.',
];

/** Whether a key is one the flight recorder copies into a recording. */
export function isRecordedStorageKey(key) {
  return key.startsWith(GAME_STORAGE_PREFIX) && !LEFT_OUT_STORAGE.some((prefix) => key.startsWith(prefix));
}

/** A recording's bytes, gzipped as uploaded or as the collector wrote them, read; throws on anything else. */
export function readRecordingBytes(bytes) {
  const gzipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!gzipped && bytes.length > MAX_RECORDING_BYTES) {
    throw new Error(`a recording of ${bytes.length} bytes, past the ${MAX_RECORDING_BYTES} a recording may be`);
  }
  // Past the cap gunzip throws rather than filling the machine's memory.
  const text = gzipped ? gunzipSync(bytes, { maxOutputLength: MAX_RECORDING_BYTES }).toString('utf8') : bytes.toString('utf8');
  const recording = JSON.parse(text);
  if (!recording || typeof recording !== 'object' || recording.version !== 1) {
    throw new Error(`a recording of version ${recording?.version}, which this replay does not read`);
  }
  return recording;
}

/** The storage a replay puts back: only the game's own recorded keys, and only text. */
export function storageToSeed(storage) {
  if (!storage || typeof storage !== 'object' || Array.isArray(storage)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(storage).filter(([key, value]) => isRecordedStorageKey(key) && typeof value === 'string'),
  );
}
