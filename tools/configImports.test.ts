import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Vite's own config loader (`configLoader: 'native'`, the default in a later
 * major) runs `vite.config.ts` as Node does, and Node finds no file an import
 * names without its extension. Vite 8.4 warns on every build for each one; so
 * everything the config loads names its files whole.
 */
function relativeImports(file: URL): string[] {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(/(?:^|\n)\s*(?:import|export)\b[^;]*?from\s+'(\.{1,2}\/[^']+)'/g)].map((match) => match[1]);
}

function walk(file: URL, seen: Map<string, string[]>): void {
  if (seen.has(file.href)) {
    return;
  }
  const specifiers = relativeImports(file);
  seen.set(file.href, specifiers);
  for (const specifier of specifiers) {
    const next = new URL(specifier, file);
    if (/\.ts$/.test(specifier) && existsSync(next)) {
      walk(next, seen);
    }
  }
}

describe('the Vite config', () => {
  const loaded = new Map<string, string[]>();
  walk(new URL('../vite.config.ts', import.meta.url), loaded);

  it('loads files of its own', () => {
    expect(loaded.size).toBeGreaterThan(1);
  });

  it('names every file it loads, all the way down, by its whole name', () => {
    const loose: string[] = [];
    for (const [file, specifiers] of loaded) {
      for (const specifier of specifiers) {
        if (!/\.(?:ts|mts|js|mjs|json)$/.test(specifier) || !existsSync(new URL(specifier, file))) {
          loose.push(`${file.replace(/^.*?\/(vite\.config\.ts|tools\/|src\/)/, '$1')}: ${specifier}`);
        }
      }
    }
    expect(loose).toEqual([]);
  });
});
