// What a replay of a flight recording found, worked out from the two screen
// streams - the one the player's game recorded and the one the replaying page
// recorded as it played the same inputs (`src/game/feedback/flightRecorder.ts`).
// Pure, so `replayReport.test.mjs` asks it without a browser.

/**
 * The words of a screen line that say what is showing, not where: tile
 * numbers and the way the player faces change every step and are left out,
 * so what is left is the scenes, the boxes and panels, and the menus.
 */
export function showingWords(line) {
  return line
    .split(/\s+/)
    .filter((word) => word && !/^-?\d+,-?\d+$/.test(word) && !['up', 'down', 'left', 'right', '/', '|'].includes(word));
}

/** The line on screen at `frame`: the last change at or before it. */
export function lineAt(screens, frame) {
  let line = '';
  for (const [at, value] of screens) {
    if (at > frame) break;
    line = value;
  }
  return line;
}

/** Milliseconds from the recording's start to the start of `frame`. */
export function timeAt(frames, frame) {
  let total = 0;
  for (let index = 0; index < Math.min(frame, frames.length); index += 1) total += frames[index];
  return total;
}

/**
 * Everything that showed for `most` frames or fewer and went again: a panel
 * that flashed. A word showing at the very end is not a flash - it is still up.
 */
export function flashes(screens, frames, { most = 2 } = {}) {
  const found = [];
  const shownSince = new Map();
  const end = frames.length;
  const changes = [...screens, [end + 1, null]];
  let previous = new Set();
  for (const [frame, line] of changes) {
    const now = new Set(line === null ? [] : showingWords(line));
    for (const word of now) {
      if (!previous.has(word)) shownSince.set(word, frame);
    }
    for (const word of previous) {
      if (!now.has(word)) {
        const from = shownSince.get(word);
        // A word gone because the whole scene changed (the harbour's
        // "leaving" as the raid starts) is a hand-over, not a flash.
        const sameScene = line !== null && lineAt(screens, from).split(' ')[0] === line.split(' ')[0];
        if (sameScene && frame - from <= most && from > 0) {
          found.push({ word, from, frames: frame - from, atMs: Math.round(timeAt(frames, from)), line: lineAt(screens, from) });
        }
        shownSince.delete(word);
      }
    }
    previous = now;
  }
  return found;
}

/**
 * What opened and shut again within `most` frames, read off the game's own
 * lines (`flightRecorder.ts` `events`): "Search opened: Crate" and "Search
 * shut: Crate" in the same frame is a search nobody ever saw, which a frame's
 * screen line can never show.
 */
export function eventFlashes(events = [], frames = [], { most = 2 } = {}) {
  const found = [];
  const open = new Map();
  for (const [frame, , what] of events) {
    const opened = /^(.+) opened: (.+)$/.exec(what);
    if (opened) {
      open.set(`${opened[1]}: ${opened[2]}`, frame);
      continue;
    }
    const shut = /^(.+) shut: (.+)$/.exec(what);
    if (shut) {
      const key = `${shut[1]}: ${shut[2]}`;
      const from = open.get(key);
      if (from !== undefined && frame - from <= most) {
        found.push({ word: key, from, frames: frame - from, atMs: Math.round(timeAt(frames, from)), line: what });
      }
      open.delete(key);
    }
  }
  return found;
}

/**
 * The recording as if it began at one of its later keyframes (`restarts`):
 * that keyframe's storage and scenes, and everything after it moved to start
 * at frame 0. Index 0 is the recording as it is.
 */
export function fromRestart(recording, index) {
  if (index === 0) return recording;
  const restart = (recording.restarts ?? [])[index - 1];
  if (!restart) throw new Error(`the recording has no keyframe ${index}`);
  const at = restart.frame;
  return {
    ...recording,
    storage: restart.storage,
    startScenes: restart.scenes,
    startSteady: restart.steady,
    // In game time from here: the frames' own lengths, which is what a replay steps.
    durationMs: Math.round(recording.frames.slice(at).reduce((sum, ms) => sum + ms, 0)),
    frames: recording.frames.slice(at),
    inputs: recording.inputs.filter((input) => input[0] >= at).map((input) => [input[0] - at, Math.round((input[1] - restart.t) * 10) / 10, ...input.slice(2)]),
    screens: [[0, lineAt(recording.screens, at)], ...recording.screens.filter(([frame]) => frame > at).map(([frame, line]) => [frame - at, line])],
    events: (recording.events ?? []).filter(([frame]) => frame >= at).map(([frame, t, what]) => [frame - at, t - restart.t, what]),
    restarts: (recording.restarts ?? []).slice(index).map((later) => ({ ...later, frame: later.frame - at, t: later.t - restart.t })),
  };
}

/**
 * Which keyframe a replay starts from by default: the last one the game was
 * standing still at before `beforeFrame` (the first flash, say), so the replay
 * starts as close to the problem as it can, from a state the storage holds;
 * with nothing to aim at, the first steady one.
 */
export function steadiestStart(recording, beforeFrame = null) {
  const candidates = [
    { index: 0, frame: 0, steady: recording.startSteady !== false, storage: recording.storage },
    ...(recording.restarts ?? []).map((restart, at) => ({ index: at + 1, frame: restart.frame, steady: restart.steady, storage: restart.storage })),
  ].filter((candidate) => candidate.steady && (candidate.index === 0 || candidate.storage));
  if (candidates.length === 0) return 0;
  if (beforeFrame === null) return candidates[0].index;
  const before = candidates.filter((candidate) => candidate.frame <= beforeFrame);
  return (before.at(-1) ?? candidates[0]).index;
}

/**
 * How closely the replay followed the recording, frame by frame: the share of
 * frames whose lines are the same, and the first frame they part, with both
 * lines there.
 */
export function compareScreens(recorded, replayed, frameCount) {
  let same = 0;
  let firstDifference = null;
  for (let frame = 0; frame <= frameCount; frame += 1) {
    const a = lineAt(recorded, frame);
    const b = lineAt(replayed, frame);
    if (a === b) {
      same += 1;
    } else if (firstDifference === null) {
      firstDifference = { frame, recorded: a, replayed: b };
    }
  }
  return { frames: frameCount + 1, same, share: (frameCount + 1) === 0 ? 1 : same / (frameCount + 1), firstDifference };
}

/**
 * The verdict. With `lookFor` the problem appears where a replayed line
 * matches it; without, a flash in the recording appears where the replay
 * flashes the same word.
 */
export function replayVerdict({ recorded, replayed, frames, lookFor = null, recordedEvents = [], replayedEvents = [] }) {
  const recordedFlashes = [...flashes(recorded, frames), ...eventFlashes(recordedEvents, frames)];
  const replayedFlashes = [...flashes(replayed, frames), ...eventFlashes(replayedEvents, frames)];
  const comparison = compareScreens(recorded, replayed, frames.length);
  const matches = lookFor
    ? [...replayed.map(([frame, line]) => [frame, line]), ...replayedEvents.map(([frame, , what]) => [frame, what])]
        .filter(([, line]) => lookFor.test(line))
        .map(([frame, line]) => ({ frame, atMs: Math.round(timeAt(frames, frame)), line }))
    : [];
  const repeated = recordedFlashes.filter((flash) => replayedFlashes.some((again) => again.word === flash.word));
  const appears = lookFor ? matches.length > 0 : repeated.length > 0;
  return { appears, recordedFlashes, replayedFlashes, repeated, matches, comparison };
}

/** The verdict in a few lines a person reads. */
export function verdictLines(verdict, { tag = 'the recording', durationMs, inputs }) {
  const lines = [];
  const seconds = (ms) => `${(ms / 1000).toFixed(2)}s`;
  lines.push(`Replayed ${tag}: ${seconds(durationMs)}, ${verdict.comparison.frames - 1} frames, ${inputs} inputs.`);
  const share = Math.round(verdict.comparison.share * 1000) / 10;
  lines.push(
    verdict.comparison.firstDifference
      ? `Screens matched on ${share}% of frames; first parted at frame ${verdict.comparison.firstDifference.frame}: recorded "${verdict.comparison.firstDifference.recorded}", replayed "${verdict.comparison.firstDifference.replayed}".`
      : 'Screens matched on every frame.',
  );
  for (const flash of verdict.recordedFlashes) {
    lines.push(`In the recording: "${flash.word}" showed for ${flash.frames} frame${flash.frames === 1 ? '' : 's'} at ${seconds(flash.atMs)} (${flash.line}).`);
  }
  for (const flash of verdict.replayedFlashes) {
    lines.push(`In the replay: "${flash.word}" showed for ${flash.frames} frame${flash.frames === 1 ? '' : 's'} at ${seconds(flash.atMs)} (${flash.line}).`);
  }
  for (const match of verdict.matches.slice(0, 5)) {
    lines.push(`Looked for and found at ${seconds(match.atMs)}: ${match.line}`);
  }
  lines.push(verdict.appears ? 'THE PROBLEM APPEARS IN THE REPLAY.' : 'The problem did not appear in the replay.');
  return lines;
}
