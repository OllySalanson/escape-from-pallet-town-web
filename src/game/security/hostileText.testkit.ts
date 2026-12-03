/**
 * Hostile text, and every way of hiding it in a stored value, for the tests
 * that ask whether something the browser keeps can come back into the game as
 * markup (`storedText.test.ts`).
 */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/**
 * What a screen built as a string of HTML must never be handed from outside:
 * the characters that open a tag, end an attribute or start an entity. The
 * same four the nickname rule (`pokemon/nickname.ts`) and the map file rule
 * (`submit_map`) keep out.
 */
export const UNSAFE_CHARACTERS = /[<>&"]/;

/**
 * Markup a stranger would write: a tag that runs script, an attribute break,
 * and the same short enough to survive a ten-letter cut, at either end of a
 * plain word so a reader that trims or cuts still keeps some of it.
 */
export const HOSTILE_TEXT: readonly string[] = [
  '<img src=x onerror="window.__hostile=1">',
  'ASH"><svg onload=window.__hostile=1>',
  '<b>ASH</b>',
  'A&amp;B',
  'ASH<',
];

/** The two used inside a structured value, where every leaf and key is tried. */
const IN_PLACE: readonly string[] = [HOSTILE_TEXT[0], HOSTILE_TEXT[2]];

export interface Mutation {
  /** Where the hostile text was put, as a path. */
  readonly where: string;
  readonly value: Json;
}

type Path = readonly (string | number)[];

const pathName = (path: Path): string =>
  path.length === 0 ? '(the value)' : path.map((part) => (typeof part === 'number' ? `[${part}]` : `.${part}`)).join('');

function copy(value: Json): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

function at(root: Json, path: Path): Json {
  let node: Json = root;
  for (const part of path) {
    node = (node as Record<string | number, Json>)[part];
  }
  return node;
}

/** Every container and leaf in a value, by path. */
function nodes(value: Json, path: Path = [], out: { path: Path; value: Json }[] = []): { path: Path; value: Json }[] {
  out.push({ path, value });
  if (Array.isArray(value)) {
    value.forEach((item, index) => nodes(item, [...path, index], out));
  } else if (value !== null && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      nodes(item, [...path, key], out);
    }
  }
  return out;
}

/**
 * The value with hostile text put in one place at a time: in place of every
 * leaf, as an extra item on every list, and as every key of every object
 * (renamed, keeping its value, so a record keyed by an id is tried under a
 * hostile id).
 */
export function mutations(value: Json): Mutation[] {
  const out: Mutation[] = [];
  for (const node of nodes(value)) {
    const { path } = node;
    for (const text of IN_PLACE) {
      if (node.value === null || typeof node.value !== 'object') {
        if (path.length === 0) {
          continue;
        }
        const next = copy(value);
        const parent = at(next, path.slice(0, -1)) as Record<string | number, Json>;
        parent[path[path.length - 1]] = text;
        out.push({ where: `${pathName(path)} = ${text}`, value: next });
      } else if (Array.isArray(node.value)) {
        const next = copy(value);
        (at(next, path) as Json[]).push(text);
        out.push({ where: `${pathName(path)} gains ${text}`, value: next });
      } else {
        for (const key of Object.keys(node.value)) {
          const next = copy(value);
          const object = at(next, path) as Record<string, Json>;
          const renamed = Object.fromEntries(Object.entries(object).map(([name, item]) => [name === key ? text : name, item]));
          if (path.length === 0) {
            out.push({ where: `key ${key} renamed ${text}`, value: renamed });
            continue;
          }
          const parent = at(next, path.slice(0, -1)) as Record<string | number, Json>;
          parent[path[path.length - 1]] = renamed;
          out.push({ where: `${pathName(path)} key ${key} renamed ${text}`, value: next });
        }
      }
    }
  }
  return out;
}
