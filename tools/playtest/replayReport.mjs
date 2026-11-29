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
        if (line !== null && frame - from <= most && from > 0) {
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
export function replayVerdict({ recorded, replayed, frames, lookFor = null }) {
  const recordedFlashes = flashes(recorded, frames);
  const replayedFlashes = flashes(replayed, frames);
  const comparison = compareScreens(recorded, replayed, frames.length);
  const matches = lookFor ? replayed.filter(([, line]) => lookFor.test(line)).map(([frame, line]) => ({ frame, atMs: Math.round(timeAt(frames, frame)), line })) : [];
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
