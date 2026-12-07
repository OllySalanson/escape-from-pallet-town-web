import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

/**
 * A key a scene asks `KeyPresses.justPressed` about is only kept through a
 * short press if the scene also watches it (`input/KeyPresses.ts`): unwatched,
 * a press that goes down and up between two frames is lost. The raid's LOOK was
 * left out of the watch list, and the pad's LOOK - a finger's tap, inside one
 * slow frame - bought no glance at all (the phone hunt, 7 Dec 2026).
 */
const DIRECTION_KEYS = new Set(['up', 'down', 'left', 'right', 'w', 'a', 's', 'd']);

const scenes = await Promise.all(
  ['WorldScene', 'BaseScene'].map(async (name) => ({
    name,
    source: await readFile(new URL(`./${name}.ts`, import.meta.url), 'utf8'),
  })),
);

describe('every key a scene reads a press of is watched', () => {
  it.each(scenes)('$name watches each control it asks justPressed about', ({ source }) => {
    const watchAt = source.indexOf('this.keyPresses.watch([');
    expect(watchAt).toBeGreaterThan(0);
    const watched = source.slice(watchAt, source.indexOf(']);', watchAt));
    expect(watched).toContain('directionKeys');
    const asked = [...new Set([...source.matchAll(/keyPresses\.justPressed\(this\.controls\.(\w+)\)/g)].map((match) => match[1]))];
    expect(asked).toContain('look');
    const unwatched = asked.filter((name) => !DIRECTION_KEYS.has(name) && !watched.includes(`this.controls.${name},`));
    expect(unwatched).toEqual([]);
  });
});
